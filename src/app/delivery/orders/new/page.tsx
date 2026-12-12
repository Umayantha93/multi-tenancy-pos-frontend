"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { DeliveryOrderForm, emptyDraft, payloadFromDraft, type OrderDraft } from "@/components/delivery-order-form";
import { ErrorMessage, PageState } from "@/components/ui";
import { api } from "@/lib/api";
import { Lorry, RateBand } from "@/lib/delivery";
import { useLocale } from "@/lib/locale";

export default function NewDeliveryOrderPage() {
  const router = useRouter();
  const { locale } = useLocale();
  const both = locale === "si";
  const [bands, setBands] = useState<RateBand[]>([]);
  const [lorries, setLorries] = useState<Lorry[]>([]);
  const [crew, setCrew] = useState<Array<{ id: number; name: string; position?: string | null }>>([]);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const day = new Date().toISOString().slice(0, 10);
    Promise.all([
      api<{ data: RateBand[] }>("/delivery/rates"),
      api<{ data: Lorry[] }>(`/delivery/lorries?on=${day}`),
      api<{ data: Array<{ id: number; name: string; position?: string | null }> }>("/employees/options"),
    ]).then(([rates, yard, people]) => {
      setBands(rates.data);
      setLorries(yard.data);
      setCrew(people.data);
      setReady(true);
    }).catch((caught) => setError(caught instanceof Error ? caught.message : "Unable to open a new order."));
  }, []);

  async function save(draft: OrderDraft) {
    setSaving(true);
    setError("");
    try {
      const order = await api<{ id: number }>("/delivery/orders", {
        method: "POST",
        body: JSON.stringify(payloadFromDraft(draft, "draft")),
      });
      router.push(`/delivery/orders/${order.id}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save the order.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell title={both ? "New order / නව ඇණවුම" : "New order"} eyebrow={both ? "Draft / කටු සටහන" : "Draft"}>
      {error && !ready && <ErrorMessage message={error} />}
      {!ready && !error ? <PageState message={both ? "Loading the rate card... / ගාස්තු පත්‍රය පූරණය වෙමින්..." : "Loading the rate card..."} /> : ready && (
        <DeliveryOrderForm bands={bands} lorries={lorries} crew={crew} initial={emptyDraft()} saving={saving} error={error} showConfirm onSave={save} />
      )}
    </AppShell>
  );
}
