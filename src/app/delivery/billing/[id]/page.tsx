"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { DELIVERY_MONTHS, DeliveryMonthSheetView, type DeliveryMonthSheetData, type DeliveryVehicleSheet } from "@/components/delivery-month-sheet";
import { ErrorMessage, PageState, buttonClass, inputClass } from "@/components/ui";
import { api, money } from "@/lib/api";

type VehicleBill = DeliveryVehicleSheet & {
  bill?: { id: number; bill_number: string; status: string; amount_paid: string | number; balance_due: string | number } | null;
};

type CompanySheet = DeliveryMonthSheetData & {
  vehicles: VehicleBill[];
};

export default function DeliveryCompanyLorriesPage() {
  const params = useParams<{ id: string }>();
  const search = useSearchParams();
  const now = new Date();
  const [year, setYear] = useState(Number(search.get("year")) || now.getFullYear());
  const [month, setMonth] = useState(Number(search.get("month")) || now.getMonth() + 1);
  const [sheet, setSheet] = useState<CompanySheet | null>(null);
  const [error, setError] = useState("");

  async function load() {
    const next = await api<CompanySheet>(`/delivery/billing/${params.id}?year=${year}&month=${month}`);
    if (next.totals.trips > 0 && next.vehicles.some((vehicle) => !vehicle.bill)) {
      await api(`/delivery/billing/${params.id}`, {
        method: "POST",
        body: JSON.stringify({ year, month }),
      });
      setSheet(await api<CompanySheet>(`/delivery/billing/${params.id}?year=${year}&month=${month}`));
      return;
    }
    setSheet(next);
  }

  useEffect(() => {
    setSheet(null);
    setError("");
    load().catch((caught) => setError(caught instanceof Error ? caught.message : "Unable to load this company."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id, year, month]);

  return (
    <AppShell title={sheet?.customer.name ?? "Company payments"} eyebrow={DELIVERY_MONTHS[month - 1]}>
      <div className="mb-4 flex flex-wrap items-end gap-2">
        <select value={month} onChange={(event) => setMonth(Number(event.target.value))} className={inputClass}>
          {DELIVERY_MONTHS.map((name, index) => <option key={name} value={index + 1}>{name}</option>)}
        </select>
        <input type="number" value={year} onChange={(event) => setYear(Number(event.target.value))} className={`${inputClass} w-28`} />
        <Link href="/delivery/billing" className="ml-auto text-xs font-bold text-[#167c73]">All companies</Link>
      </div>
      <p className="mb-4 text-sm text-[#6f746e]">Each lorry has its own monthly bill. Open a lorry bill to print, discount, or collect payment.</p>
      {error && <div className="mb-4"><ErrorMessage message={error} /></div>}
      {!sheet && !error ? <PageState message="Loading lorry bills..." /> : sheet && (
        <div className="space-y-4">
          <section className="border border-[#d7d3c8] bg-white p-4">
            <p className="text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">Company payments</p>
            <h2 className="font-display text-3xl font-semibold uppercase">{sheet.customer.name}</h2>
            <p className="mt-1 text-sm">{DELIVERY_MONTHS[month - 1]} {year}{sheet.customer.phone ? ` · ${sheet.customer.phone}` : ""}</p>
            <p className="mt-2 text-sm">{sheet.vehicles.length} lorries · {sheet.totals.trips} trips · {money(sheet.totals.amount)}</p>
          </section>

          {sheet.vehicles.length === 0 && (
            <p className="border border-[#e2ded4] bg-white p-4 text-sm text-[#6f746e]">No completed trips for this company in this month.</p>
          )}

          {sheet.vehicles.map((vehicle) => (
            <section key={vehicle.lorry_id} className="border border-[#d7d3c8] bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e2ded4] px-3 py-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">Lorry bill</p>
                  <h3 className="font-display text-2xl font-semibold uppercase">{vehicle.plate}</h3>
                  <p className="text-sm">
                    {vehicle.bill
                      ? `${vehicle.bill.bill_number} · ${vehicle.bill.status.replaceAll("_", " ")} · due ${money(vehicle.bill.balance_due)}`
                      : "Bill not opened"}
                  </p>
                </div>
                <Link href={`/delivery/billing/${params.id}/${vehicle.lorry_id}?year=${year}&month=${month}`} className={buttonClass}>
                  Open bill
                </Link>
              </div>
              <div className="p-3">
                <DeliveryMonthSheetView
                  sheet={{ ...sheet, vehicles: [vehicle], totals: vehicle.totals }}
                  showVehicleTitle={false}
                  showMonthTotal={false}
                />
              </div>
            </section>
          ))}
        </div>
      )}
    </AppShell>
  );
}
