"use client";

import { FormEvent, useMemo, useState } from "react";
import { X } from "lucide-react";
import { buttonClass, inputClass } from "@/components/ui";
import { money } from "@/lib/api";
import { DeliveryOrder } from "@/lib/delivery";

type CrewPay = {
  employee_id: number;
  role: "driver" | "helper";
  name: string;
  charge_per_km: string;
  charge: string;
};

type TripClose = {
  id: number;
  plate: string;
  rate: number;
  actual_km: string;
  advance: string;
  hours_worked: string;
  ot_hourly_rate: string;
  crew: CrewPay[];
};

function rowsFrom(order: DeliveryOrder): TripClose[] {
  return order.assignments.map((row) => ({
    id: row.id ?? 0,
    plate: row.lorry?.plate ?? "Lorry",
    rate: Number(row.lorry?.rate_per_km ?? 0),
    actual_km: row.actual_km ? String(row.actual_km) : "",
    advance: row.advance ? String(row.advance) : "",
    hours_worked: row.hours_worked ? String(row.hours_worked) : "",
    ot_hourly_rate: row.ot_hourly_rate ? String(row.ot_hourly_rate) : "",
    crew: row.crew.map((member) => ({
      employee_id: member.employee_id,
      role: member.role,
      name: member.employee?.name ?? (member.role === "driver" ? "Driver" : "Helper"),
      charge_per_km: member.charge_per_km ? String(member.charge_per_km) : "",
      charge: member.role === "helper" && member.charge ? String(member.charge) : "",
    })),
  }));
}

