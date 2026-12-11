"use client";

import { FormEvent, useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { ErrorMessage, PageState, Panel, buttonClass, inputClass } from "@/components/ui";
import { api } from "@/lib/api";

type Person = { id: number; name: string; position?: string | null };

export default function CrewPage() {
  const [people, setPeople] = useState<Person[] | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [nic, setNic] = useState("");
  const [phone, setPhone] = useState("");
  const [position, setPosition] = useState("Driver");

  async function load() {
    const result = await api<{ data: Person[] }>("/employees/options");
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
      await api("/employees", {
        method: "POST",
        body: JSON.stringify({
          name,
          nic,
          phone: phone || null,
          position,
          pay_type: "monthly",
          base_salary: 0,
        }),
      });
      setName("");
      setNic("");
      setPhone("");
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
      <form onSubmit={add} className="mb-4 grid gap-2 border border-[#d7d3c8] bg-[#fbfaf6] p-3 sm:grid-cols-[1.2fr_1fr_1fr_0.8fr_auto]">
        <input required value={name} onChange={(event) => setName(event.target.value)} placeholder="Name" className={inputClass} />
        <input required value={nic} onChange={(event) => setNic(event.target.value)} placeholder="NIC" className={inputClass} />
        <input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="Phone" className={inputClass} />
        <select value={position} onChange={(event) => setPosition(event.target.value)} className={inputClass}>
          <option>Driver</option>
          <option>Helper</option>
        </select>
        <button disabled={saving} className={buttonClass} type="submit">{saving ? "Saving..." : "Add"}</button>
      </form>
      {!people && !error ? <PageState message="Loading the crew..." /> : people && (
        <div className="grid gap-4 md:grid-cols-2">
          <Roster title="Drivers" people={drivers} empty="No drivers yet." />
          <Roster title="Helpers and staff" people={helpers} empty="No helpers yet." />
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
            <li key={person.id} className="flex items-center justify-between py-2 text-sm">
              <span className="font-semibold">{person.name}</span>
              <span className="text-[10px] font-bold uppercase text-[#6f746e]">{person.position || "Staff"}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
