"use client";

import { FormEvent, useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { ErrorMessage, PageState, Panel, buttonClass, inputClass } from "@/components/ui";
import { api } from "@/lib/api";
import { BODY_LABEL, Lorry, TRUNK_LENGTHS, trunkLabel } from "@/lib/delivery";

const BODIES = ["box", "open", "heavy", "city"] as const;

export default function LorriesPage() {
  const [lorries, setLorries] = useState<Lorry[] | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [plate, setPlate] = useState("");
  const [body, setBody] = useState<(typeof BODIES)[number]>("box");
  const [trunk, setTrunk] = useState("");
  const [capacity, setCapacity] = useState("");
  const [kmPerLitre, setKmPerLitre] = useState("");
  const [ratePerKm, setRatePerKm] = useState("");
  const [rateDrafts, setRateDrafts] = useState<Record<number, string>>({});
  const [trunkDrafts, setTrunkDrafts] = useState<Record<number, string>>({});

  async function load() {
    const result = await api<{ data: Lorry[] }>("/delivery/lorries");
    setLorries(result.data);
    setRateDrafts(Object.fromEntries(result.data.map((lorry) => [lorry.id, lorry.rate_per_km ? String(lorry.rate_per_km) : ""])));
    setTrunkDrafts(Object.fromEntries(result.data.map((lorry) => [lorry.id, lorry.trunk_ft ?? ""])));
  }

  useEffect(() => {
    load().catch((caught) => setError(caught instanceof Error ? caught.message : "Unable to load the yard."));
  }, []);

  async function add(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await api("/delivery/lorries", {
        method: "POST",
        body: JSON.stringify({
          plate,
          body,
          trunk_ft: trunk,
          capacity_ton: capacity === "" ? null : Number(capacity),
          km_per_litre: kmPerLitre === "" ? null : Number(kmPerLitre),
          rate_per_km: ratePerKm === "" ? 0 : Number(ratePerKm),
          status: "available",
        }),
      });
      setPlate("");
      setTrunk("");
      setCapacity("");
      setKmPerLitre("");
      setRatePerKm("");
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to add the lorry.");
    } finally {
      setSaving(false);
    }
  }

  async function saveTrunk(lorry: Lorry, trunkFt: string) {
    setTrunkDrafts((current) => ({ ...current, [lorry.id]: trunkFt }));
    if (!trunkFt) return;
    setError("");
    try {
      await api(`/delivery/lorries/${lorry.id}`, {
        method: "PUT",
        body: JSON.stringify({ plate: lorry.plate, body: lorry.body, trunk_ft: trunkFt }),
      });
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save the trunk length.");
    }
  }

  async function saveRate(lorry: Lorry) {
    setError("");
    try {
      await api(`/delivery/lorries/${lorry.id}`, {
        method: "PUT",
        body: JSON.stringify({
          plate: lorry.plate,
          body: lorry.body,
          rate_per_km: rateDrafts[lorry.id] === "" ? 0 : Number(rateDrafts[lorry.id]),
        }),
      });
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save the lorry rate.");
    }
  }

  async function setStatus(lorry: Lorry, status: string) {
    setError("");
    try {
      await api(`/delivery/lorries/${lorry.id}`, {
        method: "PUT",
        body: JSON.stringify({ plate: lorry.plate, body: lorry.body, status }),
      });
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to update the lorry.");
    }
  }

  return (
    <AppShell title="Lorries" eyebrow="Yard">
      {error && <ErrorMessage message={error} />}
      <form onSubmit={add} className="mb-4 grid gap-2 border border-[#d7d3c8] bg-[#fbfaf6] p-3 sm:grid-cols-2 lg:grid-cols-[1.1fr_0.7fr_0.9fr_0.5fr_0.6fr_0.6fr_auto]">
        <input required value={plate} onChange={(event) => setPlate(event.target.value)} placeholder="Plate" className={inputClass} />
        <select value={body} onChange={(event) => setBody(event.target.value as (typeof BODIES)[number])} className={inputClass}>
          {BODIES.map((item) => <option key={item} value={item}>{BODY_LABEL[item]}</option>)}
        </select>
        <select required value={trunk} onChange={(event) => setTrunk(event.target.value)} className={inputClass}>
          <option value="">Trunk length</option>
          {TRUNK_LENGTHS.map((length) => <option key={length} value={length}>{trunkLabel(length)}</option>)}
        </select>
        <input value={capacity} onChange={(event) => setCapacity(event.target.value)} placeholder="Tons" className={inputClass} />
        <input value={kmPerLitre} onChange={(event) => setKmPerLitre(event.target.value)} placeholder="Km / litre" className={inputClass} />
        <input value={ratePerKm} onChange={(event) => setRatePerKm(event.target.value)} placeholder="Rs / km" className={inputClass} />
        <button disabled={saving} className={buttonClass} type="submit">{saving ? "Saving..." : "Add lorry"}</button>
      </form>
      {!lorries && !error ? <PageState message="Loading the yard..." /> : lorries && (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {lorries.length === 0 && <p className="text-sm text-[#6f746e]">No lorries yet. Add a plate to put one in the yard.</p>}
          {lorries.map((lorry) => (
            <Panel key={lorry.id} className="p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="font-display text-2xl font-semibold uppercase">{lorry.plate}</p>
                <span className={`px-1.5 py-0.5 text-[10px] font-bold uppercase ${lorry.busy_order ? "bg-[#c2581c] text-white" : lorry.status === "maintenance" ? "bg-[#6f746e] text-white" : "bg-[#167c73] text-white"}`}>
                  {lorry.busy_order ? `Busy ${lorry.busy_order.number}` : lorry.status === "maintenance" ? "Maintenance" : "Free"}
                </span>
              </div>
              <p className="mt-1 text-sm text-[#6f746e]">{BODY_LABEL[lorry.body] ?? lorry.body}{lorry.trunk_ft ? ` · ${trunkLabel(lorry.trunk_ft)}` : ""}{lorry.capacity_ton ? ` · ${lorry.capacity_ton} ton` : ""}{lorry.km_per_litre ? ` · ${lorry.km_per_litre} km/L` : ""}</p>
              <label className="mt-3 block text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">
                Trunk
                <select
                  value={trunkDrafts[lorry.id] ?? ""}
                  onChange={(event) => saveTrunk(lorry, event.target.value)}
                  className={`${inputClass} mt-1`}
                >
                  <option value="">Length</option>
                  {TRUNK_LENGTHS.map((length) => <option key={length} value={length}>{trunkLabel(length)}</option>)}
                </select>
              </label>
              <form
                className="mt-3 flex items-end gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  saveRate(lorry);
                }}
              >
                <label className="block text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">
                  Rs / km
                  <input
                    value={rateDrafts[lorry.id] ?? ""}
                    onChange={(event) => setRateDrafts((current) => ({ ...current, [lorry.id]: event.target.value }))}
                    className={`${inputClass} mt-1 w-24`}
                  />
                </label>
                <button className={buttonClass} type="submit">Save rate</button>
              </form>
              <button
                type="button"
                className="mt-3 text-xs font-bold text-[#167c73]"
                onClick={() => setStatus(lorry, lorry.status === "maintenance" ? "available" : "maintenance")}
              >
                {lorry.status === "maintenance" ? "Mark available" : "Send to maintenance"}
              </button>
            </Panel>
          ))}
        </div>
      )}
    </AppShell>
  );
}
