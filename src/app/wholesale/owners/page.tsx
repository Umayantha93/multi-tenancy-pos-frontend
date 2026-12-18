"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { ErrorMessage, PageState, Panel, buttonClass, inputClass } from "@/components/ui";
import { api, money } from "@/lib/api";

type Partner = {
  id?: number;
  name: string;
  phone?: string | null;
  profit_percent: string | number;
  email?: string | null;
  is_primary?: boolean;
};

type Share = { id: number; name: string; profit_percent: string | number; share: number };

type Profit = {
  from: string;
  to: string;
  gross_profit: number;
  expenses: number;
  payroll: number;
  net_profit: number;
  still_on_credit: number;
  partners: Share[];
};

function monthStart(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
}

function today(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export default function WholesaleOwnersPage() {
  const [rows, setRows] = useState<Array<Partner & { password: string }>>([]);
  const [profit, setProfit] = useState<Profit | null>(null);
  const [from, setFrom] = useState(monthStart);
  const [to, setTo] = useState(today);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const total = useMemo(
    () => rows.reduce((sum, row) => sum + (Number(row.profit_percent) || 0), 0),
    [rows],
  );

  function loadProfit(start: string, end: string) {
    api<Profit>(`/wholesale/profit?from=${start}&to=${end}`)
      .then(setProfit)
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Could not load the profit split."));
  }

  useEffect(() => {
    api<{ data: Partner[] }>("/wholesale/partners")
      .then((result) => {
        setRows(result.data.map((row) => ({ ...row, phone: row.phone ?? "", email: row.email ?? "", password: "" })));
      })
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Could not load owners."))
      .finally(() => setLoading(false));
    loadProfit(monthStart(), today());
  }, []);

  function update(index: number, patch: Partial<Partner & { password: string }>) {
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await api<{ data: Partner[] }>("/wholesale/partners", {
        method: "PUT",
        body: JSON.stringify({
          partners: rows.map((row) => ({
            id: row.id,
            name: row.name,
            phone: row.phone || null,
            profit_percent: Number(row.profit_percent),
            email: row.email || null,
            password: row.password || null,
          })),
        }),
      });
      setRows(result.data.map((row) => ({ ...row, phone: row.phone ?? "", email: row.email ?? "", password: "" })));
      setNotice("Owner split saved.");
      loadProfit(from, to);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save owners.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell title="Owners" eyebrow="Profit split">
      {error && <div className="mb-5"><ErrorMessage message={error} /></div>}
      {notice && <p className="mb-5 text-sm font-semibold text-[#167c73]">{notice}</p>}
      {loading ? <PageState message="Loading owners..." /> : (
        <form onSubmit={save} className="space-y-4">
          <Panel className="p-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-semibold uppercase">Who owns the profit</h2>
                <p className="mt-1 text-sm text-[#6f746e]">Percentages have to add up to 100. Credit sales count on the day of the bill.</p>
              </div>
              <p className={`text-sm font-bold ${Math.abs(total - 100) < 0.001 ? "text-[#167c73]" : "text-[#b84837]"}`}>
                {total.toFixed(2)}% of 100%
              </p>
            </div>
            <div className="mt-5 space-y-3">
              {rows.map((row, index) => (
                <div key={row.id ?? `new-${index}`} className="grid gap-2 border border-[#e2ded4] p-3 md:grid-cols-[1.2fr_0.8fr_0.6fr_1.2fr_0.9fr_auto]">
                  <input required value={row.name} onChange={(event) => update(index, { name: event.target.value })} className={inputClass} placeholder="Name" aria-label="Owner name" />
                  <input value={row.phone ?? ""} onChange={(event) => update(index, { phone: event.target.value })} className={inputClass} placeholder="Phone" aria-label="Owner phone" />
                  <input required type="number" min="0" max="100" step="0.01" value={row.profit_percent} onChange={(event) => update(index, { profit_percent: event.target.value })} className={inputClass} aria-label="Profit percentage" />
                  <input type="email" value={row.email ?? ""} onChange={(event) => update(index, { email: event.target.value })} className={inputClass} placeholder="Login email" aria-label="Owner email" />
                  <input type="password" value={row.password} onChange={(event) => update(index, { password: event.target.value })} className={inputClass} placeholder={row.id ? "New password" : "Password"} aria-label="Owner password" />
                  {row.is_primary ? (
                    <span className="self-center text-[10px] font-bold uppercase text-[#6f746e]">First owner</span>
                  ) : (
                    <button type="button" className="grid size-8 place-items-center text-[#b84837]" aria-label="Remove owner" onClick={() => setRows((current) => current.filter((_, i) => i !== index))}>
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                className="inline-flex h-8 items-center gap-1 border border-[#d7d3c8] px-3 text-[11px] font-bold uppercase"
                onClick={() => setRows((current) => [...current, { name: "", phone: "", profit_percent: "0", email: "", password: "" }])}
              >
                <Plus size={14} /> Add owner
              </button>
              <button disabled={saving} className={buttonClass}>{saving ? "Saving..." : "Save split"}</button>
            </div>
          </Panel>
        </form>
      )}

      <Panel className="mt-5 p-5">
        <h2 className="font-display text-2xl font-semibold uppercase">This period</h2>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label className="text-xs font-bold uppercase">From
            <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className={`${inputClass} mt-2`} />
          </label>
          <label className="text-xs font-bold uppercase">To
            <input type="date" value={to} onChange={(event) => setTo(event.target.value)} className={`${inputClass} mt-2`} />
          </label>
          <button type="button" className={buttonClass} onClick={() => loadProfit(from, to)}>Show split</button>
        </div>
        {profit && (
          <>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {[
                ["Bill profit", profit.gross_profit],
                ["Expenses", profit.expenses],
                ["Payroll", profit.payroll],
                ["To split", profit.net_profit],
                ["Still on credit", profit.still_on_credit],
              ].map(([label, value]) => (
                <div key={String(label)} className="border border-[#e2ded4] p-3">
                  <p className="text-[10px] font-bold uppercase text-[#6f746e]">{label}</p>
                  <p className="mt-1 font-display text-2xl font-semibold tabular-nums">{money(Number(value))}</p>
                </div>
              ))}
            </div>
            <table className="mt-5 w-full text-left text-sm">
              <thead className="text-[10px] uppercase text-[#6f746e]">
                <tr><th className="py-2">Owner</th><th>Percent</th><th className="text-right">Share</th></tr>
              </thead>
              <tbody>
                {profit.partners.map((partner) => (
                  <tr key={partner.id} className="border-t border-[#e2ded4]">
                    <td className="py-2 font-semibold">{partner.name}</td>
                    <td>{Number(partner.profit_percent).toFixed(2)}%</td>
                    <td className="text-right tabular-nums">{money(partner.share)}</td>
                  </tr>
                ))}
                {profit.partners.length === 0 && <tr><td colSpan={3} className="py-4 text-[#6f746e]">Add owners before the profit can be split.</td></tr>}
              </tbody>
            </table>
            <p className="mt-3 text-xs text-[#6f746e]">Still on credit is the unpaid balance of bills in this period. The split uses the full bill profit, including those unpaid sales.</p>
          </>
        )}
      </Panel>
    </AppShell>
  );
}
