"use client";

import { FormEvent, ReactNode, useEffect, useState } from "react";
import { ErrorMessage, Panel, buttonClass } from "@/components/ui";
import { DeliveryOrder, Lorry, RateBand, moneyNumber, BODY_LABEL, trunkLabel } from "@/lib/delivery";
import { api, money } from "@/lib/api";
import { useLocale } from "@/lib/locale";

type CrewDraft = { employee_id: string; role: "driver" | "helper"; charge: string; charge_per_km: string };
type AssignmentDraft = {
  lorry_id: string;
  cargo_note: string;
  actual_km: string;
  batta: string;
  company_pays_batta: boolean;
  advance: string;
  fuel_litres: string;
  fuel_price: string;
  fuel_is_lump: boolean;
  fuel_amount: string;
  company_pays_fuel: boolean;
  hours_worked: string;
  ot_hourly_rate: string;
  toll: string;
  other_cost: string;
  crew: CrewDraft[];
};

type EmployeeOption = { id: number; name: string; position?: string | null };
type Company = { id: number; name: string; phone?: string | null; address?: string | null };

const inputClass = "h-9 w-full border border-[#c9c5b9] bg-white px-2.5 text-xs outline-none focus:border-[#167c73]";

const emptyCrew = (role: "driver" | "helper"): CrewDraft => ({ employee_id: "", role, charge: "", charge_per_km: "" });

function emptyAssignment(): AssignmentDraft {
  return {
    lorry_id: "",
    cargo_note: "",
    actual_km: "",
    batta: "",
    company_pays_batta: false,
    advance: "",
    fuel_litres: "",
    fuel_price: "",
    fuel_is_lump: true,
    fuel_amount: "",
    company_pays_fuel: false,
    hours_worked: "",
    ot_hourly_rate: "",
    toll: "",
    other_cost: "",
    crew: [emptyCrew("driver")],
  };
}

export type OrderDraft = {
  customer_name: string;
  customer_phone: string;
  customer_address: string;
  pickup_name: string;
  pickup_address: string;
  pickup_contact: string;
  drop_name: string;
  drop_address: string;
  drop_contact: string;
  stop_name: string;
  cargo_description: string;
  cargo_pieces: string;
  cargo_weight: string;
  distance_km: string;
  rate_per_km: string;
  band_key: string;
  bill_return: boolean;
  count_return_fuel: boolean;
  loading_charge: string;
  unloading_charge: string;
  waiting_charge: string;
  extra_lorry_charge: string;
  scheduled_on: string;
  window_label: string;
  notes: string;
  assignments: AssignmentDraft[];
};

export function emptyDraft(): OrderDraft {
  return {
    customer_name: "",
    customer_phone: "",
    customer_address: "",
    pickup_name: "",
    pickup_address: "",
    pickup_contact: "",
    drop_name: "",
    drop_address: "",
    drop_contact: "",
    stop_name: "",
    cargo_description: "",
    cargo_pieces: "",
    cargo_weight: "",
    distance_km: "",
    rate_per_km: "",
    band_key: "",
    bill_return: false,
    count_return_fuel: true,
    loading_charge: "",
    unloading_charge: "",
    waiting_charge: "",
    extra_lorry_charge: "",
    scheduled_on: new Date().toISOString().slice(0, 10),
    window_label: "",
    notes: "",
    assignments: [emptyAssignment()],
  };
}

