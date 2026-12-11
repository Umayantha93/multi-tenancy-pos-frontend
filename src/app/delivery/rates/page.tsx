"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { ErrorMessage, PageState, Panel, buttonClass, inputClass } from "@/components/ui";
import { api } from "@/lib/api";
import { RateBand, moneyNumber } from "@/lib/delivery";

export default function RateCardPage() {
  const [bands, setBands] = useState<RateBand[] | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState<number | null>(null);

  useEffect(() => {
    api<{ data: RateBand[] }>("/delivery/rates")
      .then((result) => setBands(result.data))
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Unable to load the rate card."));
  }, []);

  function patch(id: number, key: "rate_per_km" | "minimum_charge", value: string) {
    setBands((current) => current?.map((band) => band.id === id ? { ...band, [key]: value } : band) ?? null);
  }

  async function save(band: RateBand) {
    setSaving(band.id);
    setError("");
    try {
      const next = await api<RateBand>(`/delivery/rates/${band.id}`, {
        method: "PUT",
        body: JSON.stringify({
          rate_per_km: moneyNumber(band.rate_per_km),
          minimum_charge: moneyNumber(band.minimum_charge),
        }),
      });
      setBands((current) => current?.map((row) => row.id === band.id ? next : row) ?? null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save this band.");
    } finally {
      setSaving(null);
    }
  }

  return (
    <AppShell title="Rate card" eyebrow="Dispatch">
      {error && <ErrorMessage message={error} />}
      {!bands && !error ? <PageState message="Loading bands..." /> : bands && (
        <div className="grid gap-3 md:grid-cols-2">
          {bands.map((band) => (
            <Panel key={band.id} className="space-y-3 p-4">
              <div>
                <h2 className="font-display text-2xl font-semibold uppercase">{band.name}</h2>
                <p className="text-xs text-[#6f746e]">{band.min_km}–{band.max_km} km</p>
              </div>
              <label className="block text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">
                Charge per km
                <input value={String(band.rate_per_km)} onChange={(event) => patch(band.id, "rate_per_km", event.target.value)} className={`${inputClass} mt-1`} />
              </label>
              <label className="block text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">
                Minimum charge
                <input value={String(band.minimum_charge)} onChange={(event) => patch(band.id, "minimum_charge", event.target.value)} className={`${inputClass} mt-1`} />
              </label>
              <button disabled={saving === band.id} type="button" onClick={() => save(band)} className={buttonClass}>{saving === band.id ? "Saving..." : "Save band"}</button>
            </Panel>
          ))}
        </div>
      )}
    </AppShell>
  );
}
