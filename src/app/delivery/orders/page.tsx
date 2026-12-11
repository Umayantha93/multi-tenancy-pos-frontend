"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Search, X } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { ErrorMessage, ListPager, PageState, Panel, inputClass } from "@/components/ui";
import { api, money } from "@/lib/api";
import { DeliveryOrder, STATUS_LABEL, statusClass } from "@/lib/delivery";

const STATUSES = ["draft", "accepted", "ongoing", "completed", "settled", "cancelled"] as const;

type TodayTrip = { id: number; number: string; pickup_name: string; drop_name: string };

type OrdersPage = {
  data: DeliveryOrder[];
  current_page: number;
  last_page: number;
  total: number;
  counts: Record<string, number>;
  start_ongoing?: TodayTrip[];
};

export default function DeliveryOrdersPage() {
  const [orders, setOrders] = useState<DeliveryOrder[] | null>(null);
  const [startOngoing, setStartOngoing] = useState<TodayTrip[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [total, setTotal] = useState(0);
  const [lastPage, setLastPage] = useState(1);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [on, setOn] = useState("");
  const filterKey = `${query}\0${status}\0${on}`;
  const [seenFilter, setSeenFilter] = useState(filterKey);
  if (seenFilter !== filterKey) {
    setSeenFilter(filterKey);
    if (page !== 1) setPage(1);
  }
  const activePage = seenFilter === filterKey ? page : 1;
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState<number | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const params = new URLSearchParams({ page: String(activePage), per_page: "15" });
    if (query) params.set("search", query);
    if (status) params.set("status", status);
    if (on) params.set("on", on);
    setLoading(true);
    api<OrdersPage>(`/delivery/orders?${params.toString()}`)
      .then((result) => {
        setOrders(result.data);
        setCounts(result.counts ?? {});
        setTotal(result.total);
        setLastPage(result.last_page);
        setStartOngoing(result.start_ongoing ?? []);
        setError("");
      })
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Unable to load orders."))
      .finally(() => setLoading(false));
  }, [activePage, query, status, on, reload]);

  async function startTrip(id: number) {
    setStarting(id);
    setError("");
    try {
      await api(`/delivery/orders/${id}/status`, {
        method: "POST",
        body: JSON.stringify({ status: "ongoing" }),
      });
      setReload((value) => value + 1);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to start this delivery.");
    } finally {
      setStarting(null);
    }
  }

  const allCount = Object.values(counts).reduce((sum, count) => sum + Number(count), 0);

  return (
    <AppShell title="Orders" eyebrow="Dispatch" action={<Link href="/delivery/orders/new" className="inline-flex h-8 items-center bg-[#f5c842] px-3 text-[11px] font-semibold">New order</Link>}>
      {startOngoing.length > 0 && (
        <div className="mb-4 border border-[#f5c842] bg-[#f5c842]/30 px-4 py-3">
          <p className="text-sm font-semibold">These deliveries are dated today. Start them as ongoing?</p>
          <ul className="mt-2 space-y-2">
            {startOngoing.map((trip) => (
              <li key={trip.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span><span className="font-semibold">{trip.number}</span> · {trip.pickup_name} → {trip.drop_name}</span>
                <button type="button" disabled={starting === trip.id} onClick={() => startTrip(trip.id)} className="inline-flex h-7 items-center bg-[#20221f] px-2 text-[11px] font-semibold text-white disabled:opacity-50">
                  {starting === trip.id ? "Starting..." : "Start ongoing"}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label className="relative block min-w-56 max-w-md flex-1">
          <span className="mb-1 block text-[10px] font-bold uppercase text-[#6f746e]">Search</span>
          <span className="relative block">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6f746e]" size={14} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className={`${inputClass} pl-8 ${search ? "pr-8" : ""}`}
              placeholder="Order, customer, route, or plate"
            />
            {search && (
              <button type="button" onClick={() => setSearch("")} aria-label="Clear search" className="absolute right-1.5 top-1/2 grid h-5 w-5 -translate-y-1/2 place-items-center text-[#6f746e]">
                <X size={14} />
              </button>
            )}
          </span>
        </label>
        <label className="block">
          <span className="mb-1 block text-[10px] font-bold uppercase text-[#6f746e]">Date</span>
          <input type="date" value={on} onChange={(event) => setOn(event.target.value)} className={`${inputClass} w-auto min-w-40`} />
        </label>
        {on && (
          <button type="button" onClick={() => setOn("")} className="inline-flex h-8 items-center gap-1 border border-[#c9c5b9] bg-white px-3 text-[11px] font-semibold text-[#6f746e]">
            <X size={14} /> Clear date
          </button>
        )}
      </div>

      <div className="mb-4">
        <p className="mb-1 text-[10px] font-bold uppercase text-[#6f746e]">Shortlist</p>
        <div className="flex flex-wrap gap-1.5">
          <ShortlistChip active={status === ""} label="All" count={allCount} onClick={() => setStatus("")} />
          {STATUSES.map((value) => (
            <ShortlistChip
              key={value}
              active={status === value}
              label={STATUS_LABEL[value]}
              count={Number(counts[value] ?? 0)}
              onClick={() => setStatus(value)}
            />
          ))}
        </div>
      </div>

      {error && <ErrorMessage message={error} />}
      {!orders && loading ? <PageState message="Loading orders..." /> : orders && (
        <Panel>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-sm">
              <thead className="bg-[#eeece5] text-[10px] uppercase text-[#6f746e]">
                <tr>
                  <th className="px-3 py-2 text-left">Order</th>
                  <th className="px-3 py-2 text-left">Route</th>
                  <th className="px-3 py-2 text-left">When</th>
                  <th className="px-3 py-2 text-left">Lorries</th>
                  <th className="px-3 py-2 text-right">Km</th>
                  <th className="px-3 py-2 text-right">Customer</th>
                  <th className="px-3 py-2 text-right">Margin</th>
                  <th className="px-3 py-2 text-left">Status</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {orders.length === 0 && (
                  <tr>
                    <td colSpan={9} className="px-3 py-8 text-[#6f746e]">
                      {query || status || on ? "No orders match this shortlist." : "No orders yet. The first one starts with a pickup, a drop, and a distance."}
                    </td>
                  </tr>
                )}
                {orders.map((order) => (
                  <tr key={order.id} className="border-t border-[#e2ded4]">
                    <td className="px-3 py-2">
                      <span className="font-semibold">{order.number}</span>
                      <span className="block text-[10px] uppercase text-[#6f746e]">{order.band_key || "—"}</span>
                    </td>
                    <td className="px-3 py-2">
                      <span className="font-semibold">{order.pickup_name} → {order.drop_name}</span>
                      {order.customer?.name && <span className="block text-xs text-[#6f746e]">{order.customer.name}</span>}
                    </td>
                    <td className="px-3 py-2">{order.scheduled_on || "—"}</td>
                    <td className="px-3 py-2">{order.assignments.length ? order.assignments.map((row) => row.lorry?.plate).filter(Boolean).join(", ") : "Not assigned"}</td>
                    <td className="px-3 py-2 text-right">{order.distance_km}</td>
                    <td className="px-3 py-2 text-right">{money(order.customer_total)}</td>
                    <td className="px-3 py-2 text-right">{order.trip_cost > 0 ? money(order.margin) : "—"}</td>
                    <td className="px-3 py-2"><span className={`px-1.5 py-0.5 text-[10px] font-bold uppercase ${statusClass(order.status)}`}>{STATUS_LABEL[order.status] ?? order.status}</span></td>
                    <td className="px-3 py-2 text-right">
                      <Link href={`/delivery/orders/${order.id}`} aria-label={`Open ${order.number}`} className="inline-flex h-7 w-7 items-center justify-center border border-[#d7d3c8] bg-white text-[#20221f] hover:border-[#167c73] hover:text-[#167c73]">
                        <ArrowRight size={14} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-[#e2ded4]">
            <p className="px-3 text-[11px] text-[#6f746e]">{total} {total === 1 ? "order" : "orders"}</p>
            <ListPager page={activePage} lastPage={lastPage} disabled={loading} onPage={setPage} />
          </div>
        </Panel>
      )}
    </AppShell>
  );
}

function ShortlistChip({ active, label, count, onClick }: { active: boolean; label: string; count: number; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-7 items-center gap-1.5 border px-2 text-[10px] font-bold uppercase ${active ? "border-[#20221f] bg-[#20221f] text-white" : "border-[#d7d3c8] bg-white text-[#6f746e]"}`}
    >
      {label}
      <span className={active ? "text-[#f5c842]" : "text-[#20221f]"}>{count}</span>
    </button>
  );
}