export function DeliveryCompleteModal({
  order,
  receiver,
  busy,
  error,
  onReceiver,
  onCancel,
  onComplete,
}: {
  order: DeliveryOrder;
  receiver: string;
  busy: boolean;
  error: string;
  onReceiver: (value: string) => void;
  onCancel: () => void;
  onComplete: (payload: Record<string, unknown>) => void;
}) {
  const [trips, setTrips] = useState<TripClose[]>(() => rowsFrom(order));
  const [settlement, setSettlement] = useState<"paid" | "owe_in">("paid");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("cash");
  const [dueDate, setDueDate] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() + 7);
    return date.toISOString().slice(0, 10);
  });

  const freight = useMemo(
    () => trips.reduce((sum, trip) => sum + (Number(trip.actual_km) || 0) * trip.rate, 0),
    [trips],
  );
  const extras = order.billed_extras ?? 0;
  const total = Math.round((freight + extras + order.loading_charge + order.unloading_charge + order.waiting_charge + order.extra_lorry_charge) * 100) / 100;

  function updateTrip(id: number, patch: Partial<TripClose>) {
    setTrips((current) => current.map((trip) => (trip.id === id ? { ...trip, ...patch } : trip)));
  }

  function updateCrew(tripId: number, employeeId: number, role: string, patch: Partial<CrewPay>) {
    setTrips((current) => current.map((trip) => trip.id !== tripId ? trip : {
      ...trip,
      crew: trip.crew.map((member) => member.employee_id === employeeId && member.role === role ? { ...member, ...patch } : member),
    }));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    onComplete({
      receiver_name: receiver || undefined,
      settlement,
      amount: settlement === "paid" ? Number(amount || total) : undefined,
      method: settlement === "paid" ? method : undefined,
      owe_in_due_date: settlement === "owe_in" ? dueDate : undefined,
      assignments: trips.map((trip) => ({
        id: trip.id,
        actual_km: Number(trip.actual_km),
        advance: trip.advance === "" ? 0 : Number(trip.advance),
        hours_worked: trip.hours_worked === "" ? null : Number(trip.hours_worked),
        ot_hourly_rate: trip.ot_hourly_rate === "" ? 0 : Number(trip.ot_hourly_rate),
        crew: trip.crew.map((member) => ({
          employee_id: member.employee_id,
          role: member.role,
          charge_per_km: member.role === "driver" ? Number(member.charge_per_km || 0) : 0,
          charge: member.role === "helper" ? Number(member.charge || 0) : 0,
        })),
      })),
    });
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <div aria-hidden className="absolute inset-0 bg-[#181b19]/55" />
      <form onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby="complete-trip-title" className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto border border-[#d7d3c8] bg-[#fbfaf6] shadow-[0_24px_60px_rgba(24,27,25,0.28)]">
        <div className="flex items-start justify-between border-b border-[#e2ded4] px-5 py-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wide text-[#167c73]">Complete trip</p>
            <h2 id="complete-trip-title" className="mt-1 font-display text-2xl font-semibold uppercase leading-none">{order.number}</h2>
          </div>
          <button type="button" aria-label="Close" disabled={busy} onClick={onCancel} className="grid size-8 place-items-center border border-[#d7d3c8] text-[#6f746e]">
            <X size={16} />
          </button>
        </div>
        <div className="space-y-4 px-5 py-5">
          {error && <p className="text-sm text-[#b84837]">{error}</p>}
          <label className="block text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">
            Receiver
            <input value={receiver} onChange={(event) => onReceiver(event.target.value)} placeholder="Name at the drop" className={`${inputClass} mt-1`} />
          </label>
          {trips.map((trip) => (
            <div key={trip.id} className="space-y-3 border border-[#e2ded4] p-3">
              <p className="text-sm font-semibold uppercase">{trip.plate}</p>
              <label className="block text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">
                Kilometres on this trip
                <input required type="number" min="0.1" step="0.1" value={trip.actual_km} onChange={(event) => updateTrip(trip.id, { actual_km: event.target.value })} className={`${inputClass} mt-1`} />
              </label>
              {trip.crew.filter((member) => member.role === "driver").map((member) => {
                const km = Number(trip.actual_km) || 0;
                const rate = Number(member.charge_per_km) || 0;
                return (
                  <label key={`${member.employee_id}-driver`} className="block text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">
                    Driver payment per km · {member.name}
                    <input required type="number" min="0" step="0.01" value={member.charge_per_km} onChange={(event) => updateCrew(trip.id, member.employee_id, member.role, { charge_per_km: event.target.value })} className={`${inputClass} mt-1`} />
                    <span className="mt-1 block font-medium normal-case text-[#20221f]">{km} km × Rs {rate} = {money(km * rate)}</span>
                  </label>
                );
              })}
              {trip.crew.filter((member) => member.role === "helper").map((member) => (
                <label key={`${member.employee_id}-helper`} className="block text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">
                  Helper payment · {member.name}
                  <input required type="number" min="0" step="0.01" value={member.charge} onChange={(event) => updateCrew(trip.id, member.employee_id, member.role, { charge: event.target.value })} className={`${inputClass} mt-1`} />
                </label>
              ))}
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">
                  Advance
                  <input type="number" min="0" step="0.01" value={trip.advance} onChange={(event) => updateTrip(trip.id, { advance: event.target.value })} className={`${inputClass} mt-1`} />
                </label>
                <label className="block text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">
                  Hours worked
                  <input type="number" min="0" max="24" step="0.1" value={trip.hours_worked} onChange={(event) => updateTrip(trip.id, { hours_worked: event.target.value })} className={`${inputClass} mt-1`} />
                </label>
                <label className="block text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">
                  OT per hour
                  <input type="number" min="0" step="0.01" value={trip.ot_hourly_rate} onChange={(event) => updateTrip(trip.id, { ot_hourly_rate: event.target.value })} className={`${inputClass} mt-1`} />
                </label>
              </div>
            </div>
          ))}
          <p className="text-sm">Customer total {money(total)}</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setSettlement("paid")} className={`h-9 text-[11px] font-bold uppercase ${settlement === "paid" ? "bg-[#167c73] text-white" : "border border-[#d7d3c8]"}`}>Paid</button>
            <button type="button" onClick={() => setSettlement("owe_in")} className={`h-9 text-[11px] font-bold uppercase ${settlement === "owe_in" ? "bg-[#20221f] text-white" : "border border-[#d7d3c8]"}`}>Owe in</button>
          </div>
          {settlement === "paid" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">
                Amount paid
                <input required type="number" min="0.01" step="0.01" value={amount || (total ? String(total) : "")} onChange={(event) => setAmount(event.target.value)} className={`${inputClass} mt-1`} />
              </label>
              <label className="block text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">
                Method
                <select value={method} onChange={(event) => setMethod(event.target.value)} className={`${inputClass} mt-1`}>
                  <option value="cash">Cash</option>
                  <option value="card">Card</option>
                  <option value="bank_transfer">Bank transfer</option>
                  <option value="other">Other</option>
                </select>
              </label>
              <p className="text-xs text-[#6f746e] sm:col-span-2">Cheques and later payments are recorded on the payment.</p>
            </div>
          ) : (
            <label className="block text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">
              Owe in until
              <input required type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} className={`${inputClass} mt-1`} />
              <span className="mt-1 block font-medium normal-case text-[#6f746e]">The payment will show as owe in. Collect it, including cheques, from Payments.</span>
            </label>
          )}
          <button disabled={busy} className={buttonClass} type="submit">{busy ? "Saving..." : "Complete trip"}</button>
        </div>
      </form>
    </div>
  );
}
