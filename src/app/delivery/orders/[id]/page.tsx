"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { DeliveryCompleteModal } from "@/components/delivery-complete-modal";
import { DeliveryOrderForm, draftFromOrder, payloadFromDraft, type OrderDraft } from "@/components/delivery-order-form";
import { ErrorMessage, PageState, Panel, buttonClass } from "@/components/ui";
import { api, money } from "@/lib/api";
import { DeliveryOrder, Lorry, RateBand, STATUS_LABEL, statusClass } from "@/lib/delivery";


const CAN_CANCEL = new Set(["pending", "draft", "accepted"]);

export default function DeliveryOrderPage() {
  const params = useParams<{ id: string }>();
  const [order, setOrder] = useState<DeliveryOrder | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [bands, setBands] = useState<RateBand[]>([]);
  const [lorries, setLorries] = useState<Lorry[]>([]);
  const [crew, setCrew] = useState<Array<{ id: number; name: string }>>([]);
  const [receiver, setReceiver] = useState("");
  const [completing, setCompleting] = useState(false);

  async function load() {
    const next = await api<DeliveryOrder>(`/delivery/orders/${params.id}`);
    setOrder(next);
    setReceiver(next.receiver_name ?? "");
  }

  useEffect(() => {
    load().catch((caught) => setError(caught instanceof Error ? caught.message : "Unable to open this order."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  async function move(status: string) {
    if (!order) return;
    setBusy(true);
    setError("");
    try {
      const next = await api<DeliveryOrder>(`/delivery/orders/${order.id}/status`, {
        method: "POST",
        body: JSON.stringify({
          status,
          receiver_name: status === "completed" ? receiver : undefined,
        }),
      });
      setOrder(next);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to change the status.");
    } finally {
      setBusy(false);
    }
  }

  async function openEditor() {
    if (!order) return;
    setError("");
    const day = order.scheduled_on || new Date().toISOString().slice(0, 10);
    const [rates, yard, people] = await Promise.all([
      api<{ data: RateBand[] }>("/delivery/rates"),
      api<{ data: Lorry[] }>(`/delivery/lorries?on=${day}&except=${order.id}`),
      api<{ data: Array<{ id: number; name: string }> }>("/employees/options"),
    ]);
    setBands(rates.data);
    setLorries(yard.data);
    setCrew(people.data);
    setEditing(true);
  }

  async function save(draft: OrderDraft) {
    if (!order) return;
    setBusy(true);
    setError("");
    try {
      const next = await api<DeliveryOrder>(`/delivery/orders/${order.id}`, {
        method: "PUT",
        body: JSON.stringify(payloadFromDraft(draft, order.status)),
      });
      setOrder(next);
      setEditing(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save the order.");
    } finally {
      setBusy(false);
    }
  }

  async function completeTrip(payload: Record<string, unknown>) {
    if (!order) return;
    setBusy(true);
    setError("");
    try {
      const next = await api<DeliveryOrder>(`/delivery/orders/${order.id}/complete`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setOrder(next);
      setCompleting(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to complete the trip.");
    } finally {
      setBusy(false);
    }
  }

  const marginRatio = order && order.customer_total > 0 ? order.margin / order.customer_total : 0;

  return (
    <AppShell
      title={order?.number ?? "Order"}
      eyebrow={order ? `${order.pickup_name} → ${order.drop_name}` : "Dispatch"}
      action={order && (
        <div className="flex gap-2">
          <button type="button" onClick={() => window.print()} className={buttonClass}>Waybill</button>
          {!editing && order.status !== "settled" && order.status !== "cancelled" && (
            <button type="button" onClick={() => openEditor().catch((caught) => setError(caught instanceof Error ? caught.message : "Unable to edit."))} className={buttonClass}>
              {order.status === "pending" || order.status === "draft" ? "Assign lorry and driver" : order.status === "completed" ? "Add trip details" : "Edit trip"}
            </button>
          )}
        </div>
      )}
    >
      {error && <div className="no-print"><ErrorMessage message={error} /></div>}
      {!order && !error ? <PageState message="Loading the order..." /> : order && editing ? (
        <DeliveryOrderForm
          key={`${order.id}-${order.status}`}
          bands={bands}
          lorries={lorries}
          crew={crew}
          initial={draftFromOrder(order)}
          orderId={order.id}
          saving={busy}
          error=""
          showConfirm={false}
          phase={order.status === "completed" ? "complete" : "assign"}
          onSave={(draft) => save(draft)}
        />
      ) : order && (
        <div className="space-y-4">
          <div className="no-print flex flex-wrap items-center gap-2">
            <span className={`px-2 py-1 text-[10px] font-bold uppercase ${statusClass(order.status)}`}>{STATUS_LABEL[order.status] ?? order.status}</span>
            {order.status === "ongoing" && (
              <button disabled={busy} type="button" onClick={() => { setError(""); setCompleting(true); }} className="inline-flex h-8 items-center bg-[#f5c842] px-3 text-[11px] font-semibold disabled:opacity-50">Completed</button>
            )}
            {order.status === "cancelled" && (
              <button
                disabled={busy}
                type="button"
                onClick={() => move(order.assignments.some((row) => row.crew.some((member) => member.role === "driver")) ? "accepted" : "pending")}
                className="inline-flex h-8 items-center bg-[#f5c842] px-3 text-[11px] font-semibold disabled:opacity-50"
              >
                {order.assignments.some((row) => row.crew.some((member) => member.role === "driver")) ? "Reopen" : "Reopen as pending"}
              </button>
            )}
            {CAN_CANCEL.has(order.status) && (
              <button disabled={busy} type="button" onClick={() => move("cancelled")} className="text-xs font-bold text-[#b84837]">Cancel</button>
            )}
            <Link href="/delivery/orders" className="ml-auto text-xs font-bold text-[#167c73]">All orders</Link>
          </div>

          {(order.status === "pending" || order.status === "draft") && (
            <p className="text-sm text-[#6f746e]">Assign a lorry and driver. The order stays pending until a driver is saved.</p>
          )}
          {order.status === "accepted" && (
            <p className="text-sm text-[#6f746e]">This trip starts automatically around 8:00 on the delivery date.</p>
          )}
          {order.status === "completed" && order.bill?.status === "owe_in" && (
            <p className="text-sm text-[#6f746e]">This payment is on owe in{order.bill.owe_in_due_date ? ` until ${order.bill.owe_in_due_date}` : ""}. Collect it from Payments, including cheques. The order settles when the balance is clear.</p>
          )}
          {order.status === "completed" && order.bill?.status !== "owe_in" && (
            <p className="text-sm text-[#6f746e]">The balance is collected on the payment. The order settles when that payment is clear.</p>
          )}

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
            <div className="space-y-4">
              <Panel className="p-4">
                <p className="text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">Waybill</p>
                <h2 className="font-display text-3xl font-semibold uppercase">{order.number}</h2>
                <p className="mt-1 text-sm">{order.scheduled_on || "No date"}{order.window_label ? ` · ${order.window_label}` : ""}</p>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-[10px] font-bold uppercase text-[#6f746e]">Pickup</p>
                    <p className="font-semibold">{order.pickup_name}</p>
                    <p className="text-sm text-[#6f746e]">{order.pickup_address}</p>
                    <p className="text-sm">{order.pickup_contact}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase text-[#6f746e]">Drop</p>
                    <p className="font-semibold">{order.drop_name}</p>
                    <p className="text-sm text-[#6f746e]">{order.drop_address}</p>
                    <p className="text-sm">{order.drop_contact}</p>
                  </div>
                </div>
                {order.stops.length > 0 && <p className="mt-3 text-sm">Stop: {order.stops.map((stop) => stop.name).join(", ")}</p>}
                {order.cargo.length > 0 && (
                  <p className="mt-2 text-sm">Cargo: {order.cargo.map((line) => `${line.description} · ${line.pieces} pcs · ${line.weight_ton} t`).join("; ")}</p>
                )}
                <p className="mt-3 text-sm">{order.assignments.some((row) => (row.actual_km ?? 0) > 0) ? `${order.assignments.reduce((sum, row) => sum + (row.actual_km ?? 0), 0)} km travelled` : order.distance_km ? `${order.distance_km} km × Rs ${order.rate_per_km}` : "Kilometres are added after the delivery is complete."}</p>
                {order.customer && <p className="mt-2 text-sm">{order.customer.name} · {order.customer.phone}</p>}
                {order.receiver_name && <p className="mt-2 text-sm">Received by {order.receiver_name}</p>}
              </Panel>

              {order.assignments.map((row) => (
                <Panel key={row.id} className="p-4">
                  <div className="flex items-baseline justify-between">
                    <h3 className="font-display text-xl font-semibold uppercase">{row.lorry?.plate ?? "Lorry"}</h3>
                    <p className="text-sm font-semibold">{money(row.cost ?? 0)}</p>
                  </div>
                  {row.cargo_note && <p className="text-sm text-[#6f746e]">{row.cargo_note}</p>}
                  <ul className="mt-2 space-y-1 text-sm">
                    {row.crew.map((member) => (
                      <li key={member.id ?? member.employee_id} className="flex justify-between">
                        <span className="uppercase text-[10px] font-bold text-[#6f746e]">{member.role}</span>
                        <span className="flex-1 px-2">{member.employee?.name ?? "Crew"}</span>
                        <span>{member.role === "driver" && (member.charge_per_km ?? 0) > 0 ? `${member.charge_per_km}/km · ${money(member.charge)}` : money(member.charge)}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-2 space-y-1 text-xs text-[#6f746e]">
                    <p>{row.actual_km ?? 0} km × Rs {row.lorry?.rate_per_km ?? 0}</p>
                    <p>Batta {money(row.batta ?? 0)}{row.company_pays_batta ? " · on the bill" : " · deducted from salary"}</p>
                    <p>Advance {money(row.advance ?? 0)} · deducted from salary</p>
                    <p>Fuel {money(row.fuel_amount)}{row.company_pays_fuel ? " · on the bill" : " · expense"}</p>
                    {(row.ot_hours ?? 0) > 0 && <p>OT {row.ot_hours} h · {money(row.ot_pay ?? 0)}</p>}
                  </div>
                </Panel>
              ))}
            </div>

            <div className="space-y-4">
              <Panel className="p-4">
                <p className="text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">Customer</p>
                <p className="font-display text-2xl font-semibold uppercase">{money(order.customer_total)}</p>
                <Line label="Freight" value={order.freight} />
                <Line label="Company-paid expenses" value={order.billed_extras ?? 0} />
                <Line label="Paid" value={order.amount_paid} />
                <div className="mt-2 flex justify-between border-t border-[#d7d3c8] pt-2 text-sm font-semibold">
                  <span>Due</span><span>{money(order.balance_due)}</span>
                </div>
              </Panel>
              <Panel className="p-4">
                <p className="text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">Trip</p>
                <Line label="Cost" value={order.trip_cost} />
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-sm font-semibold">{money(order.margin)}</span>
                  <span className={`px-1.5 py-0.5 text-[10px] font-bold uppercase ${order.margin < 0 ? "bg-[#b84837] text-white" : marginRatio < 0.15 ? "bg-[#f5c842] text-[#20221f]" : "bg-[#167c73] text-white"}`}>
                    {order.customer_total > 0 ? `${Math.round(marginRatio * 1000) / 10}%` : "—"}
                  </span>
                </div>
              </Panel>
              {(order.status === "completed" || order.status === "settled") && order.bill && (
                <Panel className="no-print space-y-2 p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">Payment</p>
                  <p className="text-sm font-semibold uppercase">{order.bill.status === "owe_in" ? "Owe in" : order.bill.status === "paid" || order.bill.status === "closed" ? "Paid" : order.bill.status.replaceAll("_", " ")}</p>
                  <p className="text-xs text-[#6f746e]">Cheques and the remaining balance are handled on the payment.</p>
                  <Link href={`/bills/${order.bill.id}`} className={buttonClass}>Open payment</Link>
                </Panel>
              )}
            </div>
          </div>
        </div>
      )}
      {order && completing && (
        <DeliveryCompleteModal
          order={order}
          receiver={receiver}
          busy={busy}
          error={error}
          onReceiver={setReceiver}
          onCancel={() => setCompleting(false)}
          onComplete={(payload) => completeTrip(payload)}
        />
      )}
    </AppShell>
  );
}

function Line({ label, value }: { label: string; value: number }) {
  if (!value) return null;
  return <div className="flex justify-between py-1 text-sm"><span className="text-[#6f746e]">{label}</span><span>{money(value)}</span></div>;
}
