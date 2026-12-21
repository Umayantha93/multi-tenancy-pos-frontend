"use client";

import { FormEvent, useEffect, useState } from "react";
import { Eye, Fingerprint, Pencil, Plus, Power, X } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { buttonClass, ErrorMessage, inputClass, PageState, Panel } from "@/components/ui";
import { api, Branch, currentFeatures, currentUser, formatDate, mediaUrl, money } from "@/lib/api";

type Allowance = { name: string; amount: number | string; kind?: string; min_days?: number };
type Shift = { id: number; name: string };
type Employee = {
  id: number;
  name: string;
  nic: string;
  phone: string;
  position: string;
  photo_url?: string | null;
  base_salary: string;
  overtime_hourly_rate?: string;
  fingerprint_id?: string | null;
  pay_type?: "monthly" | "daily";
  daily_rate?: string | null;
  commission_percent?: string | null;
  active: boolean;
  bills?: Array<{
    id: number;
    bill_number?: string;
    admission_date?: string | null;
    job_kind?: string | null;
    vehicle?: { number_plate?: string | null } | null;
    pivot?: { commission_amount?: string | number | null; commission_deducted_at?: string | null };
  }>;
  epf_enabled?: boolean;
  paid_leave_days_per_year?: number | null;
  default_shift_id?: number | null;
  home_branch_id?: number | null;
  home_branch?: { id: number; name: string } | null;
  default_shift?: Shift | null;
  allowances?: Allowance[] | null;
};

