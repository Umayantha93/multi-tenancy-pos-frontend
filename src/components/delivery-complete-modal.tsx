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
  charge: string;
  charge_per_km: string;
};

type LineItem = { description: string; amount: string };

type TripClose = {
  id: number;
  plate: string;
  start_meter: number | null;
  end_meter: number | null;
  mileage: number;
  hours: number;
  ot_hours: number;
  night_shift: boolean;
  started_at?: string | null;
  stopped_at?: string | null;
  advance: string;
  ot_hourly_rate: string;
  night_shift_pay: string;
  custom_expenses: LineItem[];
  bill_night_shift: string;
  bill_driver_pay: string;
  bill_labor: string;
  bill_ot: string;
  bill_other_items: LineItem[];
  crew: CrewPay[];
};

function clock(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-GB", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "short" });
}

function moneyValue(value: string) {
  return Number(value || 0) || 0;
}

function otherItemsFrom(row: DeliveryOrder["assignments"][number]): LineItem[] {
  if (row.bill_other_items?.length) {
    return row.bill_other_items.map((item) => ({
      description: item.description,
      amount: item.amount ? String(item.amount) : "",
    }));
  }
  if (row.bill_other || row.bill_other_note) {
    return [{ description: row.bill_other_note ?? "", amount: row.bill_other ? String(row.bill_other) : "" }];
  }
  return [];
}

