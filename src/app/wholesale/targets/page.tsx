"use client";

import { FormEvent, useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { ErrorMessage, PageState, Panel, SuccessMessage, buttonClass, inputClass } from "@/components/ui";
import { api, currentUser, money } from "@/lib/api";

type SalesRow = {
  sales_ref_id: number | null;
  sales_ref: string;
  area: string;
  target: number;
  total_sale: number;
  srn_collected: number;
  pending_srn: number;
  credit_note: number;
  actual_sales: number;
  achievement: number;
  sales_short: number;
};

type PdcRow = {
  sales_ref_id: number | null;
  sales_ref: string;
  area: string;
  target: number;
  pdc_collection: number;
  direct_deposit: number;
  actual_collection: number;
  achievement: number;
  collection_short: number;
};

type Report = {
  from: string;
  to: string;
  sales: SalesRow[];
  pdc: PdcRow[];
};

type SalesRef = { id: number; name: string };

function monthBounds(year: number, month: number) {
  const start = `${year}-${String(month).padStart(2, "0")}-01`;
  const last = new Date(year, month, 0).getDate();
  const end = `${year}-${String(month).padStart(2, "0")}-${String(last).padStart(2, "0")}`;
  return { start, end };
}

export default function WholesaleTargetsPage() {
  const now = new Date();
  const [owner, setOwner] = useState(false);
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [report, setReport] = useState<Report | null>(null);
  const [refs, setRefs] = useState<SalesRef[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);

  function load(nextYear = year, nextMonth = month) {
    const range = monthBounds(nextYear, nextMonth);
    setLoading(true);
    setError("");
    api<Report>(`/wholesale/targets?from=${range.start}&to=${range.end}`)
      .then(setReport)
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Could not load targets."))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    setOwner(currentUser()?.role === "business_owner");
    load();
    api<SalesRef[]>("/wholesale/sales-refs").then(setRefs).catch(() => setRefs([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function showMonth(nextYear = year, nextMonth = month) {
    setYear(nextYear);
    setMonth(nextMonth);
    load(nextYear, nextMonth);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const targetMonth = Number(form.get("month") || month);
    const targetYear = Number(form.get("year") || year);
    const range = monthBounds(targetYear, targetMonth);
    setError("");
    setNotice("");
    try {
      await api("/wholesale/targets", {
        method: "POST",
        body: JSON.stringify({
          sales_ref_id: Number(form.get("sales_ref_id")),
          kind: form.get("kind"),
          starts_on: range.start,
          ends_on: range.end,
          amount: form.get("amount"),
        }),
      });
      setNotice("Target saved for that month.");
      formElement.reset();
      showMonth(targetYear, targetMonth);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save the target.");
    }
  }

  const salesTotal = report?.sales.reduce((sum, row) => ({
    target: sum.target + row.target,
    total_sale: sum.total_sale + row.total_sale,
    srn_collected: sum.srn_collected + row.srn_collected,
    pending_srn: sum.pending_srn + row.pending_srn,
    credit_note: sum.credit_note + row.credit_note,
    actual_sales: sum.actual_sales + row.actual_sales,
    sales_short: sum.sales_short + row.sales_short,
  }), { target: 0, total_sale: 0, srn_collected: 0, pending_srn: 0, credit_note: 0, actual_sales: 0, sales_short: 0 });

  const pdcTotal = report?.pdc.reduce((sum, row) => ({
    target: sum.target + row.target,
    pdc_collection: sum.pdc_collection + row.pdc_collection,
    direct_deposit: sum.direct_deposit + row.direct_deposit,
    actual_collection: sum.actual_collection + row.actual_collection,
    collection_short: sum.collection_short + row.collection_short,
  }), { target: 0, pdc_collection: 0, direct_deposit: 0, actual_collection: 0, collection_short: 0 });

  return (
    <AppShell title="Sales ref targets" eyebrow="Wholesale">
      {error && <div className="mb-5"><ErrorMessage message={error} /></div>}
      {notice && <div className="mb-5"><SuccessMessage message={notice} /></div>}
      <Panel className="mb-5 p-5">
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-xs font-bold uppercase">
            Month
            <select value={month} onChange={(event) => showMonth(year, Number(event.target.value))} className={`${inputClass} mt-2 w-40`}>
              {Array.from({ length: 12 }, (_, index) => <option key={index + 1} value={index + 1}>{new Date(2026, index).toLocaleString("en", { month: "long" })}</option>)}
            </select>
          </label>
          <label className="text-xs font-bold uppercase">
            Year
            <input value={year} onChange={(event) => showMonth(Number(event.target.value) || year, month)} type="number" className={`${inputClass} mt-2 w-28`} />
          </label>
        </div>
      </Panel>

      {owner && (
        <Panel className="mb-5 p-5">
          <h2 className="font-display text-2xl font-semibold uppercase">Set a target</h2>
          <p className="mt-1 text-xs text-[#6f746e]">Each sales ref gets one sale target and one PDC target per month.</p>
          <form key={`${year}-${month}`} onSubmit={save} className="mt-4 grid gap-3 sm:grid-cols-3">
            <label className="text-xs font-bold uppercase">Sales ref
              <select name="sales_ref_id" required className={`${inputClass} mt-2`}>
                <option value="">Choose</option>
                {refs.map((ref) => <option key={ref.id} value={ref.id}>{ref.name}</option>)}
              </select>
            </label>
            <label className="text-xs font-bold uppercase">Type
              <select name="kind" className={`${inputClass} mt-2`} defaultValue="sale">
                <option value="sale">Sale target</option>
                <option value="pdc">PDC collection</option>
              </select>
            </label>
            <label className="text-xs font-bold uppercase">Target (Rs.)<input name="amount" type="number" min="0" step="0.01" required className={`${inputClass} mt-2`} /></label>
            <label className="text-xs font-bold uppercase">Month
              <select name="month" defaultValue={month} className={`${inputClass} mt-2`}>
                {Array.from({ length: 12 }, (_, index) => <option key={index + 1} value={index + 1}>{new Date(2026, index).toLocaleString("en", { month: "long" })}</option>)}
              </select>
            </label>
            <label className="text-xs font-bold uppercase">Year<input name="year" type="number" required defaultValue={year} className={`${inputClass} mt-2`} /></label>
            <div className="sm:col-span-3"><button className={buttonClass}>Save target</button></div>
          </form>
        </Panel>
      )}

      {loading || !report ? <PageState message="Loading targets..." /> : (
        <div className="space-y-5">
          <Panel>
            <div className="border-b border-[#d7d3c8] px-5 py-4">
              <h2 className="font-display text-2xl font-semibold uppercase">Sale targets</h2>
              <p className="text-xs text-[#6f746e]">{report.from} to {report.to}</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] text-left text-sm">
                <thead className="bg-[#eeece5] text-[10px] uppercase text-[#6f746e]">
                  <tr>
                    <th className="px-4 py-3">S/Rep</th>
                    <th>Area</th>
                    <th>Target</th>
                    <th>Total sale</th>
                    <th>SRN collected</th>
                    <th>Pending SRN</th>
                    <th>Credit note</th>
                    <th>Actual sales</th>
                    <th>% Achievement</th>
                    <th className="pr-4">Sales short</th>
                  </tr>
                </thead>
                <tbody>
                  {report.sales.map((row) => (
                    <tr key={row.sales_ref_id ?? row.sales_ref} className="border-t border-[#e2ded4]">
                      <td className="px-4 py-2 font-semibold">{row.sales_ref}</td>
                      <td>{row.area}</td>
                      <td>{money(row.target)}</td>
                      <td>{money(row.total_sale)}</td>
                      <td>{money(row.srn_collected)}</td>
                      <td>{money(row.pending_srn)}</td>
                      <td>{money(row.credit_note)}</td>
                      <td>{money(row.actual_sales)}</td>
                      <td>{row.achievement}%</td>
                      <td className="pr-4">{money(row.sales_short)}</td>
                    </tr>
                  ))}
                  {salesTotal && (
                    <tr className="border-t border-[#20221f] bg-[#f5c842]/20 font-semibold">
                      <td className="px-4 py-2" colSpan={2}>Total</td>
                      <td>{money(salesTotal.target)}</td>
                      <td>{money(salesTotal.total_sale)}</td>
                      <td>{money(salesTotal.srn_collected)}</td>
                      <td>{money(salesTotal.pending_srn)}</td>
                      <td>{money(salesTotal.credit_note)}</td>
                      <td>{money(salesTotal.actual_sales)}</td>
                      <td>{salesTotal.target > 0 ? `${((salesTotal.actual_sales / salesTotal.target) * 100).toFixed(1)}%` : "0%"}</td>
                      <td className="pr-4">{money(salesTotal.sales_short)}</td>
                    </tr>
                  )}
                </tbody>
              </table>
              {report.sales.length === 0 && <p className="p-6 text-sm text-[#6f746e]">No sale targets or sales in this range.</p>}
            </div>
          </Panel>

          <Panel>
            <div className="border-b border-[#d7d3c8] px-5 py-4">
              <h2 className="font-display text-2xl font-semibold uppercase">PDC collections</h2>
              <p className="text-xs text-[#6f746e]">{report.from} to {report.to}</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead className="bg-[#eeece5] text-[10px] uppercase text-[#6f746e]">
                  <tr>
                    <th className="px-4 py-3">S/Rep</th>
                    <th>Area</th>
                    <th>Target</th>
                    <th>PDC collection</th>
                    <th>Direct deposit</th>
                    <th>Actual collection</th>
                    <th>% Achievement</th>
                    <th className="pr-4">Collection short</th>
                  </tr>
                </thead>
                <tbody>
                  {report.pdc.map((row) => (
                    <tr key={row.sales_ref_id ?? row.sales_ref} className="border-t border-[#e2ded4]">
                      <td className="px-4 py-2 font-semibold">{row.sales_ref}</td>
                      <td>{row.area}</td>
                      <td>{money(row.target)}</td>
                      <td>{money(row.pdc_collection)}</td>
                      <td>{money(row.direct_deposit)}</td>
                      <td>{money(row.actual_collection)}</td>
                      <td>{row.achievement}%</td>
                      <td className="pr-4">{money(row.collection_short)}</td>
                    </tr>
                  ))}
                  {pdcTotal && (
                    <tr className="border-t border-[#20221f] bg-[#f5c842]/20 font-semibold">
                      <td className="px-4 py-2" colSpan={2}>Total</td>
                      <td>{money(pdcTotal.target)}</td>
                      <td>{money(pdcTotal.pdc_collection)}</td>
                      <td>{money(pdcTotal.direct_deposit)}</td>
                      <td>{money(pdcTotal.actual_collection)}</td>
                      <td>{pdcTotal.target > 0 ? `${((pdcTotal.actual_collection / pdcTotal.target) * 100).toFixed(1)}%` : "0%"}</td>
                      <td className="pr-4">{money(pdcTotal.collection_short)}</td>
                    </tr>
                  )}
                </tbody>
              </table>
              {report.pdc.length === 0 && <p className="p-6 text-sm text-[#6f746e]">No PDC targets or collections in this range.</p>}
            </div>
          </Panel>
        </div>
      )}
    </AppShell>
  );
}
