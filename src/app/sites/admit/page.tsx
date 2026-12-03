"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ClipboardCheck, Search } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { AddressField } from "@/components/address-field";
import { EmployeePicker } from "@/components/employee-picker";
import { buttonClass, ErrorMessage, inputClass, Panel } from "@/components/ui";
import { api, currentFeatures } from "@/lib/api";
import { useT } from "@/lib/locale";

type JobKind = "installation" | "repair";
type SiteType = "home" | "commercial";

type SiteMatch = {
  id: number;
  number_plate: string;
  site_type?: string | null;
  make?: string | null;
  model?: string | null;
  bills_count: number;
  customer: { id: number; name: string; phone: string; address?: string | null };
};

type CustomerMatch = {
  id: number;
  name: string;
  phone: string;
  address?: string | null;
};

type CustomerDetail = CustomerMatch & {
  vehicles: Array<{
    id: number;
    asset_kind?: string | null;
    number_plate: string;
    site_type?: string | null;
    make?: string | null;
    model?: string | null;
  }>;
};

function ChoiceButtons({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Array<[string, string]>;
  onChange: (next: string) => void;
}) {
  return (
    <div className="flex h-7 w-full overflow-hidden border border-[#c9c5b9] bg-white" role="group" aria-label={label}>
      {options.map(([id, text]) => {
        const selected = value === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            aria-pressed={selected}
            className={`inline-flex h-7 min-w-0 flex-1 items-center justify-center whitespace-nowrap px-2 text-[10px] font-bold uppercase leading-none ${selected ? "bg-[#20221f] text-white" : "text-[#20221f] hover:bg-[#f7f5ef]"}`}
          >
            {text}
          </button>
        );
      })}
    </div>
  );
}

function todayIsoDate() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function siteKindLabel(type: string | null | undefined, t: (key: string) => string) {
  return type === "commercial" ? t("admit.commercial") : t("admit.home");
}

