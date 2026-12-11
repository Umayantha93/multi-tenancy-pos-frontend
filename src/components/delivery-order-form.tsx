"use client";

import { FormEvent, ReactNode, useEffect, useMemo, useState } from "react";
import { ErrorMessage, Panel, buttonClass, inputClass } from "@/components/ui";
import { DeliveryOrder, Lorry, RateBand, bandFor, freightOf, moneyNumber, suggestLitres, BODY_LABEL } from "@/lib/delivery";
import { api, money } from "@/lib/api";

type CrewDraft = { employee_id: string; role: "driver" | "helper"; charge: string };
type AssignmentDraft = {
  lorry_id: string;
  cargo_note: string;
  fuel_litres: string;
  fuel_price: string;
  fuel_is_lump: boolean;
  toll: string;
  other_cost: string;
  crew: CrewDraft[];
};

type EmployeeOption = { id: number; name: string; position?: string | null };

const emptyCrew = (role: "driver" | "helper"): CrewDraft => ({ employee_id: "", role, charge: "" });

export type OrderDraft = {
  customer_name: string;
  customer_phone: string;
  customer_address: string;
  pickup_name: string;
  pickup_address: string;
  pickup_contact: string;
  drop_name: string;
  drop_address: string;
  drop_contact: string;
  stop_name: string;
  cargo_description: string;
  cargo_pieces: string;
  cargo_weight: string;
  distance_km: string;
  rate_per_km: string;
  band_key: string;
  bill_return: boolean;
  count_return_fuel: boolean;
  loading_charge: string;
  unloading_charge: string;
  waiting_charge: string;
  extra_lorry_charge: string;
  scheduled_on: string;
  window_label: string;
  notes: string;
  assignments: AssignmentDraft[];
};

export function emptyDraft(): OrderDraft {
  return {
    customer_name: "",
    customer_phone: "",
    customer_address: "",
    pickup_name: "",
    pickup_address: "",
    pickup_contact: "",
    drop_name: "",
    drop_address: "",
    drop_contact: "",
    stop_name: "",
    cargo_description: "",
    cargo_pieces: "",
    cargo_weight: "",
    distance_km: "",
    rate_per_km: "",
    band_key: "",
    bill_return: false,
    count_return_fuel: true,
    loading_charge: "",
    unloading_charge: "",
    waiting_charge: "",
    extra_lorry_charge: "",
    scheduled_on: new Date().toISOString().slice(0, 10),
    window_label: "",
    notes: "",
    assignments: [{ lorry_id: "", cargo_note: "", fuel_litres: "", fuel_price: "", fuel_is_lump: false, toll: "", other_cost: "", crew: [emptyCrew("driver")] }],
  };
}

export function draftFromOrder(order: DeliveryOrder): OrderDraft {
  const cargo = order.cargo[0];
  const blank: AssignmentDraft = { lorry_id: "", cargo_note: "", fuel_litres: "", fuel_price: "", fuel_is_lump: false, toll: "", other_cost: "", crew: [emptyCrew("driver")] };
  return {
    customer_name: order.customer?.name ?? "",
    customer_phone: order.customer?.phone ?? "",
    customer_address: order.customer?.address ?? "",
    pickup_name: order.pickup_name,
    pickup_address: order.pickup_address ?? "",
    pickup_contact: order.pickup_contact ?? "",
    drop_name: order.drop_name,
    drop_address: order.drop_address ?? "",
    drop_contact: order.drop_contact ?? "",
    stop_name: order.stops[0]?.name ?? "",
    cargo_description: cargo?.description ?? "",
    cargo_pieces: cargo ? String(cargo.pieces) : "",
    cargo_weight: cargo ? String(cargo.weight_ton) : "",
    distance_km: String(order.distance_km),
    rate_per_km: String(order.rate_per_km),
    band_key: order.band_key ?? "",
    bill_return: order.bill_return,
    count_return_fuel: order.count_return_fuel,
    loading_charge: order.loading_charge ? String(order.loading_charge) : "",
    unloading_charge: order.unloading_charge ? String(order.unloading_charge) : "",
    waiting_charge: order.waiting_charge ? String(order.waiting_charge) : "",
    extra_lorry_charge: order.extra_lorry_charge ? String(order.extra_lorry_charge) : "",
    scheduled_on: order.scheduled_on ?? "",
    window_label: order.window_label ?? "",
    notes: order.notes ?? "",
    assignments: order.assignments.length
      ? order.assignments.map((row) => ({
        lorry_id: String(row.lorry_id),
        cargo_note: row.cargo_note ?? "",
        fuel_litres: row.fuel_litres != null ? String(row.fuel_litres) : "",
        fuel_price: row.fuel_price != null ? String(row.fuel_price) : "",
        fuel_is_lump: row.fuel_is_lump,
        toll: row.toll ? String(row.toll) : "",
        other_cost: row.other_cost ? String(row.other_cost) : "",
        crew: row.crew.length
          ? row.crew.map((member) => ({ employee_id: String(member.employee_id), role: member.role, charge: member.charge ? String(member.charge) : "" }))
          : [emptyCrew("driver")],
      }))
      : [blank],
  };
}

