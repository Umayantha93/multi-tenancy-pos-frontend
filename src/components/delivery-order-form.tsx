"use client";

import { FormEvent, ReactNode, useEffect, useMemo, useState } from "react";
import { ErrorMessage, Panel, buttonClass, inputClass } from "@/components/ui";
import { DeliveryOrder, Lorry, RateBand, bandFor, freightOf, moneyNumber, suggestLitres, BODY_LABEL } from "@/lib/delivery";
import { api, money } from "@/lib/api";
import { useLocale } from "@/lib/locale";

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
type Company = { id: number; name: string; phone?: string | null; address?: string | null };

const BAND_SI: Record<string, string> = {
  city: "නගරය",
  regional: "ප්‍රාදේශීය",
  outstation: "දුර ගමන",
  long_haul: "දිගු ගමන",
};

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
  const [companies, setCompanies] = useState<Company[]>([]);
  const [companyId, setCompanyId] = useState("");
  const [addingCompany, setAddingCompany] = useState(false);
  const [companySaving, setCompanySaving] = useState(false);
  const [companyError, setCompanyError] = useState("");
  const { locale } = useLocale();
  const bi = (en: string, si: string) => (locale === "si" ? `${en} / ${si}` : en);

  useEffect(() => {
    api<{ data: Company[] }>("/customers?per_page=100")
      .then((result) => setCompanies(result.data))
      .catch(() => setCompanies([]));
  }, []);

  useEffect(() => {
    if (companyId || !draft.customer_phone) return;
    const match = companies.find((company) => company.phone === draft.customer_phone);
    if (match) setCompanyId(String(match.id));
  }, [companies, companyId, draft.customer_phone]);

  function chooseCompany(id: string) {
    setCompanyId(id);
    const company = companies.find((item) => String(item.id) === id);
    if (!company) return;
    setDraft((current) => ({
      ...current,
      customer_name: company.name,
      customer_phone: company.phone ?? "",
      customer_address: company.address ?? "",
    }));
  }

  async function addCompany() {
    setCompanySaving(true);
    setCompanyError("");
    try {
      const created = await api<Company>("/customers", {
        method: "POST",
        body: JSON.stringify({
          name: draft.customer_name,
          phone: draft.customer_phone,
          address: draft.customer_address || null,
        }),
      });
      setCompanies((current) => [created, ...current.filter((item) => item.id !== created.id)]);
      setCompanyId(String(created.id));
      setAddingCompany(false);
    } catch (caught) {
      setCompanyError(caught instanceof Error ? caught.message : "Unable to add the company.");
    } finally {
      setCompanySaving(false);
    }
  }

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
          <Field label={bi("Company", "සමාගම")}>
            <select value={companyId} onChange={(event) => chooseCompany(event.target.value)} className={inputClass}>
              <option value="">{bi("Choose a company", "සමාගමක් තෝරන්න")}</option>
              {companies.map((company) => (
                <option key={company.id} value={company.id}>{company.name}{company.phone ? ` · ${company.phone}` : ""}</option>
              ))}
            </select>
          </Field>
          <button type="button" className="text-xs font-bold text-[#167c73]" onClick={() => setAddingCompany((open) => !open)}>
            {addingCompany ? bi("Close", "වසන්න") : `+ ${bi("Add company", "සමාගමක් එක් කරන්න")}`}
          </button>
          {(addingCompany || !companyId) && (
            <>
              <Field label={bi("Company name", "සමාගමේ නම")}><input required value={draft.customer_name} onChange={(event) => { setCompanyId(""); set("customer_name", event.target.value); }} className={inputClass} /></Field>
              <Field label={bi("Phone", "දුරකථනය")}><input required value={draft.customer_phone} onChange={(event) => { setCompanyId(""); set("customer_phone", event.target.value); }} className={inputClass} /></Field>
              <Field label={bi("Address", "ලිපිනය")}><input value={draft.customer_address} onChange={(event) => set("customer_address", event.target.value)} className={inputClass} /></Field>
              <button type="button" disabled={companySaving || !draft.customer_name || !draft.customer_phone} onClick={addCompany} className={buttonClass}>
                {companySaving ? bi("Saving...", "සුරකිමින්...") : bi("Save company", "සමාගම සුරකින්න")}
              </button>
              {companyError && <p className="text-xs text-[#b84837]">{companyError}</p>}
            </>
          )}
          {companyId && !addingCompany && (
            <p className="text-xs text-[#6f746e]">{draft.customer_phone}{draft.customer_address ? ` · ${draft.customer_address}` : ""}</p>
          )}
          <Field label={bi("Pickup", "ලබාගැනීම")}><input required value={draft.pickup_name} onChange={(event) => set("pickup_name", event.target.value)} className={inputClass} /></Field>
          <Field label={bi("Pickup address", "ලබාගැනීමේ ලිපිනය")}><input value={draft.pickup_address} onChange={(event) => set("pickup_address", event.target.value)} className={inputClass} /></Field>
          <Field label={bi("Drop", "භාරදීම")}><input required value={draft.drop_name} onChange={(event) => set("drop_name", event.target.value)} className={inputClass} /></Field>
          <Field label={bi("Drop address", "භාරදීමේ ලිපිනය")}><input value={draft.drop_address} onChange={(event) => set("drop_address", event.target.value)} className={inputClass} /></Field>
          <Field label={bi("Stop on the way", "මඟේ නැවතුම")}><input value={draft.stop_name} onChange={(event) => set("stop_name", event.target.value)} placeholder={bi("None", "නැත")} className={inputClass} /></Field>
          <Field label={bi("Cargo", "භාණ්ඩ")}><input value={draft.cargo_description} onChange={(event) => set("cargo_description", event.target.value)} className={inputClass} /></Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label={bi("Pieces", "කෑලි")}><input value={draft.cargo_pieces} onChange={(event) => set("cargo_pieces", event.target.value)} className={inputClass} /></Field>
            <Field label={bi("Tons", "ටොන්")}><input value={draft.cargo_weight} onChange={(event) => set("cargo_weight", event.target.value)} className={inputClass} /></Field>
          </div>
          <Field label={bi("Date", "දිනය")}><input type="date" value={draft.scheduled_on} onChange={(event) => set("scheduled_on", event.target.value)} className={inputClass} /></Field>
          <Field label={bi("Window", "වේලාව")}><input value={draft.window_label} onChange={(event) => set("window_label", event.target.value)} placeholder={bi("By noon", "දහවලට පෙර")} className={inputClass} /></Field>
        </Panel>

        <Panel className="p-4">
          <p className="text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">{bi("Distance", "දුර")}</p>
          <h2 className="font-display text-2xl font-semibold uppercase">{bi("Range panel", "පරාස පැනලය")}</h2>
          <p className="mt-1 text-xs text-[#6f746e]">
            {bi("Typed kilometres win over the slider. The band fills the rate until you type over it.", "ටයිප් කළ කිලෝමීටර් ස්ලයිඩරයට වඩා ගනී. ඔබ වෙනස් කරන තුරු පරාසය ගාස්තුව පුරවයි.")}
          </p>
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
                    <p className="font-display text-sm font-semibold uppercase">{BAND_SI[band.key] ? bi(band.name, BAND_SI[band.key]) : band.name}</p>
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
            <Field label={bi("Kilometres", "කිලෝමීටර්")}><input value={draft.distance_km} onChange={(event) => applyKm(event.target.value)} className={inputClass} /></Field>
            <Field label={bi("Charge per km", "කිලෝමීටරයක ගාස්තුව")}>
              <input value={draft.rate_per_km} onChange={(event) => { setRateTouched(true); set("rate_per_km", event.target.value); }} className={inputClass} />
            </Field>
            <Field label={bi("Freight", "ප්‍රවාහන ගාස්තුව")}><input readOnly value={freight ? freight.toLocaleString("en-LK") : ""} className={inputClass} /></Field>
          </div>
          <div className="mt-3 flex flex-wrap gap-4 text-xs">
            <label className="flex items-center gap-2"><input type="checkbox" checked={draft.count_return_fuel} onChange={(event) => set("count_return_fuel", event.target.checked)} /> {bi("Count the return in fuel", "ආපසු ඒම ඉන්ධනයට ගණන් කරන්න")}</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={draft.bill_return} onChange={(event) => set("bill_return", event.target.checked)} /> {bi("Bill the return kilometres", "ආපසු කිලෝමීටර් බිල් කරන්න")}</label>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-4">
            <Field label={bi("Loading", "පැටවීම")}><input value={draft.loading_charge} onChange={(event) => set("loading_charge", event.target.value)} className={inputClass} /></Field>
            <Field label={bi("Unloading", "බාගැනීම")}><input value={draft.unloading_charge} onChange={(event) => set("unloading_charge", event.target.value)} className={inputClass} /></Field>
            <Field label={bi("Waiting", "රැඳීම")}><input value={draft.waiting_charge} onChange={(event) => set("waiting_charge", event.target.value)} className={inputClass} /></Field>
            <Field label={bi("Extra lorry", "අමතර ලොරිය")}><input value={draft.extra_lorry_charge} onChange={(event) => set("extra_lorry_charge", event.target.value)} className={inputClass} /></Field>
          </div>
          {minimum > 0 && <p className="mt-2 text-xs text-[#6f746e]">{bi(`This band has a minimum charge of ${money(minimum)}.`, `මෙම පරාසයේ අවම ගාස්තුව ${money(minimum)}.`)}</p>}
        </Panel>

        <Panel className="flex flex-col bg-[#20221f] p-4 text-white">
          <p className="text-[10px] font-bold uppercase tracking-wide text-[#f5c842]">{bi("Company, so far", "සමාගම, මේ වන විට")}</p>
          <p className="mt-2 font-display text-3xl font-semibold uppercase">{money(customerTotal)}</p>
          <div className="mt-3 space-y-1 text-xs text-white/80">
            <Row label={bi("Freight", "ප්‍රවාහන ගාස්තුව")} value={freight} />
            <Row label={bi("Loading", "පැටවීම")} value={moneyNumber(draft.loading_charge)} />
            <Row label={bi("Unloading", "බාගැනීම")} value={moneyNumber(draft.unloading_charge)} />
            <Row label={bi("Waiting", "රැඳීම")} value={moneyNumber(draft.waiting_charge)} />
            <Row label={bi("Extra lorry", "අමතර ලොරිය")} value={moneyNumber(draft.extra_lorry_charge)} />
          </div>
          <p className="mt-auto pt-4 text-[11px] text-white/60">{bi("Trip cost and margin appear once a driver charge or fuel figure is saved.", "රියදුරු ගාස්තුව හෝ ඉන්ධන අගයක් සුරකින විට ගමන් වියදම සහ ලාභය පෙනේ.")}</p>
        </Panel>
      </div>

      <Panel className="space-y-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold uppercase">{bi("Lorries on this order", "මෙම ඇණවුමේ ලොරි")}</h2>
            <p className="text-xs text-[#6f746e]">{bi("Assign a lorry and this draft becomes accepted. Leave the lorry empty and it stays a draft. Add a driver, then a helper and a charge for each extra person.", "ලොරියක් ලබා දුන් විට මෙය පිළිගත් ඇණවුමක් වේ. ලොරිය හිස්ව තැබුවොත් කටු සටහනක් ලෙස පවතී. රියදුරෙකු එක් කර, එක් එක් අමතර පුද්ගලයාට සහායකයෙකු සහ ගාස්තුවක් එක් කරන්න.")}</p>
          </div>
          <button
            type="button"
            className="text-xs font-bold text-[#167c73]"
            onClick={() => setDraft((current) => ({
              ...current,
              assignments: [...current.assignments, { lorry_id: "", cargo_note: "", fuel_litres: "", fuel_price: "", fuel_is_lump: false, toll: "", other_cost: "", crew: [emptyCrew("driver")] }],
            }))}
          >
            + {bi("Add another lorry", "තව ලොරියක් එක් කරන්න")}
          </button>
        </div>
        {yard.length > 0 && yard.every((item) => item.status === "maintenance" || item.busy_order) && (
          <p className="text-xs text-[#b84837]">{bi(`Every lorry is held on ${draft.scheduled_on}. Choose another date and the free ones can be selected.`, `${draft.scheduled_on} දිනයේ සෑම ලොරියක්ම වෙන් කර ඇත. වෙන දිනයක් තෝරන්න.`)}</p>
        )}
        {draft.assignments.map((row, index) => {
          const lorry = yard.find((item) => String(item.id) === row.lorry_id);
          const suggested = suggestLitres(km, lorry?.km_per_litre, draft.count_return_fuel);
          return (
            <div key={index} className="border border-[#e2ded4] p-3">
              <div className="grid gap-2 md:grid-cols-[1.4fr_1fr_auto]">
                <Field label={bi("Lorry", "ලොරිය")}>
                  <select value={row.lorry_id} onChange={(event) => updateAssignment(index, { lorry_id: event.target.value })} className={inputClass}>
                    <option value="">{bi("Choose a lorry", "ලොරියක් තෝරන්න")}</option>
                    {yard.map((item) => (
                      <option key={item.id} value={item.id} disabled={item.status === "maintenance" || Boolean(item.busy_order)}>
                        {item.plate} · {BODY_LABEL[item.body] ?? item.body}
                        {item.status === "maintenance" ? ` · ${bi("maintenance", "අලුත්වැඩියාව")}` : item.busy_order ? ` · ${bi("busy", "කාර්යබහුල")} ${item.busy_order.number}` : ` · ${bi("free", "නිදහස්")}`}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label={bi("Load on this lorry", "මෙම ලොරියේ බර")}><input value={row.cargo_note} onChange={(event) => updateAssignment(index, { cargo_note: event.target.value })} className={inputClass} /></Field>
                {draft.assignments.length > 1 && (
                  <button type="button" className="self-end text-xs font-bold text-[#b84837]" onClick={() => setDraft((current) => ({ ...current, assignments: current.assignments.filter((_, i) => i !== index) }))}>{bi("Remove", "ඉවත් කරන්න")}</button>
                )}
              </div>
              <div className="mt-3 space-y-2">
                {row.crew.map((member, crewIndex) => (
                  <div key={crewIndex} className="grid gap-2 sm:grid-cols-[90px_1fr_120px_auto]">
                    <p className="self-center text-[10px] font-bold uppercase text-[#6f746e]">{member.role === "driver" ? bi("Driver", "රියදුරු") : bi("Helper", "සහායක")}</p>
                    <select
                      value={member.employee_id}
                      onChange={(event) => updateAssignment(index, { crew: row.crew.map((line, i) => i === crewIndex ? { ...line, employee_id: event.target.value } : line) })}
                      className={inputClass}
                    >
                      <option value="">{member.role === "driver" ? bi("Choose a driver", "රියදුරෙකු තෝරන්න") : bi("Choose a helper", "සහායකයෙකු තෝරන්න")}</option>
                      {crew.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                    </select>
                    <input value={member.charge} onChange={(event) => updateAssignment(index, { crew: row.crew.map((line, i) => i === crewIndex ? { ...line, charge: event.target.value } : line) })} placeholder={bi("Charge", "ගාස්තුව")} className={inputClass} />
                    {member.role === "helper" && (
                      <button type="button" className="text-xs font-bold text-[#b84837]" onClick={() => updateAssignment(index, { crew: row.crew.filter((_, i) => i !== crewIndex) })}>{bi("Remove", "ඉවත් කරන්න")}</button>
                    )}
                  </div>
                ))}
                <button type="button" className="text-xs font-bold text-[#167c73]" onClick={() => updateAssignment(index, { crew: [...row.crew, emptyCrew("helper")] })}>+ {bi("Add helper and a charge", "සහායකයෙකු සහ ගාස්තුවක් එක් කරන්න")}</button>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-4">
                <Field label={bi("Fuel litres", "ඉන්ධන ලීටර්")}><input value={row.fuel_litres} onChange={(event) => updateAssignment(index, { fuel_litres: event.target.value, fuel_is_lump: false })} className={inputClass} /></Field>
                <Field label={bi("Price per litre", "ලීටරයක මිල")}><input value={row.fuel_price} onChange={(event) => updateAssignment(index, { fuel_price: event.target.value, fuel_is_lump: false })} className={inputClass} /></Field>
                <Field label={bi("Toll", "මාර්ග ගාස්තුව")}><input value={row.toll} onChange={(event) => updateAssignment(index, { toll: event.target.value })} className={inputClass} /></Field>
                <Field label={bi("Other", "වෙනත්")}><input value={row.other_cost} onChange={(event) => updateAssignment(index, { other_cost: event.target.value })} className={inputClass} /></Field>
              </div>
              {suggested != null && <p className="mt-2 text-xs text-[#6f746e]">{bi(`Suggested ${suggested} L for this lorry${draft.count_return_fuel ? ", including the return" : ""}. It is saved only when you type the litres and the price.`, `මෙම ලොරියට යෝජිත ${suggested} L${draft.count_return_fuel ? ", ආපසු ඒම සමඟ" : ""}. ලීටර් සහ මිල ටයිප් කළ විට පමණක් සුරැකේ.`)}</p>}
            </div>
          );
        })}
      </Panel>

      {error && <ErrorMessage message={error} />}
      <div className="flex flex-wrap gap-2">
        <button disabled={saving} className={buttonClass} type="submit">{saving ? bi("Saving...", "සුරකිමින්...") : showConfirm ? bi("Save draft", "කටු සටහන සුරකින්න") : bi("Save order", "ඇණවුම සුරකින්න")}</button>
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
