"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { ErrorMessage, PageState, Panel, buttonClass, inputClass } from "@/components/ui";
import { api, money } from "@/lib/api";

type DriverRow = {
  employee_id: number;
  name: string;
  km: number;
  rate_per_km: number;
  gross: number;
  batta: number;
  advance: number;
  ot_hours: number;
  ot_pay: number;
  net: number;
};

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export default function DriverPayPage() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [rows, setRows] = useState<DriverRow[] | null>(null);
  const [rates, setRates] = useState<Record<number, string>>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState<number | null>(null);

  useEffect(() => {
    setRows(null);
    api<{ data: DriverRow[] }>(`/delivery/driver-pay?year=${year}&month=${month}`)
      .then((result) => {
        setRows(result.data);
        setRates(Object.fromEntries(result.data.map((row) => [row.employee_id, row.rate_per_km ? String(row.rate_per_km) : ""])));
        setError("");
      })
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Unable to load driver pay."));
  }, [year, month]);

  async function saveRate(employeeId: number) {
    setSaving(employeeId);
    setError("");
    try {
      await api("/delivery/driver-pay", {
        method: "PUT",
        body: JSON.stringify({
          employee_id: employeeId,
          year,
          month,
          rate_per_km: rates[employeeId] === "" ? 0 : Number(rates[employeeId]),
        }),
      });
      const result = await api<{ data: DriverRow[] }>(`/delivery/driver-pay?year=${year}&month=${month}`);
      setRows(result.data);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save the rate.");
    } finally {
      setSaving(null);
    }
  }

  return (
    <AppShell title="Driver pay" eyebrow={MONTHS[month - 1]}>
      <div className="mb-4 flex flex-wrap gap-2">
        <select value={month} onChange={(event) => setMonth(Number(event.target.value))} className={inputClass}>
          {MONTHS.map((name, index) => <option key={name} value={index + 1}>{name}</option>)}
        </select>
        <input type="number" value={year} onChange={(event) => setYear(Number(event.target.value))} className={`${inputClass} w-28`} />
      </div>
      {error && <div className="mb-4"><ErrorMessage message={error} /></div>}
      {!rows && !error ? <PageState message="Loading driver pay..." /> : (
        <div className="space-y-3">
          {rows?.length === 0 && <Panel className="p-4 text-sm text-[#6f746e]">No drivers yet. Add a driver under Crew, or complete a delivery with kilometres.</Panel>}
          {rows?.map((row) => (
            <Panel key={row.employee_id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-semibold uppercase">{row.name}</h2>
                  <p className="mt-1 text-sm text-[#6f746e]">{row.km} km this month</p>
                </div>
                <p className="font-display text-2xl font-semibold">{money(row.net)}</p>
              </div>
              <div className="mt-3 grid gap-2 text-sm sm:grid-cols-4">
                <p>Gross {money(row.gross)}</p>
                <p>Batta {money(row.batta)}</p>
                <p>Advance {money(row.advance)}</p>
                <p>OT {row.ot_hours} h · {money(row.ot_pay)}</p>
              </div>
              <form
                className="mt-3 flex flex-wrap items-end gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  saveRate(row.employee_id);
                }}
              >
                <label className="block text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">
                  Rate per km
                  <input
                    value={rates[row.employee_id] ?? ""}
                    onChange={(event) => setRates((current) => ({ ...current, [row.employee_id]: event.target.value }))}
                    className={`${inputClass} mt-1 w-32`}
                  />
                </label>
                <button disabled={saving === row.employee_id} className={buttonClass} type="submit">
                  {saving === row.employee_id ? "Saving..." : "Save rate"}
                </button>
              </form>
            </Panel>
          ))}
        </div>
      )}
    </AppShell>
  );
}