export function payloadFromDraft(draft: OrderDraft, status: string) {
  const km = moneyNumber(draft.distance_km);
  return {
    customer_name: draft.customer_name,
    customer_phone: draft.customer_phone,
    customer_address: draft.customer_address || null,
    pickup_name: draft.pickup_name,
    pickup_address: draft.pickup_address || null,
    pickup_contact: draft.pickup_contact || null,
    drop_name: draft.drop_name,
    drop_address: draft.drop_address || null,
    drop_contact: draft.drop_contact || null,
    distance_km: km,
    rate_per_km: moneyNumber(draft.rate_per_km),
    band_key: draft.band_key || null,
    bill_return: draft.bill_return,
    count_return_fuel: draft.count_return_fuel,
    loading_charge: moneyNumber(draft.loading_charge),
    unloading_charge: moneyNumber(draft.unloading_charge),
    waiting_charge: moneyNumber(draft.waiting_charge),
    extra_lorry_charge: moneyNumber(draft.extra_lorry_charge),
    scheduled_on: draft.scheduled_on || null,
    window_label: draft.window_label || null,
    notes: draft.notes || null,
    status,
    stops: draft.stop_name.trim() ? [{ name: draft.stop_name.trim() }] : [],
    cargo: draft.cargo_description.trim()
      ? [{ description: draft.cargo_description.trim(), pieces: moneyNumber(draft.cargo_pieces), weight_ton: moneyNumber(draft.cargo_weight) }]
      : [],
    assignments: draft.assignments
      .filter((row) => row.lorry_id)
      .map((row) => ({
        lorry_id: Number(row.lorry_id),
        cargo_note: row.cargo_note || null,
        fuel_litres: row.fuel_is_lump ? null : (row.fuel_litres === "" ? null : moneyNumber(row.fuel_litres)),
        fuel_price: row.fuel_is_lump ? null : (row.fuel_price === "" ? null : moneyNumber(row.fuel_price)),
        fuel_is_lump: row.fuel_is_lump,
        toll: moneyNumber(row.toll),
        other_cost: moneyNumber(row.other_cost),
        crew: row.crew
          .filter((member) => member.employee_id)
          .map((member) => ({
            employee_id: Number(member.employee_id),
            role: member.role,
            charge: moneyNumber(member.charge),
          })),
      })),
  };
}