export function draftFromOrder(order: DeliveryOrder): OrderDraft {
  const cargo = order.cargo[0];
  const blank = emptyAssignment();
  return {
    customer_name: order.customer?.name ?? "",
    customer_phone: order.customer?.phone ?? "",
    customer_address: order.customer?.address ?? "",
    pickup_name: order.pickup_name,
    pickup_address: order.pickup_address ?? "",
    pickup_contact: order.pickup_contact ?? "",
    drop_name: order.drop_name,
    drop_address: order.drop_address ?? "",
    drop_contact: order.drop_contact ?? "",
    stop_name: order.stops[0]?.name ?? "",
    cargo_description: cargo?.description ?? "",
    cargo_pieces: cargo ? String(cargo.pieces) : "",
    cargo_weight: cargo ? String(cargo.weight_ton) : "",
    distance_km: String(order.distance_km),
    rate_per_km: String(order.rate_per_km),
    band_key: order.band_key ?? "",
    bill_return: order.bill_return,
    count_return_fuel: order.count_return_fuel,
    loading_charge: order.loading_charge ? String(order.loading_charge) : "",
    unloading_charge: order.unloading_charge ? String(order.unloading_charge) : "",
    waiting_charge: order.waiting_charge ? String(order.waiting_charge) : "",
    extra_lorry_charge: order.extra_lorry_charge ? String(order.extra_lorry_charge) : "",
    scheduled_on: order.scheduled_on ?? "",
    window_label: order.window_label ?? "",
    notes: order.notes ?? "",
    assignments: order.assignments.length
      ? order.assignments.map((row) => ({
        lorry_id: String(row.lorry_id),
        cargo_note: row.cargo_note ?? "",
        actual_km: row.actual_km ? String(row.actual_km) : "",
        batta: row.batta ? String(row.batta) : "",
        company_pays_batta: Boolean(row.company_pays_batta),
        advance: row.advance ? String(row.advance) : "",
        fuel_litres: row.fuel_litres != null ? String(row.fuel_litres) : "",
        fuel_price: row.fuel_price != null ? String(row.fuel_price) : "",
        fuel_is_lump: row.fuel_amount > 0 ? true : row.fuel_is_lump,
        fuel_amount: row.fuel_amount ? String(row.fuel_amount) : "",
        company_pays_fuel: Boolean(row.company_pays_fuel),
        hours_worked: row.hours_worked != null ? String(row.hours_worked) : "",
        ot_hourly_rate: row.ot_hourly_rate ? String(row.ot_hourly_rate) : "",
        toll: row.toll ? String(row.toll) : "",
        other_cost: row.other_cost ? String(row.other_cost) : "",
        crew: row.crew.length
          ? row.crew.map((member) => ({ employee_id: String(member.employee_id), role: member.role, charge: member.charge ? String(member.charge) : "", charge_per_km: member.charge_per_km ? String(member.charge_per_km) : "" }))
          : [emptyCrew("driver")],
      }))
      : [blank],
  };
}

export function payloadFromDraft(draft: OrderDraft, status: string) {
  const km = moneyNumber(draft.distance_km);
  return {
    customer_name: draft.customer_name,
    customer_phone: draft.customer_phone,
    customer_address: draft.customer_address || null,
    pickup_name: draft.pickup_name,
    pickup_address: draft.pickup_address || null,
    pickup_contact: draft.pickup_contact || null,
    drop_name: draft.drop_name,
    drop_address: draft.drop_address || null,
    drop_contact: draft.drop_contact || null,
    distance_km: km,
    rate_per_km: moneyNumber(draft.rate_per_km),
    band_key: draft.band_key || null,
    bill_return: draft.bill_return,
    count_return_fuel: draft.count_return_fuel,
    loading_charge: moneyNumber(draft.loading_charge),
    unloading_charge: moneyNumber(draft.unloading_charge),
    waiting_charge: moneyNumber(draft.waiting_charge),
    extra_lorry_charge: moneyNumber(draft.extra_lorry_charge),
    scheduled_on: draft.scheduled_on || null,
    window_label: draft.window_label || null,
    notes: draft.notes || null,
    status,
    stops: draft.stop_name.trim() ? [{ name: draft.stop_name.trim() }] : [],
    cargo: draft.cargo_description.trim()
      ? [{ description: draft.cargo_description.trim(), pieces: moneyNumber(draft.cargo_pieces), weight_ton: moneyNumber(draft.cargo_weight) }]
      : [],
    assignments: draft.assignments
      .filter((row) => row.lorry_id)
      .map((row) => ({
        lorry_id: Number(row.lorry_id),
        cargo_note: row.cargo_note || null,
        actual_km: moneyNumber(row.actual_km),
        batta: moneyNumber(row.batta),
        company_pays_batta: row.company_pays_batta,
        advance: moneyNumber(row.advance),
        fuel_litres: null,
        fuel_price: null,
        fuel_amount: moneyNumber(row.fuel_amount),
        fuel_is_lump: true,
        company_pays_fuel: row.company_pays_fuel,
        hours_worked: row.hours_worked === "" ? null : moneyNumber(row.hours_worked),
        ot_hourly_rate: moneyNumber(row.ot_hourly_rate),
        toll: moneyNumber(row.toll),
        other_cost: moneyNumber(row.other_cost),
        crew: row.crew
          .filter((member) => member.employee_id)
          .map((member) => ({
            employee_id: Number(member.employee_id),
            role: member.role,
            charge: moneyNumber(member.charge),
            charge_per_km: member.role === "driver" ? moneyNumber(member.charge_per_km) : 0,
          })),
      })),
  };
}