export default function AdmitSitePage() {
  const router = useRouter();
  const t = useT();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [siteQuery, setSiteQuery] = useState("");
  const [matches, setMatches] = useState<SiteMatch[]>([]);
  const [lookingUp, setLookingUp] = useState(false);
  const [creatingId, setCreatingId] = useState<number | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [customerMatches, setCustomerMatches] = useState<CustomerMatch[]>([]);
  const [customerSites, setCustomerSites] = useState<CustomerDetail["vehicles"]>([]);
  const [siteType, setSiteType] = useState<SiteType>("home");
  const [jobKind, setJobKind] = useState<JobKind>("installation");
  const [admissionDate, setAdmissionDate] = useState(todayIsoDate);
  const [employees, setEmployees] = useState<Array<{ id: number; name: string; position?: string | null }>>([]);
  const [employeeIds, setEmployeeIds] = useState<number[]>([]);

  useEffect(() => {
    const features = currentFeatures();
    if (features.includes("admit_site") || features.includes("employees_management")) {
      api<{ data: Array<{ id: number; name: string; position?: string | null }> }>("/employees/options")
        .then((result) => setEmployees(result.data))
        .catch(() => setEmployees([]));
    }
  }, []);

  useEffect(() => {
    if (siteQuery.trim().length < 2) {
      setMatches([]);
      return;
    }
    setLookingUp(true);
    const timer = setTimeout(() => {
      api<{ data: SiteMatch[] }>(`/vehicles?search=${encodeURIComponent(siteQuery.trim())}&asset_kind=site&per_page=20`)
        .then((result) => setMatches(result.data))
        .catch(() => setMatches([]))
        .finally(() => setLookingUp(false));
    }, 300);
    return () => clearTimeout(timer);
  }, [siteQuery]);

  useEffect(() => {
    const phoneDigits = customerPhone.replace(/\D/g, "");
    if (phoneDigits.length < 3) {
      setCustomerMatches([]);
      return;
    }
    const timer = setTimeout(() => {
      api<{ data: CustomerMatch[] }>(`/customers?phone=${encodeURIComponent(customerPhone.trim())}&per_page=8`)
        .then((result) => setCustomerMatches(result.data))
        .catch(() => setCustomerMatches([]));
    }, 300);
    return () => clearTimeout(timer);
  }, [customerPhone]);

  async function pickCustomer(match: CustomerMatch) {
    setCustomerName(match.name || "");
    setCustomerPhone(match.phone || "");
    setCustomerAddress(match.address || "");
    setCustomerMatches([]);
    try {
      const detail = await api<CustomerDetail>(`/customers/${match.id}`);
      setCustomerSites((detail.vehicles ?? []).filter((vehicle) => vehicle.asset_kind === "site"));
    } catch {
      setCustomerSites([]);
    }
  }

  function openExisting(vehicleId: number) {
    setCreatingId(vehicleId);
    setError("");
    api<{ id: number }>("/bills/from-vehicle", {
      method: "POST",
      body: JSON.stringify({
        vehicle_id: vehicleId,
        job_kind: jobKind,
        admission_date: admissionDate,
        employee_ids: employeeIds,
      }),
    })
      .then((bill) => router.push(`/bills/${bill.id}`))
      .catch((caught) => {
        setError(caught instanceof Error ? caught.message : t("admit.admit_failed"));
        setCreatingId(null);
      });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const bill = await api<{ id: number }>("/bills", {
        method: "POST",
        body: JSON.stringify({
          customer_name: customerName,
          customer_phone: customerPhone,
          customer_address: customerAddress,
          number_plate: String(form.get("site_name") || ""),
          make: String(form.get("make") || ""),
          model: String(form.get("model") || ""),
          fault_description: String(form.get("fault_description") || ""),
          asset_kind: "site",
          site_type: siteType,
          job_kind: jobKind,
          admission_date: admissionDate,
          employee_ids: employeeIds,
        }),
      });
      router.push(`/bills/${bill.id}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("admit.admit_failed"));
      setSaving(false);
    }
  }

  const siteOptions: Array<[string, string]> = [
    ["home", t("admit.home")],
    ["commercial", t("admit.commercial")],
  ];
  const jobOptions: Array<[string, string]> = [
    ["installation", t("admit.installation")],
    ["repair", t("admit.repair")],
  ];

  return (
    <AppShell title={t("admit.title_site")} eyebrow={t("admit.eyebrow")}>
      <div className="mx-auto max-w-5xl space-y-5">
        <div className="flex items-start gap-4 border-l-4 border-[#f5c842] bg-[#fbfaf6] p-4">
          <ClipboardCheck className="shrink-0 text-[#167c73]" />
          <div>
            <p className="font-semibold">{t("admit.search_first_site")}</p>
            <p className="text-sm text-[#6f746e]">{t("admit.search_hint_site")}</p>
          </div>
        </div>

        <Panel className="p-5">
          <h2 className="font-display text-2xl font-semibold uppercase">{t("admit.search_by_site")}</h2>
          <label className="relative mt-4 block max-w-xl">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6f746e]" size={14} />
            <input
              value={siteQuery}
              onChange={(event) => setSiteQuery(event.target.value.toUpperCase())}
              className={`${inputClass} pl-8`}
              placeholder={t("admit.site_placeholder")}
            />
          </label>
          {lookingUp && <p className="mt-3 text-sm text-[#6f746e]">{t("admit.searching")}</p>}
          {matches.length > 0 && (
            <div className="mt-4 divide-y divide-[#e2ded4] border border-[#e2ded4]">
              {matches.map((item) => (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div>
                    <p className="font-semibold">{item.number_plate}</p>
                    <p className="text-xs text-[#6f746e]">
                      {[siteKindLabel(item.site_type, t), item.customer?.name, item.customer?.address].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <button type="button" disabled={creatingId === item.id} onClick={() => openExisting(item.id)} className={buttonClass}>
                    {t("admit.new_job")}
                  </button>
                </div>
              ))}
            </div>
          )}
        </Panel>

        {error && <ErrorMessage message={error} />}

        <form onSubmit={submit}>
          <Panel>
            <div className="border-b border-[#d7d3c8] px-5 py-4">
              <h2 className="font-display text-2xl font-semibold uppercase">{t("admit.new_customer_site")}</h2>
              <p className="mt-1 text-sm text-[#6f746e]">{t("admit.form_hint_site")}</p>
            </div>
            <div className="grid gap-5 p-5 sm:grid-cols-2">
              <label className="relative text-xs font-semibold">
                {t("admit.customer_phone")}
                <input value={customerPhone} onChange={(event) => setCustomerPhone(event.target.value)} className={`${inputClass} mt-2`} placeholder={t("admit.phone_placeholder")} required />
                {customerMatches.length > 0 && (
                  <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-56 overflow-y-auto border border-[#d7d3c8] bg-white shadow-lg">
                    {customerMatches.map((match) => (
                      <button key={match.id} type="button" onClick={() => void pickCustomer(match)} className="block w-full border-b border-[#e2ded4] px-3 py-2.5 text-left last:border-b-0 hover:bg-[#f7f5ef]">
                        <p className="font-semibold">{match.name}</p>
                        <p className="text-xs font-normal text-[#6f746e]">{match.phone}</p>
                      </button>
                    ))}
                  </div>
                )}
              </label>
              <label className="text-xs font-semibold">
                {t("admit.customer_name")}
                <input value={customerName} onChange={(event) => setCustomerName(event.target.value)} className={`${inputClass} mt-2`} required />
              </label>
              <div className="sm:col-span-2">
                <AddressField name="customer_address" label={t("admit.site_address")} value={customerAddress} onChange={setCustomerAddress} required />
              </div>
              {customerSites.length > 0 && (
                <div className="sm:col-span-2">
                  <p className="text-xs font-semibold">{t("admit.existing_sites")}</p>
                  <div className="mt-2 divide-y divide-[#e2ded4] border border-[#e2ded4]">
                    {customerSites.map((site) => (
                      <div key={site.id} className="flex items-center justify-between gap-3 px-3 py-2">
                        <p className="text-sm">
                          <span className="font-semibold">{site.number_plate}</span>
                          <span className="text-[#6f746e]"> · {siteKindLabel(site.site_type, t)}</span>
                        </p>
                        <button type="button" onClick={() => openExisting(site.id)} className={buttonClass}>{t("admit.new_job")}</button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <label className="text-xs font-semibold">
                {t("admit.site_name")}
                <input name="site_name" required maxLength={30} className={`${inputClass} mt-2 uppercase`} placeholder={t("admit.site_placeholder")} />
              </label>
              <label className="text-xs font-semibold">
                {t("admit.site_type")}
                <div className="mt-2">
                  <ChoiceButtons label={t("admit.site_type")} value={siteType} options={siteOptions} onChange={(next) => setSiteType(next as SiteType)} />
                </div>
              </label>
              <label className="text-xs font-semibold">
                {t("admit.job_type")}
                <div className="mt-2">
                  <ChoiceButtons label={t("admit.job_type")} value={jobKind} options={jobOptions} onChange={(next) => setJobKind(next as JobKind)} />
                </div>
              </label>
              <label className="text-xs font-semibold">
                {t("admit.job_date")}
                <input type="date" value={admissionDate} onChange={(event) => setAdmissionDate(event.target.value)} className={`${inputClass} mt-2`} required />
              </label>
              <label className="text-xs font-semibold">
                {t("admit.recorder_brand")}
                <input name="make" className={`${inputClass} mt-2`} placeholder="Hikvision" />
              </label>
              <label className="text-xs font-semibold">
                {t("admit.recorder_model")}
                <input name="model" className={`${inputClass} mt-2`} />
              </label>
              <label className="text-xs font-semibold sm:col-span-2">
                {t("admit.site_notes")}
                <input name="fault_description" className={`${inputClass} mt-2`} placeholder={t("admit.site_notes_placeholder")} />
              </label>
              {employees.length > 0 && (
                <div className="sm:col-span-2">
                  <p className="text-xs font-semibold">{t("admit.assign_employees")}</p>
                  <div className="mt-2">
                    <EmployeePicker employees={employees} selectedIds={employeeIds} onChange={setEmployeeIds} />
                  </div>
                </div>
              )}
            </div>
            <div className="border-t border-[#d7d3c8] px-5 py-4">
              <button disabled={saving} className={buttonClass}>{saving ? t("admit.opening_job") : t("admit.open_job")}</button>
            </div>
          </Panel>
        </form>
      </div>
    </AppShell>
  );
}