export function DeliveryOrderForm({
  bands,
  lorries,
  crew,
  initial,
  saving,
  error,
  showConfirm,
  orderId,
  onSave,
}: {
  bands: RateBand[];
  lorries: Lorry[];
  crew: EmployeeOption[];
  initial?: OrderDraft;
  saving: boolean;
  error: string;
  showConfirm: boolean;
  orderId?: number;
  onSave: (draft: OrderDraft, status: "draft" | "keep") => void;
}) {
  const [draft, setDraft] = useState<OrderDraft>(initial ?? emptyDraft());
  const [yard, setYard] = useState<Lorry[]>(lorries);
  const [rateTouched, setRateTouched] = useState(Boolean(initial?.rate_per_km));

  useEffect(() => {
    if (!draft.scheduled_on) return;
    const params = new URLSearchParams({ on: draft.scheduled_on });
    if (orderId) params.set("except", String(orderId));
    api<{ data: Lorry[] }>(`/delivery/lorries?${params.toString()}`)
      .then((result) => setYard(result.data))
      .catch(() => setYard(lorries));
  }, [draft.scheduled_on, lorries, orderId]);

  function set<K extends keyof OrderDraft>(key: K, value: OrderDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function applyKm(raw: string, fromSlider = false) {
    const km = moneyNumber(raw);
    const band = bandFor(km, bands);
    setDraft((current) => ({
      ...current,
      distance_km: raw,
      band_key: band?.key ?? current.band_key,
      rate_per_km: !rateTouched && band ? String(moneyNumber(band.rate_per_km)) : current.rate_per_km,
    }));
    if (fromSlider && !rateTouched && band) {
      setDraft((current) => ({ ...current, rate_per_km: String(moneyNumber(band.rate_per_km)) }));
    }
  }

  const km = moneyNumber(draft.distance_km);
  const active = bands.find((band) => band.key === draft.band_key) ?? bandFor(km, bands);
  const minimum = moneyNumber(active?.minimum_charge);
  const freight = freightOf(km, moneyNumber(draft.rate_per_km), draft.bill_return, minimum);
  const customerTotal = freight
    + moneyNumber(draft.loading_charge)
    + moneyNumber(draft.unloading_charge)
    + moneyNumber(draft.waiting_charge)
    + moneyNumber(draft.extra_lorry_charge);

  const slider = useMemo(() => {
    if (!active) return { left: 0 };
    const span = Math.max(1, Number(active.max_km) - Number(active.min_km));
    const clamped = Math.min(Number(active.max_km), Math.max(Number(active.min_km), km));
    return { left: ((clamped - Number(active.min_km)) / span) * 100 };
  }, [active, km]);

  function updateAssignment(index: number, patch: Partial<AssignmentDraft>) {
    setDraft((current) => ({
      ...current,
      assignments: current.assignments.map((row, i) => i === index ? { ...row, ...patch } : row),
    }));
  }

  function submit(event: FormEvent, status: "draft" | "keep") {
    event.preventDefault();
    onSave(draft, status);
  }

  return (
    <form className="space-y-4" onSubmit={(event) => submit(event, showConfirm ? "draft" : "keep")}>
      <div className="grid gap-4 xl:grid-cols-[280px_minmax(0,1fr)_220px]">
        <Panel className="space-y-3 p-4">
          <Field label="Customer"><input required value={draft.customer_name} onChange={(event) => set("customer_name", event.target.value)} className={inputClass} /></Field>
          <Field label="Phone"><input required value={draft.customer_phone} onChange={(event) => set("customer_phone", event.target.value)} className={inputClass} /></Field>
          <Field label="Pickup"><input required value={draft.pickup_name} onChange={(event) => set("pickup_name", event.target.value)} className={inputClass} /></Field>
          <Field label="Pickup address"><input value={draft.pickup_address} onChange={(event) => set("pickup_address", event.target.value)} className={inputClass} /></Field>
          <Field label="Drop"><input required value={draft.drop_name} onChange={(event) => set("drop_name", event.target.value)} className={inputClass} /></Field>
          <Field label="Drop address"><input value={draft.drop_address} onChange={(event) => set("drop_address", event.target.value)} className={inputClass} /></Field>
          <Field label="Stop on the way"><input value={draft.stop_name} onChange={(event) => set("stop_name", event.target.value)} placeholder="None" className={inputClass} /></Field>
          <Field label="Cargo"><input value={draft.cargo_description} onChange={(event) => set("cargo_description", event.target.value)} className={inputClass} /></Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Pieces"><input value={draft.cargo_pieces} onChange={(event) => set("cargo_pieces", event.target.value)} className={inputClass} /></Field>
            <Field label="Tons"><input value={draft.cargo_weight} onChange={(event) => set("cargo_weight", event.target.value)} className={inputClass} /></Field>
          </div>
          <Field label="Date"><input type="date" value={draft.scheduled_on} onChange={(event) => set("scheduled_on", event.target.value)} className={inputClass} /></Field>
          <Field label="Window"><input value={draft.window_label} onChange={(event) => set("window_label", event.target.value)} placeholder="By noon" className={inputClass} /></Field>
        </Panel>

        <Panel className="p-4">
          <p className="text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">Distance</p>
          <h2 className="font-display text-2xl font-semibold uppercase">Range panel</h2>
          <p className="mt-1 text-xs text-[#6f746e]">Typed kilometres win over the slider. The band fills the rate until you type over it.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-4">
            {bands.map((band) => {
              const on = (active?.key ?? "") === band.key;
              return (
                <div key={band.key} className={`border p-2 text-left ${on ? "border-[#20221f] bg-[#20221f] text-white" : "border-[#d7d3c8] bg-white"}`}>
                  <button
                    type="button"
                    onClick={() => {
                      set("band_key", band.key);
                      if (!rateTouched) set("rate_per_km", String(moneyNumber(band.rate_per_km)));
                    }}
                    className="w-full text-left"
                  >
                    <p className="font-display text-sm font-semibold uppercase">{band.name}</p>
                    <p className={`text-[10px] ${on ? "text-white/70" : "text-[#6f746e]"}`}>{band.min_km}–{band.max_km} km</p>
                    <p className="mt-1 text-xs font-bold">Rs {moneyNumber(band.rate_per_km)}</p>
                  </button>
                  {on && (
                    <div className="mt-3">
                      <div className="relative h-1 bg-white/25">
                        <i className="absolute inset-y-0 left-0 bg-[#f5c842]" style={{ width: `${slider.left}%` }} />
                        <i className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 border-2 border-[#f5c842] bg-white" style={{ left: `${slider.left}%` }} />
                      </div>
                      <input
                        type="range"
                        min={band.min_km}
                        max={band.max_km}
                        value={Math.min(Number(band.max_km), Math.max(Number(band.min_km), km || Number(band.min_km)))}
                        onChange={(event) => applyKm(event.target.value, true)}
                        className="mt-2 w-full"
                      />
                      <div className="flex justify-between text-[10px] text-white/60">
                        <span>{band.min_km}</span>
                        <span>{band.max_km}</span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            <Field label="Kilometres"><input value={draft.distance_km} onChange={(event) => applyKm(event.target.value)} className={inputClass} /></Field>
            <Field label="Charge per km">
              <input value={draft.rate_per_km} onChange={(event) => { setRateTouched(true); set("rate_per_km", event.target.value); }} className={inputClass} />
            </Field>
            <Field label="Freight"><input readOnly value={freight ? freight.toLocaleString("en-LK") : ""} className={inputClass} /></Field>
          </div>
          <div className="mt-3 flex flex-wrap gap-4 text-xs">
            <label className="flex items-center gap-2"><input type="checkbox" checked={draft.count_return_fuel} onChange={(event) => set("count_return_fuel", event.target.checked)} /> Count the return in fuel</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={draft.bill_return} onChange={(event) => set("bill_return", event.target.checked)} /> Bill the return kilometres</label>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-4">
            <Field label="Loading"><input value={draft.loading_charge} onChange={(event) => set("loading_charge", event.target.value)} className={inputClass} /></Field>
            <Field label="Unloading"><input value={draft.unloading_charge} onChange={(event) => set("unloading_charge", event.target.value)} className={inputClass} /></Field>
            <Field label="Waiting"><input value={draft.waiting_charge} onChange={(event) => set("waiting_charge", event.target.value)} className={inputClass} /></Field>
            <Field label="Extra lorry"><input value={draft.extra_lorry_charge} onChange={(event) => set("extra_lorry_charge", event.target.value)} className={inputClass} /></Field>
          </div>
          {minimum > 0 && <p className="mt-2 text-xs text-[#6f746e]">This band has a minimum charge of {money(minimum)}.</p>}
        </Panel>

        <Panel className="flex flex-col bg-[#20221f] p-4 text-white">
          <p className="text-[10px] font-bold uppercase tracking-wide text-[#f5c842]">Customer, so far</p>
          <p className="mt-2 font-display text-3xl font-semibold uppercase">{money(customerTotal)}</p>
          <div className="mt-3 space-y-1 text-xs text-white/80">
            <Row label="Freight" value={freight} />
            <Row label="Loading" value={moneyNumber(draft.loading_charge)} />
            <Row label="Unloading" value={moneyNumber(draft.unloading_charge)} />
            <Row label="Waiting" value={moneyNumber(draft.waiting_charge)} />
            <Row label="Extra lorry" value={moneyNumber(draft.extra_lorry_charge)} />
          </div>
          <p className="mt-auto pt-4 text-[11px] text-white/60">Trip cost and margin appear once a driver charge or fuel figure is saved.</p>
        </Panel>
      </div>

      <Panel className="space-y-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold uppercase">Lorries on this order</h2>
            <p className="text-xs text-[#6f746e]">Assign a lorry and this draft becomes accepted. Leave the lorry empty and it stays a draft. Add a driver, then a helper and a charge for each extra person.</p>
          </div>
          <button
            type="button"
            className="text-xs font-bold text-[#167c73]"
            onClick={() => setDraft((current) => ({
              ...current,
              assignments: [...current.assignments, { lorry_id: "", cargo_note: "", fuel_litres: "", fuel_price: "", fuel_is_lump: false, toll: "", other_cost: "", crew: [emptyCrew("driver")] }],
            }))}
          >
            + Add another lorry
          </button>
        </div>
        {yard.length > 0 && yard.every((item) => item.status === "maintenance" || item.busy_order) && (
          <p className="text-xs text-[#b84837]">Every lorry is held on {draft.scheduled_on}. Choose another date and the free ones can be selected.</p>
        )}
        {draft.assignments.map((row, index) => {
          const lorry = yard.find((item) => String(item.id) === row.lorry_id);
          const suggested = suggestLitres(km, lorry?.km_per_litre, draft.count_return_fuel);
          return (
            <div key={index} className="border border-[#e2ded4] p-3">
              <div className="grid gap-2 md:grid-cols-[1.4fr_1fr_auto]">
                <Field label="Lorry">
                  <select value={row.lorry_id} onChange={(event) => updateAssignment(index, { lorry_id: event.target.value })} className={inputClass}>
                    <option value="">Choose a lorry</option>
                    {yard.map((item) => (
                      <option key={item.id} value={item.id} disabled={item.status === "maintenance" || Boolean(item.busy_order)}>
                        {item.plate} · {BODY_LABEL[item.body] ?? item.body}
                        {item.status === "maintenance" ? " · maintenance" : item.busy_order ? ` · busy ${item.busy_order.number}` : " · free"}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Load on this lorry"><input value={row.cargo_note} onChange={(event) => updateAssignment(index, { cargo_note: event.target.value })} className={inputClass} /></Field>
                {draft.assignments.length > 1 && (
                  <button type="button" className="self-end text-xs font-bold text-[#b84837]" onClick={() => setDraft((current) => ({ ...current, assignments: current.assignments.filter((_, i) => i !== index) }))}>Remove</button>
                )}
              </div>
              <div className="mt-3 space-y-2">
                {row.crew.map((member, crewIndex) => (
                  <div key={crewIndex} className="grid gap-2 sm:grid-cols-[90px_1fr_120px_auto]">
                    <p className="self-center text-[10px] font-bold uppercase text-[#6f746e]">{member.role}</p>
                    <select
                      value={member.employee_id}
                      onChange={(event) => updateAssignment(index, { crew: row.crew.map((line, i) => i === crewIndex ? { ...line, employee_id: event.target.value } : line) })}
                      className={inputClass}
                    >
                      <option value="">{member.role === "driver" ? "Choose a driver" : "Choose a helper"}</option>
                      {crew.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                    </select>
                    <input value={member.charge} onChange={(event) => updateAssignment(index, { crew: row.crew.map((line, i) => i === crewIndex ? { ...line, charge: event.target.value } : line) })} placeholder="Charge" className={inputClass} />
                    {member.role === "helper" && (
                      <button type="button" className="text-xs font-bold text-[#b84837]" onClick={() => updateAssignment(index, { crew: row.crew.filter((_, i) => i !== crewIndex) })}>Remove</button>
                    )}
                  </div>
                ))}
                <button type="button" className="text-xs font-bold text-[#167c73]" onClick={() => updateAssignment(index, { crew: [...row.crew, emptyCrew("helper")] })}>+ Add helper and a charge</button>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-4">
                <Field label="Fuel litres"><input value={row.fuel_litres} onChange={(event) => updateAssignment(index, { fuel_litres: event.target.value, fuel_is_lump: false })} className={inputClass} /></Field>
                <Field label="Price per litre"><input value={row.fuel_price} onChange={(event) => updateAssignment(index, { fuel_price: event.target.value, fuel_is_lump: false })} className={inputClass} /></Field>
                <Field label="Toll"><input value={row.toll} onChange={(event) => updateAssignment(index, { toll: event.target.value })} className={inputClass} /></Field>
                <Field label="Other"><input value={row.other_cost} onChange={(event) => updateAssignment(index, { other_cost: event.target.value })} className={inputClass} /></Field>
              </div>
              {suggested != null && <p className="mt-2 text-xs text-[#6f746e]">Suggested {suggested} L for this lorry{draft.count_return_fuel ? ", including the return" : ""}. It is saved only when you type the litres and the price.</p>}
            </div>
          );
        })}
      </Panel>

      {error && <ErrorMessage message={error} />}
      <div className="flex flex-wrap gap-2">
        <button disabled={saving} className={buttonClass} type="submit">{saving ? "Saving..." : showConfirm ? "Save draft" : "Save order"}</button>
      </div>
    </form>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">{label}<span className="mt-1 block font-normal normal-case tracking-normal text-[#20221f]">{children}</span></label>;
}

function Row({ label, value }: { label: string; value: number }) {
  return <div className="flex justify-between border-b border-white/10 py-1"><span>{label}</span><span>{money(value)}</span></div>;
}
