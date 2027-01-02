"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { DeliveryCompleteModal } from "@/components/delivery-complete-modal";
import { DeliveryOrderForm, draftFromOrder, payloadFromDraft, type OrderDraft } from "@/components/delivery-order-form";
import { ErrorMessage, PageState, Panel, buttonClass, inputClass } from "@/components/ui";
import { api, money } from "@/lib/api";
import { DeliveryOrder, Lorry, STATUS_LABEL, statusClass } from "@/lib/delivery";

const CAN_CANCEL = new Set(["pending", "draft", "accepted"]);

function stamp(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

export default function DeliveryOrderPage() {
  const params = useParams<{ id: string }>();
  const [order, setOrder] = useState<DeliveryOrder | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [lorries, setLorries] = useState<Lorry[]>([]);
  const [crew, setCrew] = useState<Array<{ id: number; name: string }>>([]);
  const [receiver, setReceiver] = useState("");
  const [completing, setCompleting] = useState(false);
  const [startMeters, setStartMeters] = useState<Record<number, string>>({});
  const [endMeters, setEndMeters] = useState<Record<number, string>>({});

  async function load() {
    const next = await api<DeliveryOrder>(`/delivery/orders/${params.id}`);
    setOrder(next);
    setReceiver(next.receiver_name ?? "");
    setStartMeters(Object.fromEntries(next.assignments.map((row) => [row.id ?? 0, row.start_meter != null ? String(row.start_meter) : ""])));
    setEndMeters(Object.fromEntries(next.assignments.map((row) => [row.id ?? 0, row.end_meter != null ? String(row.end_meter) : ""])));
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
    const [yard, people] = await Promise.all([
      api<{ data: Lorry[] }>(`/delivery/lorries?on=${day}&except=${order.id}`),
      api<{ data: Array<{ id: number; name: string }> }>("/employees/options"),
    ]);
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

  async function startTrip() {
    if (!order) return;
    setBusy(true);
    setError("");
    try {
      const next = await api<DeliveryOrder>(`/delivery/orders/${order.id}/start`, {
        method: "POST",
        body: JSON.stringify({
          assignments: order.assignments.map((row) => ({
            id: row.id,
            start_meter: Number(startMeters[row.id ?? 0] || 0),
          })),
        }),
      });
      setOrder(next);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to start the trip.");
    } finally {
      setBusy(false);
    }
  }

  async function stopTrip() {
    if (!order) return;
    setBusy(true);
    setError("");
    try {
      const next = await api<DeliveryOrder>(`/delivery/orders/${order.id}/stop`, {
        method: "POST",
        body: JSON.stringify({
          assignments: order.assignments.map((row) => ({
            id: row.id,
            end_meter: Number(endMeters[row.id ?? 0] || 0),
          })),
        }),
      });
      setOrder(next);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to stop the trip.");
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
  const canEdit = order && !["settled", "cancelled", "ongoing", "completed"].includes(order.status);

  return (
    <AppShell
      title={order?.number ?? "Order"}
      eyebrow={order ? `${order.pickup_name} → ${order.drop_name}` : "Dispatch"}
      action={order && (
        <div className="flex gap-2">
          <button type="button" onClick={() => window.print()} className={buttonClass}>Waybill</button>
          {!editing && canEdit && (
            <button type="button" onClick={() => openEditor().catch((caught) => setError(caught instanceof Error ? caught.message : "Unable to edit."))} className={buttonClass}>
              {order.status === "pending" || order.status === "draft" ? "Assign lorry and driver" : "Edit trip"}
            </button>
          )}
        </div>
      )}
    >
      {error && <div className="no-print"><ErrorMessage message={error} /></div>}
      {!order && !error ? <PageState message="Loading the order..." /> : order && editing ? (
        <DeliveryOrderForm
          key={`${order.id}-${order.status}`}
          bands={[]}
          lorries={lorries}
          crew={crew}
          initial={draftFromOrder(order)}
          orderId={order.id}
          saving={busy}
          error=""
          showConfirm={false}
          phase="assign"
          onSave={(draft) => save(draft)}
        />
      ) : order && (
        <div className="space-y-4">
          <div className="no-print flex flex-wrap items-center gap-2">
            <span className={`px-2 py-1 text-[10px] font-bold uppercase ${statusClass(order.status)}`}>{STATUS_LABEL[order.status] ?? order.status}</span>
            {CAN_CANCEL.has(order.status) && (
              <button disabled={busy} type="button" onClick={() => move("cancelled")} className="text-xs font-bold text-[#b84837]">Cancel</button>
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
            <Link href="/delivery/orders" className="ml-auto text-xs font-bold text-[#167c73]">All orders</Link>
          </div>

          {(order.status === "pending" || order.status === "draft") && (
            <p className="text-sm text-[#6f746e]">Assign a lorry and driver. The order stays pending until a driver is saved.</p>
          )}
          {(order.status === "accepted" || (order.status === "ongoing" && !order.trip_started)) && (
            <p className="text-sm text-[#6f746e]">Start the trip by hand. The start date and time are saved, and that clock is what counts driver hours.</p>
          )}
          {order.status === "ongoing" && order.trip_started && !order.trip_stopped && (
            <p className="text-sm text-[#6f746e]">The trip is running. Stop it to count the hours. OT starts after 9 hours. A night shift is a start today and a stop on a later day.</p>
          )}
          {order.status === "ongoing" && order.trip_stopped && (
            <p className="text-sm text-[#6f746e]">The trip has stopped. Complete it to record driver expenses and the company charges for the monthly bill.</p>
          )}
          {(order.status === "completed" || order.status === "settled") && (
            <p className="text-sm text-[#6f746e]">This trip is on the company monthly bill. Collect payment from Payments.</p>
          )}

          {(order.status === "accepted" || (order.status === "ongoing" && !order.trip_started) || (order.status === "ongoing" && order.trip_started && !order.trip_stopped)) && (
            <Panel className="no-print space-y-3 p-4">
              <p className="text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">{order.status === "accepted" || !order.trip_started ? "Start trip" : "Stop trip"}</p>
              {order.assignments.map((row) => (
                <div key={row.id} className="grid gap-2 sm:grid-cols-[1fr_160px]">
                  <div>
                    <p className="text-sm font-semibold uppercase">{row.lorry?.plate ?? "Lorry"}</p>
                    {row.started_at && <p className="text-xs text-[#6f746e]">Started {stamp(row.started_at)} · meter {row.start_meter ?? "—"}</p>}
                  </div>
                  {order.status === "accepted" || !order.trip_started ? (
                    <label className="block text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">
                      Start meter
                      <input type="number" min="0" step="0.1" value={startMeters[row.id ?? 0] ?? ""} onChange={(event) => setStartMeters((current) => ({ ...current, [row.id ?? 0]: event.target.value }))} className={`${inputClass} mt-1`} />
                    </label>
                  ) : (
                    <label className="block text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">
                      End meter
                      <input type="number" min="0" step="0.1" value={endMeters[row.id ?? 0] ?? ""} onChange={(event) => setEndMeters((current) => ({ ...current, [row.id ?? 0]: event.target.value }))} className={`${inputClass} mt-1`} />
                    </label>
                  )}
                </div>
              ))}
              {order.status === "accepted" || !order.trip_started ? (
                <button disabled={busy} type="button" onClick={() => startTrip()} className="inline-flex h-8 items-center bg-[#f5c842] px-3 text-[11px] font-semibold disabled:opacity-50">Start trip</button>
              ) : (
                <button disabled={busy} type="button" onClick={() => stopTrip()} className="inline-flex h-8 items-center bg-[#20221f] px-3 text-[11px] font-semibold text-white disabled:opacity-50">Stop trip</button>
              )}
            </Panel>
          )}

          {order.status === "ongoing" && order.trip_stopped && (
            <Panel className="no-print space-y-3 p-4">
              <p className="text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">Trip stopped</p>
              {order.assignments.map((row) => (
                <p key={row.id} className="text-sm">
                  {row.lorry?.plate ?? "Lorry"} · {stamp(row.started_at)} → {stamp(row.stopped_at)} · {row.hours_worked ?? 0} h
                  {(row.ot_hours ?? 0) > 0 ? ` · OT ${row.ot_hours} h` : ""}
                  {row.night_shift ? " · Night shift" : ""}
                  {` · ${row.actual_km ?? 0} km`}
                </p>
              ))}
              <button disabled={busy} type="button" onClick={() => { setError(""); setCompleting(true); }} className="inline-flex h-8 items-center bg-[#f5c842] px-3 text-[11px] font-semibold disabled:opacity-50">Complete trip</button>
            </Panel>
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
                {order.stops.some((stop) => stop.name && stop.name.toUpperCase() !== "NONE") && <p className="mt-3 text-sm">Stop: {order.stops.filter((stop) => stop.name && stop.name.toUpperCase() !== "NONE").map((stop) => stop.name).join(", ")}</p>}
                {order.cargo.length > 0 && (
                  <p className="mt-2 text-sm">Cargo: {order.cargo.map((line) => `${line.description} · ${line.pieces} pcs · ${line.weight_ton} t`).join("; ")}</p>
                )}
                <p className="mt-3 text-sm">{order.assignments.some((row) => (row.actual_km ?? 0) > 0) ? `${order.assignments.reduce((sum, row) => sum + (row.actual_km ?? 0), 0)} km travelled` : "Kilometres come from the start and end meters."}</p>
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
                        <span>{member.role === "driver" && (member.charge_per_km ?? 0) > 0 ? `${row.actual_km ?? 0} km × Rs ${member.charge_per_km} · ` : ""}{money(member.charge)}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-2 space-y-1 text-xs text-[#6f746e]">
                    {row.started_at && <p>Started {stamp(row.started_at)}{row.start_meter != null ? ` · meter ${row.start_meter}` : ""}</p>}
                    {row.stopped_at && <p>Stopped {stamp(row.stopped_at)}{row.end_meter != null ? ` · meter ${row.end_meter}` : ""}</p>}
                    <p>{row.actual_km ?? 0} km{row.hours_worked != null ? ` · ${row.hours_worked} h` : ""}{row.night_shift ? " · night shift" : ""}</p>
                    {(row.night_shift_pay ?? 0) > 0 && <p>Night shift pay {money(row.night_shift_pay ?? 0)} · expense</p>}
                    {(row.ot_hours ?? 0) > 0 && <p>OT {row.ot_hours} h · {money(row.ot_pay ?? 0)} · expense</p>}
                    {(row.custom_expenses ?? []).map((item, index) => (
                      <p key={index}>{item.description} {money(item.amount)} · expense</p>
                    ))}
                    {(row.bill_total ?? 0) > 0 && <p>Company charge {money(row.bill_total ?? 0)}</p>}
                  </div>
                </Panel>
              ))}
            </div>

            <div className="space-y-4">
              <Panel className="p-4">
                <p className="text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">Company</p>
                <p className="font-display text-2xl font-semibold uppercase">{money(order.customer_total)}</p>
                <Line label="Night shift" value={order.assignments.reduce((sum, row) => sum + (row.bill_night_shift ?? 0), 0)} />
                <Line label="Driver pay" value={order.assignments.reduce((sum, row) => sum + (row.bill_driver_pay ?? 0), 0)} />
                <Line label="Labor" value={order.assignments.reduce((sum, row) => sum + (row.bill_labor ?? 0), 0)} />
                <Line label="OT" value={order.assignments.reduce((sum, row) => sum + (row.bill_ot ?? 0), 0)} />
                <Line label="Other" value={order.assignments.reduce((sum, row) => sum + (row.bill_other ?? 0), 0)} />
                {order.assignments.flatMap((row) => row.bill_other_items ?? []).map((item, index) => (
                  <Line key={`${item.description}-${index}`} label={item.description || "Other"} value={item.amount} />
                ))}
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
              {(order.status === "completed" || order.status === "settled") && order.customer && (
                <Panel className="no-print space-y-2 p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">Monthly bill</p>
                  <p className="text-xs text-[#6f746e]">Open the company to see each lorry bill and collect payment.</p>
                  <Link href={`/delivery/billing/${order.customer.id}`} className={buttonClass}>Open company payments</Link>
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
