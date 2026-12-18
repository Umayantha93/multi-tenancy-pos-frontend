"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { ErrorMessage, PageState, Panel } from "@/components/ui";
import { api, money } from "@/lib/api";
import { formatStockQty } from "@/lib/stock-unit";

type Row = {
  id: number;
  name: string;
  sku?: string | null;
  stock_qty: number;
  stock_unit?: string | null;
  cost_price?: string | number | null;
  price?: string | number | null;
  suggested_qty: number;
  supplier?: string | null;
};

export default function WholesaleReorderPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<{ data: Row[]; total: number }>("/wholesale/reorder")
      .then((result) => {
        setRows(result.data);
        setTotal(result.total);
      })
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Could not load the reorder list."))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell title="Reorder" eyebrow="Under 50 on hand">
      {error && <div className="mb-5"><ErrorMessage message={error} /></div>}
      {loading ? <PageState message="Checking stock..." /> : (
        <Panel className="overflow-hidden">
          <div className="border-b border-[#d7d3c8] px-5 py-4">
            <h2 className="font-display text-2xl font-semibold uppercase">{total} item{total === 1 ? "" : "s"} under 50</h2>
            <p className="text-xs text-[#6f746e]">Suggested quantity brings the item back up to 50. Last supplier comes from the latest goods received note.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-[#eeece5] text-[10px] uppercase text-[#6f746e]">
                <tr>
                  <th className="px-5 py-3">Item</th>
                  <th>On hand</th>
                  <th>Order</th>
                  <th>Last supplier</th>
                  <th className="text-right">Cost</th>
                  <th className="pr-5 text-right">Sell</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-t border-[#e2ded4]">
                    <td className="px-5 py-3">
                      <Link href="/parts" className="font-semibold hover:text-[#167c73]">{row.name}</Link>
                      {row.sku && <p className="text-xs text-[#6f746e]">{row.sku}</p>}
                    </td>
                    <td className="tabular-nums text-[#b84837]">{formatStockQty(row.stock_qty, row.stock_unit)}</td>
                    <td className="font-semibold tabular-nums">{formatStockQty(row.suggested_qty, row.stock_unit)}</td>
                    <td>{row.supplier || "—"}</td>
                    <td className="text-right tabular-nums">{money(row.cost_price || 0)}</td>
                    <td className="pr-5 text-right tabular-nums">{money(row.price || 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length === 0 && <p className="p-8 text-center text-sm text-[#6f746e]">Nothing is under 50.</p>}
          </div>
        </Panel>
      )}
    </AppShell>
  );
}