function rowsFrom(order: DeliveryOrder): TripClose[] {
  return order.assignments.map((row) => {
    const mileage = row.start_meter != null && row.end_meter != null
      ? Math.max(0, Number(row.end_meter) - Number(row.start_meter))
      : Number(row.actual_km ?? 0);
    const hours = Number(row.hours_worked ?? 0);
    return {
      id: row.id ?? 0,
      plate: row.lorry?.plate ?? "Lorry",
      start_meter: row.start_meter ?? null,
      end_meter: row.end_meter ?? null,
      mileage,
      hours,
      ot_hours: Math.max(0, Math.round((hours - 9) * 100) / 100),
      night_shift: Boolean(row.night_shift),
      started_at: row.started_at,
      stopped_at: row.stopped_at,
      advance: row.advance ? String(row.advance) : "",
      ot_hourly_rate: row.ot_hourly_rate ? String(row.ot_hourly_rate) : "",
      night_shift_pay: row.night_shift_pay ? String(row.night_shift_pay) : "",
      custom_expenses: (row.custom_expenses ?? []).map((item) => ({
        description: item.description,
        amount: item.amount ? String(item.amount) : "",
      })),
      bill_night_shift: row.bill_night_shift ? String(row.bill_night_shift) : "",
      bill_driver_pay: row.bill_driver_pay ? String(row.bill_driver_pay) : "",
      bill_labor: row.bill_labor ? String(row.bill_labor) : "",
      bill_ot: row.bill_ot ? String(row.bill_ot) : "",
      bill_other_items: otherItemsFrom(row),
      crew: row.crew.map((member) => ({
        employee_id: member.employee_id,
        role: member.role,
        name: member.employee?.name ?? (member.role === "driver" ? "Driver" : "Helper"),
        charge: member.charge ? String(member.charge) : "",
        charge_per_km: member.charge_per_km ? String(member.charge_per_km) : "",
      })),
    };
  });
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

  const billTotal = useMemo(
    () => trips.reduce((sum, trip) => sum
      + moneyValue(trip.bill_night_shift)
      + moneyValue(trip.bill_driver_pay)
      + moneyValue(trip.bill_labor)
      + moneyValue(trip.bill_ot)
      + trip.bill_other_items.reduce((other, item) => other + moneyValue(item.amount), 0), 0),
    [trips],
  );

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
      assignments: trips.map((trip) => ({
        id: trip.id,
        advance: trip.advance === "" ? 0 : Number(trip.advance),
        ot_hourly_rate: trip.ot_hourly_rate === "" ? 0 : Number(trip.ot_hourly_rate),
        night_shift_pay: trip.night_shift_pay === "" ? 0 : Number(trip.night_shift_pay),
        custom_expenses: trip.custom_expenses
          .filter((item) => item.description.trim() || item.amount)
          .map((item) => ({ description: item.description.trim() || "Driver charge", amount: Number(item.amount || 0) })),
        bill_night_shift: Number(trip.bill_night_shift || 0),
        bill_driver_pay: Number(trip.bill_driver_pay || 0),
        bill_labor: Number(trip.bill_labor || 0),
        bill_ot: Number(trip.bill_ot || 0),
        bill_other_items: trip.bill_other_items
          .filter((item) => item.description.trim() || item.amount)
          .map((item) => ({ description: item.description.trim() || "Other", amount: Number(item.amount || 0) })),
        crew: trip.crew.map((member) => ({
          employee_id: member.employee_id,
          role: member.role,
          charge: member.role === "helper" ? Number(member.charge || 0) : undefined,
          charge_per_km: member.role === "driver" ? Number(member.charge_per_km || 0) : 0,
        })),
      })),
    });
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <div aria-hidden className="absolute inset-0 bg-[#181b19]/55" />
      <form onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby="complete-trip-title" className="relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-[#d7d3c8] bg-[#fbfaf6] shadow-[0_24px_60px_rgba(24,27,25,0.28)]">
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
          {trips.map((trip) => {
            const otPay = (Number(trip.ot_hourly_rate) || 0) * trip.ot_hours;
            return (
              <div key={trip.id} className="space-y-4 border border-[#e2ded4] p-3">
                <div>
                  <p className="text-sm font-semibold uppercase">{trip.plate}</p>
                  <p className="mt-1 text-xs text-[#6f746e]">
                    {clock(trip.started_at)} → {clock(trip.stopped_at)} · {trip.hours} h
                    {trip.ot_hours > 0 ? ` · OT ${trip.ot_hours} h` : ""}
                    {trip.night_shift ? " · Night shift" : ""}
                  </p>
                  <p className="text-xs text-[#6f746e]">
                    Meter {trip.start_meter ?? "—"} → {trip.end_meter ?? "—"} · {trip.mileage} km
                  </p>
                </div>

                <div className="space-y-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-[#167c73]">Driver expenses · not on the bill</p>
                  {trip.crew.filter((member) => member.role === "driver").map((member) => {
                    const driverPay = Math.round(trip.mileage * moneyValue(member.charge_per_km) * 100) / 100;
                    return (
                      <div key={`${member.employee_id}-driver`}>
                        <label className="block text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">
                          Driver payment per km · {member.name}
                          <input required type="number" min="0" step="0.01" value={member.charge_per_km} onChange={(event) => updateCrew(trip.id, member.employee_id, member.role, { charge_per_km: event.target.value })} className={`${inputClass} mt-1`} />
                        </label>
                        <p className="mt-1 text-xs text-[#6f746e]">{trip.mileage} km × Rs {moneyValue(member.charge_per_km)} = {money(driverPay)}</p>
                      </div>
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
                      Night shift pay
                      <input type="number" min="0" step="0.01" value={trip.night_shift_pay} onChange={(event) => updateTrip(trip.id, { night_shift_pay: event.target.value })} className={`${inputClass} mt-1`} />
                    </label>
                    <label className="block text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">
                      OT per hour
                      <input type="number" min="0" step="0.01" value={trip.ot_hourly_rate} onChange={(event) => updateTrip(trip.id, { ot_hourly_rate: event.target.value })} className={`${inputClass} mt-1`} />
                    </label>
                    <label className="block text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">
                      Advance
                      <input type="number" min="0" step="0.01" value={trip.advance} onChange={(event) => updateTrip(trip.id, { advance: event.target.value })} className={`${inputClass} mt-1`} />
                    </label>
                  </div>
                  {trip.ot_hours > 0 && (
                    <p className="text-xs text-[#6f746e]">OT {trip.ot_hours} h × Rs {Number(trip.ot_hourly_rate) || 0} = {money(otPay)}</p>
                  )}
                  {trip.custom_expenses.map((item, index) => (
                    <div key={index} className="grid gap-2 sm:grid-cols-[1fr_120px_auto]">
                      <input value={item.description} onChange={(event) => updateTrip(trip.id, { custom_expenses: trip.custom_expenses.map((line, i) => i === index ? { ...line, description: event.target.value } : line) })} placeholder="Custom driver charge" className={inputClass} />
                      <input type="number" min="0" step="0.01" value={item.amount} onChange={(event) => updateTrip(trip.id, { custom_expenses: trip.custom_expenses.map((line, i) => i === index ? { ...line, amount: event.target.value } : line) })} placeholder="Amount" className={inputClass} />
                      <button type="button" className="text-xs font-bold text-[#b84837]" onClick={() => updateTrip(trip.id, { custom_expenses: trip.custom_expenses.filter((_, i) => i !== index) })}>Remove</button>
                    </div>
                  ))}
                  <button type="button" className="text-xs font-bold text-[#167c73]" onClick={() => updateTrip(trip.id, { custom_expenses: [...trip.custom_expenses, { description: "", amount: "" }] })}>
                    + Add custom driver charge
                  </button>
                </div>

                <div className="space-y-3 border-t border-[#e2ded4] pt-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-[#167c73]">Company bill · charged to the company</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {([
                      ["bill_night_shift", "Night shift"],
                      ["bill_driver_pay", "Driver pay"],
                      ["bill_labor", "Labor"],
                      ["bill_ot", "OT"],
                    ] as const).map(([amountKey, label]) => (
                      <label key={amountKey} className="block text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">
                        {label}
                        <input type="number" min="0" step="0.01" value={trip[amountKey]} onChange={(event) => updateTrip(trip.id, { [amountKey]: event.target.value })} className={`${inputClass} mt-1`} />
                      </label>
                    ))}
                  </div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">Other</p>
                  {trip.bill_other_items.map((item, index) => (
                    <div key={index} className="grid gap-2 sm:grid-cols-[1fr_120px_auto]">
                      <input value={item.description} onChange={(event) => updateTrip(trip.id, { bill_other_items: trip.bill_other_items.map((line, i) => i === index ? { ...line, description: event.target.value } : line) })} placeholder="Description" className={inputClass} />
                      <input type="number" min="0" step="0.01" value={item.amount} onChange={(event) => updateTrip(trip.id, { bill_other_items: trip.bill_other_items.map((line, i) => i === index ? { ...line, amount: event.target.value } : line) })} placeholder="Amount" className={inputClass} />
                      <button type="button" className="text-xs font-bold text-[#b84837]" onClick={() => updateTrip(trip.id, { bill_other_items: trip.bill_other_items.filter((_, i) => i !== index) })}>Remove</button>
                    </div>
                  ))}
                  <button type="button" className="text-xs font-bold text-[#167c73]" onClick={() => updateTrip(trip.id, { bill_other_items: [...trip.bill_other_items, { description: "", amount: "" }] })}>
                    + Add other charge
                  </button>
                </div>
              </div>
            );
          })}
          <p className="text-sm">Company total {money(billTotal)}</p>
          <p className="text-xs text-[#6f746e]">This trip goes onto the company monthly bill. Payment is collected there, not on this order.</p>
          <button disabled={busy} className={buttonClass} type="submit">{busy ? "Saving..." : "Complete trip"}</button>
        </div>
      </form>
    </div>
  );
}
