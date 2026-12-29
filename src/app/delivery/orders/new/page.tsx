"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { DeliveryOrderForm, emptyDraft, payloadFromDraft, type OrderDraft } from "@/components/delivery-order-form";
import { ErrorMessage } from "@/components/ui";
import { api } from "@/lib/api";
import { useLocale } from "@/lib/locale";

export default function NewDeliveryOrderPage() {
  const router = useRouter();
  const { locale } = useLocale();
  const both = locale === "si";
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(draft: OrderDraft) {
    setSaving(true);
    setError("");
    try {
      const order = await api<{ id: number }>("/delivery/orders", {
        method: "POST",
        body: JSON.stringify(payloadFromDraft(draft, "pending")),
      });
      router.push(`/delivery/orders/${order.id}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save the order.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell title={both ? "New order / නව ඇණවුම" : "New order"} eyebrow={both ? "Order / ඇණවුම" : "Order"}>
      {error && <div className="mb-4"><ErrorMessage message={error} /></div>}
      <DeliveryOrderForm bands={[]} lorries={[]} crew={[]} initial={emptyDraft()} saving={saving} error="" showConfirm createOnly onSave={save} />
    </AppShell>
  );
}