export function DeliveryOrderForm({
  bands: _bands,
  lorries,
  crew,
  initial,
  saving,
  error,
  showConfirm,
  orderId,
  createOnly = false,
  phase = "assign",
  onSave,
}: {
  bands: RateBand[];
  lorries: Lorry[];
  crew: EmployeeOption[];
  initial?: OrderDraft;
  saving: boolean;
  error: string;
  showConfirm: boolean;
  orderId?: number;
  createOnly?: boolean;
  phase?: "create" | "assign" | "complete";
  onSave: (draft: OrderDraft, status: "pending" | "keep") => void;
}) {
  const [draft, setDraft] = useState<OrderDraft>(initial ?? emptyDraft());
  const [yard, setYard] = useState<Lorry[]>(lorries);
  const [people, setPeople] = useState<EmployeeOption[]>(crew);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [companyId, setCompanyId] = useState("");
  const [addingCompany, setAddingCompany] = useState(false);
  const [companySaving, setCompanySaving] = useState(false);
  const [companyError, setCompanyError] = useState("");
  const { locale } = useLocale();
  const bi = (en: string, si: string) => (locale === "si" ? `${en} / ${si}` : en);

  useEffect(() => {
    api<{ data: Company[] }>("/customers?per_page=100")
      .then((result) => setCompanies(result.data))
      .catch(() => setCompanies([]));
  }, []);

  useEffect(() => {
    if (companyId || !draft.customer_phone) return;
    const match = companies.find((company) => company.phone === draft.customer_phone);
    if (match) setCompanyId(String(match.id));
  }, [companies, companyId, draft.customer_phone]);

  function chooseCompany(id: string) {
    setCompanyId(id);
    const company = companies.find((item) => String(item.id) === id);
    if (!company) return;
    setDraft((current) => ({
      ...current,
      customer_name: company.name,
      customer_phone: company.phone ?? "",
      customer_address: company.address ?? "",
    }));
  }

  async function addCompany() {
    setCompanySaving(true);
    setCompanyError("");
    try {
      const created = await api<Company>("/customers", {
        method: "POST",
        body: JSON.stringify({
          name: draft.customer_name,
          phone: draft.customer_phone,
          address: draft.customer_address || null,
        }),
      });
      setCompanies((current) => [created, ...current.filter((item) => item.id !== created.id)]);
      setCompanyId(String(created.id));
      setAddingCompany(false);
    } catch (caught) {
      setCompanyError(caught instanceof Error ? caught.message : "Unable to add the company.");
    } finally {
      setCompanySaving(false);
    }
  }

  useEffect(() => {
    if (crew.length) setPeople(crew);
  }, [crew]);

  useEffect(() => {
    if (crew.length) return;
    api<{ data: EmployeeOption[] }>("/employees/options")
      .then((result) => setPeople(result.data))
      .catch(() => setPeople([]));
  }, [crew.length]);

  useEffect(() => {
    if (!draft.scheduled_on) return;
    const params = new URLSearchParams({ on: draft.scheduled_on });
    if (orderId) params.set("except", String(orderId));
    api<{ data: Lorry[] }>(`/delivery/lorries?${params.toString()}`)
      .then((result) => setYard(result.data))
      .catch(() => setYard(lorries));
  }, [draft.scheduled_on, lorries, orderId]);

  function set<K extends keyof OrderDraft>(key: K, value: OrderDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function updateAssignment(index: number, patch: Partial<AssignmentDraft>) {
    setDraft((current) => ({
      ...current,
      assignments: current.assignments.map((row, i) => i === index ? { ...row, ...patch } : row),
    }));
  }

  function openNewCompany() {
    setAddingCompany((open) => {
      if (!open) {
        setCompanyId("");
        setDraft((current) => ({ ...current, customer_name: "", customer_phone: "", customer_address: "" }));
      }
      return !open;
    });
  }

  function submit(event: FormEvent, status: "pending" | "keep") {
    event.preventDefault();
    if (!draft.customer_name.trim() || !draft.customer_phone.trim()) {
      setCompanyError(bi("Choose a company, or add one with a name and phone.", "සමාගමක් තෝරන්න, නැතහොත් නමක් සහ දුරකථනයක් සමඟ එක් කරන්න."));
      return;
    }
    setCompanyError("");
    onSave(draft, status);
  }

  const hasDriver = draft.assignments.some((row) => row.crew.some((member) => member.role === "driver" && member.employee_id));
  const tripOnly = createOnly || phase === "create";
  const showTripClose = phase === "complete";

  return (
    <form className={`grid w-full items-start gap-4 ${tripOnly ? "" : "xl:grid-cols-2"}`} onSubmit={(event) => submit(event, showConfirm ? "pending" : "keep")}>
      <Panel className="space-y-5 p-6 sm:p-8">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-64 flex-1">
            <Field label={bi("Company", "සමාගම")}>
              <select value={companyId} onChange={(event) => { setAddingCompany(false); chooseCompany(event.target.value); }} className={inputClass}>
                <option value="">{bi("Choose a company", "සමාගමක් තෝරන්න")}</option>
                {companies.map((company) => (
                  <option key={company.id} value={company.id}>{company.name}{company.phone ? ` · ${company.phone}` : ""}</option>
                ))}
              </select>
            </Field>
          </div>
          <button type="button" className="mb-1 text-xs font-bold text-[#167c73]" onClick={openNewCompany}>
            {addingCompany ? bi("Close", "වසන්න") : `+ ${bi("Add company", "සමාගමක් එක් කරන්න")}`}
          </button>
        </div>
        {addingCompany && (
          <div className="grid gap-3 border border-[#e2ded4] bg-white p-3 sm:grid-cols-3">
            <Field label={bi("Company name", "සමාගමේ නම")}><input value={draft.customer_name} onChange={(event) => { setCompanyId(""); set("customer_name", event.target.value); }} className={inputClass} /></Field>
            <Field label={bi("Phone", "දුරකථනය")}><input value={draft.customer_phone} onChange={(event) => { setCompanyId(""); set("customer_phone", event.target.value); }} className={inputClass} /></Field>
            <Field label={bi("Address", "ලිපිනය")}><input value={draft.customer_address} onChange={(event) => set("customer_address", event.target.value)} className={inputClass} /></Field>
            <div className="sm:col-span-3">
              <button type="button" disabled={companySaving || !draft.customer_name || !draft.customer_phone} onClick={addCompany} className={buttonClass}>
                {companySaving ? bi("Saving...", "සුරකිමින්...") : bi("Save company", "සමාගම සුරකින්න")}
              </button>
            </div>
          </div>
        )}
        {companyId && !addingCompany && (
          <p className="text-xs text-[#6f746e]">{draft.customer_phone}{draft.customer_address ? ` · ${draft.customer_address}` : ""}</p>
        )}
        {companyError && <p className="text-xs text-[#b84837]">{companyError}</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={bi("Pickup", "ලබාගැනීම")}><input required value={draft.pickup_name} onChange={(event) => set("pickup_name", event.target.value)} className={inputClass} /></Field>
          <Field label={bi("Pickup address", "ලබාගැනීමේ ලිපිනය")}><input value={draft.pickup_address} onChange={(event) => set("pickup_address", event.target.value)} className={inputClass} /></Field>
          <Field label={bi("Drop", "භාරදීම")}><input required value={draft.drop_name} onChange={(event) => set("drop_name", event.target.value)} className={inputClass} /></Field>
          <Field label={bi("Drop address", "භාරදීමේ ලිපිනය")}><input value={draft.drop_address} onChange={(event) => set("drop_address", event.target.value)} className={inputClass} /></Field>
          <Field label={bi("Stop on the way", "මඟේ නැවතුම")}><input value={draft.stop_name} onChange={(event) => set("stop_name", event.target.value)} placeholder={bi("None", "නැත")} className={inputClass} /></Field>
          <Field label={bi("Cargo", "භාණ්ඩ")}><input value={draft.cargo_description} onChange={(event) => set("cargo_description", event.target.value)} className={inputClass} /></Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-4">
          <Field label={bi("Pieces", "කෑලි")}><input value={draft.cargo_pieces} onChange={(event) => set("cargo_pieces", event.target.value)} className={inputClass} /></Field>
          <Field label={bi("Tons", "ටොන්")}><input value={draft.cargo_weight} onChange={(event) => set("cargo_weight", event.target.value)} className={inputClass} /></Field>
          <Field label={bi("Date", "දිනය")}><input type="date" value={draft.scheduled_on} onChange={(event) => set("scheduled_on", event.target.value)} className={inputClass} /></Field>
          <Field label={bi("Window", "වේලාව")}><input value={draft.window_label} onChange={(event) => set("window_label", event.target.value)} placeholder={bi("By noon", "දහවලට පෙර")} className={inputClass} /></Field>
        </div>
      </Panel>

      {!tripOnly && <Panel className="space-y-4 p-6 sm:p-8">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold uppercase">{showTripClose ? bi("Close this trip", "මෙම ගමන අවසන් කරන්න") : bi("Lorries on this order", "මෙම ඇණවුමේ ලොරි")}</h2>
            <p className="mt-1 text-sm text-[#6f746e]">{showTripClose
              ? bi("Add the kilometres, driver charge per km, helper charge, advance, and hours after the delivery is complete.", "බෙදාහැරීම අවසන් වූ පසු කිලෝමීටර්, කිලෝමීටරයකට රියදුරු ගාස්තුව, සහායක ගාස්තුව, අත්තිකාරම් සහ පැය එක් කරන්න.")
              : bi("Assign a lorry and driver. The order stays pending until a driver is saved, then it is accepted.", "ලොරියක් සහ රියදුරෙකු පවරන්න. රියදුරෙකු සුරකින තුරු ඇණවුම පොරොත්තුවේ පවතී. ඉන්පසු එය පිළිගනී.")}</p>
          </div>
          <button
            type="button"
            className="text-xs font-bold text-[#167c73]"
            onClick={() => setDraft((current) => ({
              ...current,
              assignments: [...current.assignments, emptyAssignment()],
            }))}
          >
            + {bi("Add another lorry", "තව ලොරියක් එක් කරන්න")}
          </button>
        </div>
        {yard.length > 0 && yard.every((item) => item.status === "maintenance" || item.busy_order) && (
          <p className="text-xs text-[#b84837]">{bi(`Every lorry is held on ${draft.scheduled_on}. Choose another date and the free ones can be selected.`, `${draft.scheduled_on} දිනයේ සෑම ලොරියක්ම වෙන් කර ඇත. වෙන දිනයක් තෝරන්න.`)}</p>
        )}
        {draft.assignments.map((row, index) => {
          const lorry = yard.find((item) => String(item.id) === row.lorry_id);
          return (
            <div key={index} className="border border-[#e2ded4] p-3">
              <div className="grid gap-2 md:grid-cols-[1.4fr_1fr_auto]">
                <Field label={bi("Lorry", "ලොරිය")}>
                  <select value={row.lorry_id} onChange={(event) => updateAssignment(index, { lorry_id: event.target.value })} className={inputClass}>
                    <option value="">{bi("Choose a lorry", "ලොරියක් තෝරන්න")}</option>
                    {yard.map((item) => (
                      <option key={item.id} value={item.id} disabled={item.status === "maintenance" || Boolean(item.busy_order)}>
                        {item.plate} · {BODY_LABEL[item.body] ?? item.body}{item.trunk_ft ? ` · ${trunkLabel(item.trunk_ft)}` : ""}
                        {item.status === "maintenance" ? ` · ${bi("maintenance", "අලුත්වැඩියාව")}` : item.busy_order ? ` · ${bi("busy", "කාර්යබහුල")} ${item.busy_order.number}` : ` · ${bi("free", "නිදහස්")}`}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label={bi("Load on this lorry", "මෙම ලොරියේ බර")}><input value={row.cargo_note} onChange={(event) => updateAssignment(index, { cargo_note: event.target.value })} className={inputClass} /></Field>
                {draft.assignments.length > 1 && (
                  <button type="button" className="self-end text-xs font-bold text-[#b84837]" onClick={() => setDraft((current) => ({ ...current, assignments: current.assignments.filter((_, i) => i !== index) }))}>{bi("Remove", "ඉවත් කරන්න")}</button>
                )}
              </div>
              <div className="mt-3 space-y-2">
                {row.crew.map((member, crewIndex) => (
                  <div key={crewIndex} className={`grid gap-2 ${showTripClose ? "sm:grid-cols-[90px_1fr_140px_auto]" : "sm:grid-cols-[90px_1fr_auto]"}`}>
                    <p className="self-center text-[10px] font-bold uppercase text-[#6f746e]">{member.role === "driver" ? bi("Driver", "රියදුරු") : bi("Helper", "සහායක")}</p>
                    <select
                      value={member.employee_id}
                      onChange={(event) => updateAssignment(index, { crew: row.crew.map((line, i) => i === crewIndex ? { ...line, employee_id: event.target.value } : line) })}
                      className={inputClass}
                    >
                      <option value="">{member.role === "driver" ? bi("Choose a driver", "රියදුරෙකු තෝරන්න") : bi("Choose a helper", "සහායකයෙකු තෝරන්න")}</option>
                      {people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                    </select>
                    {showTripClose && member.role === "driver" && (
                      <input value={member.charge_per_km} onChange={(event) => updateAssignment(index, { crew: row.crew.map((line, i) => i === crewIndex ? { ...line, charge_per_km: event.target.value } : line) })} placeholder={bi("Charge per km", "කි.මී. ගාස්තුව")} className={inputClass} />
                    )}
                    {showTripClose && member.role === "helper" && (
                      <input value={member.charge} onChange={(event) => updateAssignment(index, { crew: row.crew.map((line, i) => i === crewIndex ? { ...line, charge: event.target.value } : line) })} placeholder={bi("Helper charge", "සහායක ගාස්තුව")} className={inputClass} />
                    )}
                    {member.role === "helper" && (
                      <button type="button" className="text-xs font-bold text-[#b84837]" onClick={() => updateAssignment(index, { crew: row.crew.filter((_, i) => i !== crewIndex) })}>{bi("Remove", "ඉවත් කරන්න")}</button>
                    )}
                  </div>
                ))}
                {showTripClose && row.crew.some((member) => member.role === "driver" && moneyNumber(member.charge_per_km) > 0) && (
                  <p className="text-xs text-[#6f746e]">
                    {bi("Driver trip charge", "රියදුරු ගමන් ගාස්තුව")} {moneyNumber(row.actual_km)} km × Rs {moneyNumber(row.crew.find((member) => member.role === "driver")?.charge_per_km)} = {money(moneyNumber(row.actual_km) * moneyNumber(row.crew.find((member) => member.role === "driver")?.charge_per_km))}
                  </p>
                )}
                <button type="button" className="text-xs font-bold text-[#167c73]" onClick={() => updateAssignment(index, { crew: [...row.crew, emptyCrew("helper")] })}>+ {bi("Add helper", "සහායකයෙකු එක් කරන්න")}</button>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <Field label={bi("Batta allowance", "බත්ත දීමනාව")}>
                  <input value={row.batta} onChange={(event) => updateAssignment(index, { batta: event.target.value })} className={inputClass} />
                </Field>
                <label className="flex items-end gap-2 pb-2 text-xs">
                  <input type="checkbox" checked={row.company_pays_batta} onChange={(event) => updateAssignment(index, { company_pays_batta: event.target.checked })} />
                  {bi("Company pays batta", "සමාගම බත්ත ගෙවයි")}
                </label>
                <Field label={bi("Fuel cost", "ඉන්ධන වියදම")}>
                  <input value={row.fuel_amount} onChange={(event) => updateAssignment(index, { fuel_amount: event.target.value })} className={inputClass} />
                </Field>
                <label className="flex items-end gap-2 pb-2 text-xs">
                  <input type="checkbox" checked={row.company_pays_fuel} onChange={(event) => updateAssignment(index, { company_pays_fuel: event.target.checked })} />
                  {bi("Company pays fuel", "සමාගම ඉන්ධන ගෙවයි")}
                </label>
                {showTripClose && (
                  <>
                    <Field label={bi("Kilometres travelled", "ගමන් කළ කිලෝමීටර්")}>
                      <input value={row.actual_km} onChange={(event) => updateAssignment(index, { actual_km: event.target.value })} className={inputClass} />
                    </Field>
                    <p className="self-end text-xs text-[#6f746e]">
                      {bi("Lorry rate", "ලොරි ගාස්තුව")} Rs {moneyNumber(lorry?.rate_per_km)} / km
                      {moneyNumber(row.actual_km) > 0 ? ` · ${money(moneyNumber(row.actual_km) * moneyNumber(lorry?.rate_per_km))}` : ""}
                    </p>
                    <Field label={bi("Advance", "අත්තිකාරම්")}>
                      <input value={row.advance} onChange={(event) => updateAssignment(index, { advance: event.target.value })} className={inputClass} />
                    </Field>
                    <Field label={bi("Hours worked", "වැඩ කළ පැය")}>
                      <input value={row.hours_worked} onChange={(event) => updateAssignment(index, { hours_worked: event.target.value })} className={inputClass} />
                    </Field>
                    <Field label={bi("OT per hour", "පැයක අතිකාල ගාස්තුව")}>
                      <input value={row.ot_hourly_rate} onChange={(event) => updateAssignment(index, { ot_hourly_rate: event.target.value })} className={inputClass} />
                    </Field>
                  </>
                )}
              </div>
              {showTripClose && moneyNumber(row.hours_worked) > 9 && (
                <p className="mt-2 text-xs text-[#6f746e]">
                  {bi(
                    `OT ${Math.round((moneyNumber(row.hours_worked) - 9) * 100) / 100} h × Rs ${moneyNumber(row.ot_hourly_rate)} = ${money((moneyNumber(row.hours_worked) - 9) * moneyNumber(row.ot_hourly_rate))}`,
                    `අතිකාල ${Math.round((moneyNumber(row.hours_worked) - 9) * 100) / 100} පැය`,
                  )}
                </p>
              )}
              <p className="mt-2 text-xs text-[#6f746e]">{bi("Checked means the company pays it and it is added to the bill. Unchecked batta is deducted from the driver's month-end salary. Unchecked fuel stays an expense.", "සලකුණු කළ විට සමාගම ගෙවන අතර බිලට එකතු වේ. සලකුණු නොකළ බත්ත මාස අවසාන රියදුරු වැටුපෙන් අඩු වේ. සලකුණු නොකළ ඉන්ධන වියදමක් ලෙස පවතී.")}</p>
            </div>
          );
        })}
      </Panel>}

      {error && <ErrorMessage message={error} />}
      <div className={`flex flex-wrap gap-2 ${tripOnly ? "" : "xl:col-span-2"}`}>
        <button disabled={saving} className="inline-flex h-9 items-center bg-[#20221f] px-4 text-xs font-semibold text-white disabled:opacity-50" type="submit">
          {saving ? bi("Saving...", "සුරකිමින්...") : tripOnly ? bi("Save pending order", "පොරොත්තු ඇණවුම සුරකින්න") : hasDriver ? bi("Save order", "ඇණවුම සුරකින්න") : bi("Save assignment", "පැවරීම සුරකින්න")}
        </button>
      </div>
    </form>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block text-xs font-bold uppercase tracking-wide text-[#6f746e]">{label}<span className="mt-1.5 block font-normal normal-case tracking-normal text-[#20221f]">{children}</span></label>;
}