type Mode = "add" | "edit" | "view" | null;

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [showInactive, setShowInactive] = useState(false);
  const [mode, setMode] = useState<Mode>(null);
  const [selected, setSelected] = useState<Employee | null>(null);
  const [error, setError] = useState("");
  const [payType, setPayType] = useState("monthly");
  const wholesale = currentUser()?.tenant?.business_type === "wholesale";

  function load() {
    api<{ data: Employee[] }>(`/employees?per_page=100${showInactive ? "" : "&active_only=1"}`)
      .then((result) => setEmployees(result.data))
      .catch((caught) => setError(caught.message));
  }

  useEffect(() => { load(); }, [showInactive]);

  useEffect(() => {
    api<Shift[]>("/work-shifts").then(setShifts).catch(() => setShifts([]));
    api<{ data: Branch[] }>("/branches").then((result) => setBranches(result.data)).catch(() => setBranches([]));
  }, []);

  function openAdd() {
    setSelected(null);
    setPayType("monthly");
    setMode("add");
    setError("");
  }

  function openView(employee: Employee) {
    setSelected(employee);
    setMode("view");
    setError("");
    api<Employee>(`/employees/${employee.id}`)
      .then((detail) => setSelected(detail))
      .catch(() => undefined);
  }

  function openEdit(employee: Employee) {
    setSelected(employee);
    setPayType(employee.pay_type || "monthly");
    setMode("edit");
    setError("");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    const allowanceName = String(data.allowance_name || "").trim();
    const payload = {
      name: data.name,
      nic: data.nic,
      phone: data.phone || null,
      position: data.position || null,
      pay_type: payType,
      amount: data.amount === "" ? 0 : data.amount,
      commission_percent: data.commission_percent === "" ? null : data.commission_percent,
      overtime_hourly_rate: data.overtime_hourly_rate || 0,
      fingerprint_id: data.fingerprint_id || null,
      epf_enabled: data.epf_enabled === "1",
      paid_leave_days_per_year: data.paid_leave_days_per_year ? Number(data.paid_leave_days_per_year) : null,
      default_shift_id: data.default_shift_id ? Number(data.default_shift_id) : null,
      home_branch_id: data.home_branch_id ? Number(data.home_branch_id) : null,
      allowances: allowanceName
        ? [{ name: allowanceName, amount: Number(data.allowance_amount || 0), kind: data.allowance_kind || "fixed", min_days: Number(data.allowance_min_days || 0) }]
        : [],
    };
    try {
      const saved = mode === "edit" && selected
        ? await api<Employee>(`/employees/${selected.id}`, { method: "PUT", body: JSON.stringify(payload) })
        : await api<Employee>("/employees", { method: "POST", body: JSON.stringify(payload) });
      const photo = form.querySelector<HTMLInputElement>('input[name="photo"]')?.files?.[0];
      if (photo) {
        const body = new FormData();
        body.append("photo", photo);
        await api(`/employees/${saved.id}/photo`, { method: "POST", body });
      }
      form.reset();
      setMode(null);
      setSelected(null);
      load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save employee.");
    }
  }

  async function deactivate(employee: Employee) {
    if (!window.confirm(`Deactivate ${employee.name}? They will drop off payroll until reactivated.`)) return;
    try {
      await api(`/employees/${employee.id}`, { method: "DELETE" });
      setMode(null);
      setSelected(null);
      load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not deactivate employee.");
    }
  }

  async function reactivate(employee: Employee) {
    try {
      await api(`/employees/${employee.id}/activate`, { method: "POST" });
      setMode(null);
      setSelected(null);
      load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not reactivate employee.");
    }
  }

  const firstAllowance = selected?.allowances?.[0];

  return (
    <AppShell
      title="Team"
      eyebrow={`${employees.length} ${showInactive ? "" : "active "}employees`}
      action={
        <div className="flex gap-2">
          <button type="button" onClick={() => setShowInactive((value) => !value)} className="flex h-8 items-center border border-[#20221f] bg-white px-3 text-xs font-bold uppercase">
            {showInactive ? "Active only" : "Show inactive"}
          </button>
          <button onClick={openAdd} className="flex h-8 items-center gap-2 bg-[#f5c842] px-2.5 text-[11px] font-semibold">
            <Plus size={18} /><span className="hidden sm:inline">Add employee</span>
          </button>
        </div>
      }
    >
      {error && <div className="mb-5"><ErrorMessage message={error} /></div>}

      {employees.length === 0 && !error ? (
        <PageState message="No employees have been added." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {employees.map((employee) => (
            <Panel key={employee.id} className="p-5">
              <button type="button" onClick={() => openView(employee)} className="w-full text-left">
                <div className="flex items-start justify-between">
                  {mediaUrl(employee.photo_url) ? (
                    <img src={mediaUrl(employee.photo_url) ?? ""} alt="" className="size-12 object-cover" />
                  ) : (
                    <span className="grid size-12 place-items-center bg-[#242723] font-display text-xl text-white">
                      {employee.name.split(" ").map((part) => part[0]).slice(0, 2).join("")}
                    </span>
                  )}
                  <span className={`flex items-center gap-1 px-2 py-1 text-[10px] font-bold ${employee.active ? "bg-[#167c73]/10 text-[#167c73]" : "bg-[#b84837]/10 text-[#b84837]"}`}>
                    <Fingerprint size={13} />{employee.fingerprint_id || "—"}
                  </span>
                </div>
                <h2 className="mt-5 font-display text-2xl font-semibold uppercase">{employee.name}</h2>
                <p className="text-sm text-[#167c73]">{employee.position}{employee.epf_enabled ? " · EPF" : ""}</p>
                <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#d7d3c8] pt-4 text-xs">
                  <div><p className="text-[#6f746e]">NIC</p><strong>{employee.nic}</strong></div>
                  <div><p className="text-[#6f746e]">Phone</p><strong>{employee.phone}</strong></div>
                  <div className="col-span-2"><p className="text-[#6f746e]">{wholesale ? "Monthly salary" : `Amount · ${employee.pay_type === "daily" ? "Daily" : "Monthly"}`}</p><strong>{money(employee.pay_type === "daily" ? employee.daily_rate || 0 : employee.base_salary)}</strong></div>
                </div>
              </button>
              <div className="mt-4 flex gap-2 border-t border-[#d7d3c8] pt-4">
                <button type="button" onClick={() => openView(employee)} className="flex flex-1 items-center justify-center gap-2 py-2 text-xs font-bold uppercase hover:bg-[#eeece5]">
                  <Eye size={14} /> View
                </button>
                <button type="button" onClick={() => openEdit(employee)} className="flex flex-1 items-center justify-center gap-2 py-2 text-xs font-bold uppercase text-[#167c73] hover:bg-[#eeece5]">
                  <Pencil size={14} /> Edit
                </button>
              </div>
            </Panel>
          ))}
        </div>
      )}

      {mode === "view" && selected && (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/55 p-4">
          <div className="my-8 w-full max-w-xl bg-[#f3f0e8]">
            <div className="flex items-center justify-between border-b border-[#d7d3c8] p-5">
              <h2 className="font-display text-3xl font-semibold uppercase">Employee details</h2>
              <button type="button" onClick={() => setMode(null)} aria-label="Close"><X /></button>
            </div>
            <div className="grid gap-4 p-5 sm:grid-cols-2 text-sm">
              {mediaUrl(selected.photo_url) && (
                <img src={mediaUrl(selected.photo_url) ?? ""} alt="" className="size-20 object-cover sm:col-span-2" />
              )}
              {[
                ["Full name", selected.name],
                ["Position", selected.position],
                ["NIC", selected.nic],
                ["Phone", selected.phone],
                ["Pay type", selected.pay_type === "daily" ? "Daily" : "Monthly"],
                [wholesale ? "Monthly salary" : "Amount", money(selected.pay_type === "daily" ? selected.daily_rate || 0 : selected.base_salary || 0)],
                ["OT hourly rate", selected.overtime_hourly_rate ? money(selected.overtime_hourly_rate) : "—"],
                ["Fingerprint ID", selected.fingerprint_id || "—"],
                ["Status", selected.active ? "Active" : "Inactive"],
                ["EPF / ETF", selected.epf_enabled ? "On" : "Off"],
                ["Paid leave / year", selected.paid_leave_days_per_year != null ? String(selected.paid_leave_days_per_year) : "Not set"],
                ["Default shift", selected.default_shift?.name ?? "None"],
                ["Home shop", selected.home_branch?.name ?? "—"],
                ["Allowance", firstAllowance ? `${firstAllowance.name} ${money(firstAllowance.amount)}` : "None"],
              ].map(([label, value]) => (
                <div key={label}>
                  <p className="text-[10px] font-bold uppercase text-[#6f746e]">{label}</p>
                  <p className="mt-1 font-semibold">{value}</p>
                </div>
              ))}
            </div>
            <div className="border-t border-[#d7d3c8] px-5 py-4">
              <p className="text-[10px] font-bold uppercase text-[#6f746e]">Past jobs</p>
              {(selected.bills ?? []).length === 0 ? (
                <p className="mt-2 text-sm text-[#6f746e]">No job cards yet.</p>
              ) : (
                <ul className="mt-2 divide-y divide-[#e2ded4] text-sm">
                  {(selected.bills ?? []).map((job) => (
                    <li key={job.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <span>
                        <strong>{job.bill_number || `#${job.id}`}</strong>
                        <span className="ml-2 text-[#6f746e]">{formatDate(job.admission_date)}{job.vehicle?.number_plate ? ` · ${job.vehicle.number_plate}` : ""}</span>
                      </span>
                      <span className="text-xs">
                        {job.pivot?.commission_deducted_at
                          ? `Commission ${money(job.pivot.commission_amount || 0)} deducted`
                          : job.pivot?.commission_amount
                            ? `Commission ${money(job.pivot.commission_amount)}`
                            : "No commission deducted"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="flex justify-end gap-2 border-t border-[#d7d3c8] p-5">
              {selected.active ? (
                <button type="button" onClick={() => deactivate(selected)} className="flex h-8 items-center gap-2 border border-[#b84837] bg-white px-3 text-[11px] font-semibold text-[#b84837]">
                  <Power size={16} /> Deactivate
                </button>
              ) : (
                <button type="button" onClick={() => reactivate(selected)} className="flex h-8 items-center gap-2 border border-[#167c73] bg-white px-3 text-[11px] font-semibold text-[#167c73]">
                  <Power size={16} /> Reactivate
                </button>
              )}
              <button type="button" onClick={() => openEdit(selected)} className={buttonClass}>
                <Pencil size={16} /> Edit employee
              </button>
            </div>
          </div>
        </div>
      )}

      {(mode === "add" || mode === "edit") && (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/55 p-4">
          <form key={selected?.id ?? "new"} onSubmit={save} className="my-8 w-full max-w-xl bg-[#f3f0e8]">
            <div className="flex items-center justify-between border-b border-[#d7d3c8] p-5">
              <h2 className="font-display text-3xl font-semibold uppercase">{mode === "edit" ? "Edit employee" : "Add employee"}</h2>
              <button type="button" onClick={() => setMode(null)} aria-label="Close"><X /></button>
            </div>
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <label className="text-xs font-bold uppercase sm:col-span-2">
                Photo
                <input name="photo" type="file" accept="image/*" className={`${inputClass} mt-2`} />
              </label>
              {[
                ["name", "Full name", selected?.name ?? "", true],
                ["nic", "NIC", selected?.nic ?? "", true],
                ["phone", "Phone", selected?.phone ?? "", false],
                ["position", "Position", selected?.position ?? "", false],
                ["overtime_hourly_rate", "OT hourly rate", selected?.overtime_hourly_rate ?? "", false],
                ["fingerprint_id", "Fingerprint ID", selected?.fingerprint_id ?? "", false],
              ].map(([name, label, value, required]) => (
                <label key={String(name)} className={`text-xs font-bold uppercase ${name === "fingerprint_id" ? "sm:col-span-2" : ""}`}>
                  {label}
                  <input
                    name={String(name)}
                    defaultValue={String(value)}
                    required={Boolean(required)}
                    type={String(name).includes("salary") || String(name).includes("rate") ? "number" : "text"}
                    step="0.01"
                    className={`${inputClass} mt-2`}
                  />
                </label>
              ))}
              <label className="text-xs font-bold uppercase">
                Pay type
                <select name="pay_type" value={payType} onChange={(event) => setPayType(event.target.value)} className={`${inputClass} mt-2`}>
                  <option value="monthly">Monthly</option>
                  <option value="daily">Daily</option>
                </select>
              </label>
              <label className="text-xs font-bold uppercase">
                {wholesale ? "Monthly salary" : "Amount"}
                <input
                  name="amount"
                  type="number"
                  min="0"
                  step="0.01"
                  defaultValue={selected ? (selected.pay_type === "daily" ? selected.daily_rate ?? "" : selected.base_salary ?? "") : ""}
                  className={`${inputClass} mt-2`}
                />
              </label>
              {currentFeatures().includes("job_commissions") && (currentUser()?.tenant?.commission_type ?? "labor_excess") === "line_percent" && (
                <label className="text-xs font-bold uppercase sm:col-span-2">
                  Commission percent of labor and service
                  <input name="commission_percent" type="number" min="0" max="100" step="0.01" defaultValue={selected?.commission_percent ?? ""} className={`${inputClass} mt-2`} />
                </label>
              )}
              {currentFeatures().includes("job_commissions") && (currentUser()?.tenant?.commission_type ?? "labor_excess") !== "line_percent" && (
                <p className="text-xs font-normal normal-case text-[#6f746e] sm:col-span-2">
                  {payType === "daily"
                    ? "Daily: this amount is the rate for one day. Enter days and half days on Attendance. Additions and deductions change the month total on payroll, not the commission comparison."
                    : "Monthly: this amount is the salary commission compares. Additions and deductions on Attendance change the payroll total, not the commission comparison."}
                  {" "}Paid repair labor counts in full and service labor at half. If counted labor is above that pay, the employee receives 10% of the difference.
                </p>
              )}
              <label className="text-xs font-bold uppercase">
                Paid leave days / year
                <input name="paid_leave_days_per_year" type="number" min="0" defaultValue={selected?.paid_leave_days_per_year ?? ""} className={`${inputClass} mt-2`} />
              </label>
              <label className="text-xs font-bold uppercase">
                Default shift
                <select name="default_shift_id" defaultValue={selected?.default_shift_id ?? ""} className={`${inputClass} mt-2`}>
                  <option value="">None (OT = hours − 8)</option>
                  {shifts.map((shift) => <option key={shift.id} value={shift.id}>{shift.name}</option>)}
                </select>
              </label>
              <label className="text-xs font-bold uppercase">
                Home shop
                <select name="home_branch_id" defaultValue={selected?.home_branch_id ?? ""} className={`${inputClass} mt-2`}>
                  <option value="">Default Main</option>
                  {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
                </select>
              </label>
              <label className="flex items-center gap-2 text-xs font-bold uppercase sm:col-span-2">
                <input name="epf_enabled" type="checkbox" value="1" defaultChecked={Boolean(selected?.epf_enabled)} />
                Enable EPF 8% / 12% and ETF 3%
              </label>
              <label className="text-xs font-bold uppercase">
                Allowance name
                <input name="allowance_name" defaultValue={firstAllowance?.name ?? ""} className={`${inputClass} mt-2`} />
              </label>
              <label className="text-xs font-bold uppercase">
                Allowance amount
                <input name="allowance_amount" type="number" min="0" step="0.01" defaultValue={firstAllowance?.amount ?? ""} className={`${inputClass} mt-2`} />
              </label>
              <label className="text-xs font-bold uppercase">
                Allowance type
                <select name="allowance_kind" defaultValue={firstAllowance?.kind ?? "fixed"} className={`${inputClass} mt-2`}>
                  <option value="fixed">Fixed monthly</option>
                  <option value="attendance">If attendance met</option>
                </select>
              </label>
              <label className="text-xs font-bold uppercase">
                Min days (attendance)
                <input name="allowance_min_days" type="number" min="0" defaultValue={firstAllowance?.min_days ?? ""} className={`${inputClass} mt-2`} />
              </label>
            </div>
            <div className="flex justify-end border-t border-[#d7d3c8] p-5">
              <button className={buttonClass}>{mode === "edit" ? "Save changes" : "Save employee"}</button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
