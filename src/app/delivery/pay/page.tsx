"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { ErrorMessage, PageState, Panel, inputClass } from "@/components/ui";
import { api, money } from "@/lib/api";

type Deduction = { number: string; amount: number };

type SalaryRow = {
  employee_id: number;
  name: string;
  role: string;
  orders: number;
  order_numbers: string[];
  km: number;
  gross: number;
  batta: number;
  advance: number;
  batta_orders: Deduction[];
  advance_orders: Deduction[];
  ot_hours: number;
  ot_pay: number;
  night_shift_pay?: number;
  custom_pay?: number;
  net: number;
};

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export default function SalariesPage() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [rows, setRows] = useState<SalaryRow[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setRows(null);
    api<{ data: SalaryRow[] }>(`/delivery/driver-pay?year=${year}&month=${month}`)
      .then((result) => {
        setRows(result.data);
        setError("");
      })
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Unable to load salaries."));
  }, [year, month]);

  return (
    <AppShell title="Salaries" eyebrow={MONTHS[month - 1]}>
      <div className="mb-4 flex flex-wrap gap-2">
        <select value={month} onChange={(event) => setMonth(Number(event.target.value))} className={inputClass}>
          {MONTHS.map((name, index) => <option key={name} value={index + 1}>{name}</option>)}
        </select>
        <input type="number" value={year} onChange={(event) => setYear(Number(event.target.value))} className={`${inputClass} w-28`} />
      </div>
      <p className="mb-4 text-sm text-[#6f746e]">Salaries are calculated from completed orders. There is no basic salary. Company-paid batta is not deducted.</p>
      {error && <div className="mb-4"><ErrorMessage message={error} /></div>}
      {!rows && !error ? <PageState message="Loading salaries..." /> : (
        <div className="space-y-3">
          {rows?.length === 0 && <Panel className="p-4 text-sm text-[#6f746e]">No crew yet. Add a driver or helper under Crew.</Panel>}
          {rows?.map((row) => (
            <Panel key={row.employee_id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-semibold uppercase">{row.name}</h2>
                  <p className="mt-1 text-sm text-[#6f746e]">{row.role === "helper" ? "Helper" : "Driver"} · {row.orders} {row.orders === 1 ? "order" : "orders"}{row.role === "driver" ? ` · ${row.km} km` : ""}</p>
                  {row.order_numbers.length > 0 && <p className="mt-1 text-sm">{row.order_numbers.join(", ")}</p>}
                </div>
                <p className="font-display text-2xl font-semibold">{money(row.net)}</p>
              </div>
              <div className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
                <p>Order pay {money(row.gross)}</p>
                <p>Batta deducted {money(row.batta)}</p>
                <p>Advance deducted {money(row.advance)}</p>
              </div>
              {row.batta_orders.length > 0 && (
                <p className="mt-2 text-sm text-[#6f746e]">Batta: {row.batta_orders.map((item) => `${item.number} ${money(item.amount)}`).join(" · ")}</p>
              )}
              {row.advance_orders.length > 0 && (
                <p className="mt-1 text-sm text-[#6f746e]">Advance: {row.advance_orders.map((item) => `${item.number} ${money(item.amount)}`).join(" · ")}</p>
              )}
              {row.ot_pay > 0 && <p className="mt-1 text-sm">OT {row.ot_hours} h · {money(row.ot_pay)}</p>}
              {(row.night_shift_pay ?? 0) > 0 && <p className="mt-1 text-sm">Night shift {money(row.night_shift_pay ?? 0)}</p>}
              {(row.custom_pay ?? 0) > 0 && <p className="mt-1 text-sm">Custom charges {money(row.custom_pay ?? 0)}</p>}
            </Panel>
          ))}
        </div>
      )}
    </AppShell>
  );
}
