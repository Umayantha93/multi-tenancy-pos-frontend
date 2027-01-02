"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { ErrorMessage, PageState, Panel, inputClass } from "@/components/ui";
import { api, money } from "@/lib/api";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

type CompanyRow = {
  id: number;
  name: string;
  phone?: string | null;
  trips: number;
  vehicles: number;
  total: number;
  due: number;
  bills: number;
};

export default function DeliveryBillingPage() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [rows, setRows] = useState<CompanyRow[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setRows(null);
    api<{ data: CompanyRow[] }>(`/delivery/billing?year=${year}&month=${month}`)
      .then((result) => {
        setRows(result.data);
        setError("");
      })
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Unable to load company payments."));
  }, [year, month]);

  return (
    <AppShell title="Payments" eyebrow={MONTHS[month - 1]}>
      <div className="mb-4 flex flex-wrap gap-2">
        <select value={month} onChange={(event) => setMonth(Number(event.target.value))} className={inputClass}>
          {MONTHS.map((name, index) => <option key={name} value={index + 1}>{name}</option>)}
        </select>
        <input type="number" value={year} onChange={(event) => setYear(Number(event.target.value))} className={`${inputClass} w-28`} />
      </div>
      <p className="mb-4 text-sm text-[#6f746e]">Each company has a payment section. Open a company to see each lorry bill.</p>
      {error && <div className="mb-4"><ErrorMessage message={error} /></div>}
      {!rows && !error ? <PageState message="Loading company payments..." /> : (
        <Panel>
          <table className="w-full border-collapse text-sm">
            <thead className="bg-[#eeece5] text-[10px] uppercase text-[#6f746e]">
              <tr>
                <th className="px-3 py-2 text-left">Company</th>
                <th className="px-3 py-2 text-right">Lorries</th>
                <th className="px-3 py-2 text-right">Trips</th>
                <th className="px-3 py-2 text-right">Month total</th>
                <th className="px-3 py-2 text-right">Due</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {rows?.length === 0 && (
                <tr><td colSpan={6} className="px-3 py-8 text-[#6f746e]">No completed trips for this month yet.</td></tr>
              )}
              {rows?.map((row) => (
                <tr key={row.id} className="border-t border-[#e2ded4]">
                  <td className="px-3 py-2">
                    <span className="font-semibold">{row.name}</span>
                    {row.phone && <span className="block text-xs text-[#6f746e]">{row.phone}</span>}
                  </td>
                  <td className="px-3 py-2 text-right">{row.vehicles}</td>
                  <td className="px-3 py-2 text-right">{row.trips}</td>
                  <td className="px-3 py-2 text-right">{money(row.total)}</td>
                  <td className="px-3 py-2 text-right">{money(row.due)}</td>
                  <td className="px-3 py-2 text-right">
                    <Link href={`/delivery/billing/${row.id}?year=${year}&month=${month}`} aria-label={`Open ${row.name}`} className="inline-flex h-7 w-7 items-center justify-center border border-[#d7d3c8] bg-white text-[#20221f] hover:border-[#167c73] hover:text-[#167c73]">
                      <ArrowRight size={14} />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}
    </AppShell>
  );
}
