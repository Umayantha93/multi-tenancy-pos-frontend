"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { ErrorMessage, PageState, Panel } from "@/components/ui";
import { api, money } from "@/lib/api";
import { BODY_LABEL, DeliveryOrder, Lorry, STATUS_LABEL, statusClass, trunkLabel } from "@/lib/delivery";

type Today = {
  ongoing: number;
  accepted: number;
  free_lorries: number;
  open_margin: number;
  orders: DeliveryOrder[];
  lorries: Lorry[];
};

export default function DeliveryTodayPage() {
  const [data, setData] = useState<Today | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Today>("/delivery/today").then(setData).catch((caught) => setError(caught instanceof Error ? caught.message : "Unable to load today."));
  }, []);

  return (
    <AppShell title="Today" eyebrow="Dispatch" action={<Link href="/delivery/orders/new" className="inline-flex h-8 items-center bg-[#f5c842] px-3 text-[11px] font-semibold">New order</Link>}>
      {error && <ErrorMessage message={error} />}
      {!data && !error ? <PageState message="Loading the yard..." /> : data && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Ongoing" value={String(data.ongoing)} hint="Trips that have started" />
            <Stat label="Accepted" value={String(data.accepted)} hint="A lorry is assigned" />
            <Stat label="Free lorries" value={String(data.free_lorries)} hint="Not held today" />
            <Stat label="Open margin" value={money(data.open_margin)} hint="Accepted and ongoing trips" />
          </div>
          <Panel>
            <table className="w-full border-collapse text-sm">
              <thead className="bg-[#eeece5] text-[10px] uppercase text-[#6f746e]">
                <tr>
                  <th className="px-3 py-2 text-left">Order</th>
                  <th className="px-3 py-2 text-left">Route</th>
                  <th className="px-3 py-2 text-right">Km</th>
                  <th className="px-3 py-2 text-right">Customer</th>
                  <th className="px-3 py-2 text-right">Margin</th>
                  <th className="px-3 py-2 text-left">Status</th>
                </tr>
              </thead>
              <tbody>
                {data.orders.length === 0 && <tr><td colSpan={6} className="px-3 py-6 text-[#6f746e]">Nothing is booked today.</td></tr>}
                {data.orders.map((order) => (
                  <tr key={order.id} className="border-t border-[#e2ded4]">
                    <td className="px-3 py-2 font-semibold"><Link href={`/delivery/orders/${order.id}`}>{order.number}</Link></td>
                    <td className="px-3 py-2">{order.pickup_name} → {order.drop_name}</td>
                    <td className="px-3 py-2 text-right">{order.distance_km}</td>
                    <td className="px-3 py-2 text-right">{money(order.customer_total)}</td>
                    <td className="px-3 py-2 text-right">{order.status === "pending" || order.status === "draft" ? "—" : money(order.margin)}</td>
                    <td className="px-3 py-2"><span className={`px-1.5 py-0.5 text-[10px] font-bold uppercase ${statusClass(order.status)}`}>{STATUS_LABEL[order.status] ?? order.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
          <div className="grid gap-3 md:grid-cols-3">
            {data.lorries.map((lorry) => (
              <Panel key={lorry.id} className="p-3">
                <div className="flex items-center justify-between">
                  <p className="font-display text-lg font-semibold uppercase">{lorry.plate}</p>
                  <span className={`px-1.5 py-0.5 text-[10px] font-bold uppercase ${lorry.busy_order ? "bg-[#c2581c] text-white" : lorry.status === "maintenance" ? "bg-[#6f746e] text-white" : "bg-[#167c73] text-white"}`}>
                    {lorry.busy_order ? "Out" : lorry.status === "maintenance" ? "Maintenance" : "Free"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#6f746e]">{BODY_LABEL[lorry.body] ?? lorry.body}{lorry.trunk_ft ? ` · ${trunkLabel(lorry.trunk_ft)}` : ""} · {lorry.capacity_ton} ton{lorry.busy_order ? ` · ${lorry.busy_order.number}` : ""}</p>
              </Panel>
            ))}
          </div>
        </div>
      )}
    </AppShell>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <Panel className="p-3">
      <p className="text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">{label}</p>
      <p className="font-display text-2xl font-semibold uppercase">{value}</p>
      <p className="text-xs text-[#6f746e]">{hint}</p>
    </Panel>
  );
}
