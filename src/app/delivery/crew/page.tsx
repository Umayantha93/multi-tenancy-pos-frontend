"use client";

import { FormEvent, useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { ErrorMessage, PageState, Panel, buttonClass, inputClass } from "@/components/ui";
import { api, mediaUrl } from "@/lib/api";

type Person = {
  id: number;
  name: string;
  phone?: string | null;
  address?: string | null;
  position?: string | null;
  license_url?: string | null;
};

export default function CrewPage() {
  const [people, setPeople] = useState<Person[] | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [position, setPosition] = useState("Driver");
  const [license, setLicense] = useState<File | null>(null);

  async function load() {
    const result = await api<{ data: Person[] }>("/employees?active_only=1&per_page=100");
    setPeople(result.data);
  }

  useEffect(() => {
    load().catch((caught) => setError(caught instanceof Error ? caught.message : "Unable to load the crew."));
  }, []);

  async function add(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const saved = await api<Person>("/employees", {
        method: "POST",
        body: JSON.stringify({
          name,
          phone,
          address,
          position,
        }),
      });
      if (license) {
        const body = new FormData();
        body.append("license", license);
        await api(`/employees/${saved.id}/license`, { method: "POST", body });
      }
      setName("");
      setPhone("");
      setAddress("");
      setLicense(null);
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to add this person.");
    } finally {
      setSaving(false);
    }
  }

  const drivers = (people ?? []).filter((person) => (person.position ?? "").toLowerCase() === "driver");
  const helpers = (people ?? []).filter((person) => (person.position ?? "").toLowerCase() !== "driver");

  return (
    <AppShell title="Crew" eyebrow="Dispatch">
      {error && <ErrorMessage message={error} />}
      <form onSubmit={add} className="mb-4 grid gap-2 border border-[#d7d3c8] bg-[#fbfaf6] p-3 md:grid-cols-2">
        <input required value={name} onChange={(event) => setName(event.target.value)} placeholder="Name" className={inputClass} />
        <input required value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="Phone number" className={inputClass} />
        <input required value={address} onChange={(event) => setAddress(event.target.value)} placeholder="Address" className={`${inputClass} md:col-span-2`} />
        <select value={position} onChange={(event) => setPosition(event.target.value)} className={inputClass}>
          <option>Driver</option>
          <option>Helper</option>
        </select>
        <label className="block text-xs font-bold uppercase text-[#6f746e]">
          Driver license copy
          <input required type="file" accept="image/*,.pdf" onChange={(event) => setLicense(event.target.files?.[0] ?? null)} className={`${inputClass} mt-1`} />
        </label>
        <button disabled={saving} className={`${buttonClass} md:col-span-2`} type="submit">{saving ? "Saving..." : "Add"}</button>
      </form>
      {!people && !error ? <PageState message="Loading the crew..." /> : people && (
        <div className="grid gap-4 md:grid-cols-2">
          <Roster title="Drivers" people={drivers} empty="No drivers yet." />
          <Roster title="Helpers" people={helpers} empty="No helpers yet." />
        </div>
      )}
    </AppShell>
  );
}

function Roster({ title, people, empty }: { title: string; people: Person[]; empty: string }) {
  return (
    <Panel className="p-4">
      <h2 className="font-display text-xl font-semibold uppercase">{title}</h2>
      {people.length === 0 ? <p className="mt-3 text-sm text-[#6f746e]">{empty}</p> : (
        <ul className="mt-3 divide-y divide-[#e2ded4]">
          {people.map((person) => (
            <li key={person.id} className="py-2 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="font-semibold">{person.name}</span>
                <span className="text-[10px] font-bold uppercase text-[#6f746e]">{person.position || "Crew"}</span>
              </div>
              <p className="text-[#6f746e]">{person.phone || "No phone"}{person.address ? ` · ${person.address}` : ""}</p>
              {mediaUrl(person.license_url) ? (
                <a href={mediaUrl(person.license_url) ?? ""} target="_blank" rel="noreferrer" className="text-xs font-bold text-[#167c73]">License copy</a>
              ) : (
                <p className="text-xs text-[#6f746e]">No license copy yet</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
