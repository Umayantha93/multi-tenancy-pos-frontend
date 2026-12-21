"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { ErrorMessage, PageState, Panel, SuccessMessage, buttonClass, inputClass } from "@/components/ui";
import { api, currentUser, mediaUrl, money } from "@/lib/api";

type SalaryRow = {
  employee_id: number;
  name: string;
  position?: string | null;
  photo_url?: string | null;
  monthly_salary: number;
  amount: number;
  status: "unpaid" | "paid";
  paid_on?: string | null;
  saved: boolean;
};

type Sheet = {
  month: number;
  year: number;
  rows: SalaryRow[];
  unpaid_total: number;
  paid_total: number;
};

export default function WholesaleSalariesPage() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [amounts, setAmounts] = useState<Record<number, string>>({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [working, setWorking] = useState(false);
  const owner = currentUser()?.role === "business_owner";

  const load = useCallback(() => {
    setError("");
    api<Sheet>(`/wholesale/salaries?month=${month}&year=${year}`)
      .then((result) => {
        setSheet(result);
        setAmounts(Object.fromEntries(result.rows.map((row) => [row.employee_id, String(row.amount ?? 0)])));
      })
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Could not load salaries."));
  }, [month, year]);

  useEffect(() => { load(); }, [load]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!sheet) return;
    setWorking(true);
    setError("");
    setNotice("");
    try {
      const result = await api<Sheet>("/wholesale/salaries", {
        method: "PUT",
        body: JSON.stringify({
          month,
          year,
          rows: sheet.rows
            .filter((row) => row.status !== "paid")
            .map((row) => ({ employee_id: row.employee_id, amount: Number(amounts[row.employee_id] || 0) })),
        }),
      });
      setSheet(result);
      setNotice("This month's salaries are saved.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save salaries.");
    } finally {
      setWorking(false);
    }
  }

  async function pay(employeeId?: number) {
    setWorking(true);
    setError("");
    setNotice("");
    try {
      const result = await api<Sheet>("/wholesale/salaries/pay", {
        method: "POST",
        body: JSON.stringify({ month, year, employee_id: employeeId ?? null }),
      });
      setSheet(result);
      setNotice(employeeId ? "Salary paid." : "This month's employee payments are paid.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not pay salaries.");
    } finally {
      setWorking(false);
    }
  }

  return (
    <AppShell title="Employee payments" eyebrow="Wholesale monthly salary">
      {error && <div className="mb-5"><ErrorMessage message={error} /></div>}
      {notice && <div className="mb-5"><SuccessMessage message={notice} /></div>}
      <Panel className="mb-5 p-5">
        <p className="text-sm text-[#6f746e]">Calculate each salary by hand, enter the amount for the month, then pay the team.</p>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label className="text-xs font-bold uppercase">
            Month
            <select value={month} onChange={(event) => setMonth(Number(event.target.value))} className={`${inputClass} mt-2 w-40`}>
              {Array.from({ length: 12 }, (_, index) => <option key={index + 1} value={index + 1}>{new Date(2026, index).toLocaleString("en", { month: "long" })}</option>)}
            </select>
          </label>
          <label className="text-xs font-bold uppercase">
            Year
            <input value={year} onChange={(event) => setYear(Number(event.target.value))} type="number" className={`${inputClass} mt-2 w-28`} />
          </label>
        </div>
      </Panel>

      {!sheet ? <PageState message="Loading salaries..." /> : (
        <form onSubmit={save}>
          <Panel>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-[#eeece5] text-[10px] uppercase text-[#6f746e]">
                  <tr>
                    <th className="px-4 py-3">Employee</th>
                    <th>Team salary</th>
                    <th>This month</th>
                    <th>Status</th>
                    <th className="pr-4">Pay</th>
                  </tr>
                </thead>
                <tbody>
                  {sheet.rows.map((row) => (
                    <tr key={row.employee_id} className="border-t border-[#e2ded4]">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {mediaUrl(row.photo_url) ? (
                            <img src={mediaUrl(row.photo_url) ?? ""} alt="" className="size-10 object-cover" />
                          ) : (
                            <span className="grid size-10 place-items-center bg-[#242723] text-xs text-white">{row.name.split(" ").map((part) => part[0]).slice(0, 2).join("")}</span>
                          )}
                          <div>
                            <p className="font-semibold">{row.name}</p>
                            <p className="text-xs text-[#6f746e]">{row.position || "Team"}</p>
                          </div>
                        </div>
                      </td>
                      <td>{money(row.monthly_salary)}</td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          disabled={!owner || row.status === "paid"}
                          value={amounts[row.employee_id] ?? ""}
                          onChange={(event) => setAmounts((current) => ({ ...current, [row.employee_id]: event.target.value }))}
                          className={`${inputClass} w-36`}
                        />
                      </td>
                      <td>{row.status === "paid" ? `Paid ${row.paid_on ?? ""}` : row.saved ? "Saved" : "Not saved"}</td>
                      <td className="pr-4">
                        {owner && row.status !== "paid" && row.saved && Number(row.amount) > 0 ? (
                          <button type="button" disabled={working} onClick={() => pay(row.employee_id)} className="text-xs font-bold uppercase text-[#167c73]">Pay</button>
                        ) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#d7d3c8] px-5 py-4">
              <p className="text-sm">Unpaid {money(sheet.unpaid_total)} · Paid {money(sheet.paid_total)}</p>
              {owner && (
                <div className="flex gap-2">
                  <button disabled={working} className={buttonClass}>{working ? "Saving..." : "Save salaries"}</button>
                  <button type="button" disabled={working} onClick={() => pay()} className="flex h-10 items-center bg-[#167c73] px-4 text-xs font-bold uppercase text-white">Pay this month</button>
                </div>
              )}
            </div>
          </Panel>
        </form>
      )}
    </AppShell>
  );
}
