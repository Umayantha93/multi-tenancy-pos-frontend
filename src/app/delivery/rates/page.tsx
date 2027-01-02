"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { PageState } from "@/components/ui";

export default function RateCardPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/delivery/orders");
  }, [router]);

  return (
    <AppShell title="Orders" eyebrow="Dispatch">
      <PageState message="Opening orders..." />
    </AppShell>
  );
}
