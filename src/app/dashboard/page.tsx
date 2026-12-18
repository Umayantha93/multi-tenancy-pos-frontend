"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Banknote, Boxes, CircleGauge, ClipboardPlus, ReceiptText, Search, ShoppingBag, TrendingUp, Wrench } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { ErrorMessage, PageState, Panel } from "@/components/ui";
import { api, currentFeatures, currentUser, money } from "@/lib/api";
import { jobSubjectLine, profileFor, usesCounterHome, usesStoreCounter } from "@/lib/business-profiles";
import { billStatusClass, billStatusLabel } from "@/lib/bill-stamp";
import { ShopFilter } from "@/components/branch-chip";

type Dashboard = {
  features: string[];
  business_type?: string;
  today_income: number | null;
  open_bills: number | null;
  open_vehicle_jobs?: number | null;
  open_appliance_jobs?: number | null;
  low_stock_parts: number | null;
  monthly_income: number | null;
  monthly_expenses: number | null;
  monthly_profit: number | null;
  recent_bills: Array<{ id: number; bill_number: string; status: string; balance_due: string; notes?: string | null; customer: { name: string }; vehicle?: { number_plate: string; asset_kind?: string | null; appliance_type?: string | null } | null }>;
  upcoming_bookings?: Array<{ id: number; scheduled_at: string; status: string; customer: { name: string }; package?: { name: string } | null }>;
  upcoming_job_bookings?: Array<{ id: number; starts_at: string; number_plate?: string | null; customer?: { name: string } | null; bay?: { name: string } | null }>;
  active_stays?: Array<{ id: number; check_in: string; check_out: string; status: string; customer: { name: string }; room: { name: string } }>;
};

export default function DashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");
  // Session/localStorage and locale dates are client-only — keep first paint matching SSR.
  const [sessionFeatures, setSessionFeatures] = useState<string[]>([]);
  const [sessionBusinessType, setSessionBusinessType] = useState<string | undefined>();
  const [eyebrow, setEyebrow] = useState("");
  const [shopFilter, setShopFilter] = useState("");

  useEffect(() => {
    setSessionFeatures(currentFeatures());
    setSessionBusinessType(currentUser()?.tenant?.business_type);
    setEyebrow(new Intl.DateTimeFormat("en-LK", { dateStyle: "full" }).format(new Date()));
    const params = shopFilter ? `?branch_id=${encodeURIComponent(shopFilter)}` : "";
    api<Dashboard>(`/dashboard${params}`).then(setData).catch((caught) => setError(caught.message));
  }, [shopFilter]);

  useEffect(() => {
    if ((data?.business_type ?? sessionBusinessType) === "delivery") {
      router.replace("/delivery");
    }
  }, [data?.business_type, router, sessionBusinessType]);

  const features = data?.features ?? sessionFeatures;
  const profile = useMemo(
    () => profileFor(data?.business_type ?? sessionBusinessType),
    [data?.business_type, sessionBusinessType],
  );
  const can = (feature: string) => features.includes(feature);
  const counterHome = usesCounterHome(profile.type, features);
  const metrics = data && !counterHome ? [
    can("billing") && ["Today's receipts", money(data.today_income ?? 0), Banknote, "#167c73"],
    can("billing") && data.open_vehicle_jobs != null && data.open_appliance_jobs != null && ["Open vehicle jobs", String(data.open_vehicle_jobs), ReceiptText, "#20221f"],
    can("billing") && data.open_vehicle_jobs != null && data.open_appliance_jobs != null && ["Open appliance jobs", String(data.open_appliance_jobs), Wrench, "#167c73"],
    can("billing") && data.open_vehicle_jobs == null && [profile.openBillsLabel, String(data.open_bills ?? 0), ReceiptText, "#20221f"],
    (can("parts_inventory") || can("product_catalog")) && [profile.type === "paint" ? "Low stock colours" : profile.type === "wholesale" ? "Low stock (under 50)" : "Low stock items", String(data.low_stock_parts ?? 0), Boxes, "#b84837"],
    can("balance_sheet") && ["Monthly profit", money(data.monthly_profit ?? 0), TrendingUp, (data.monthly_profit ?? 0) >= 0 ? "#167c73" : "#b84837"],
  ].filter(Boolean) as Array<[string, string, typeof Banknote, string]> : [];

  const cta = can(profile.primaryCta.feature) ? (
    <Link href={profile.primaryCta.href} className="flex h-8 items-center gap-2 bg-[#f5c842] px-2.5 text-[11px] font-semibold sm:px-4">
      <ClipboardPlus size={14} /><span className="hidden sm:inline">{profile.primaryCta.label}</span>
    </Link>
  ) : undefined;

  return <AppShell title="Business overview" eyebrow={eyebrow || undefined} action={cta}>
    {error && <ErrorMessage message={error} />}
    <ShopFilter value={shopFilter} onChange={setShopFilter} className="mb-5" />
    {!data && !error ? <PageState message="Loading your business dashboard..." /> : data && <>
      {counterHome && (
        <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {can("billing") && (
            <Link href="/pos" className="border border-[#d7d3c8] bg-white p-5 hover:border-[#167c73]">
              <ShoppingBag size={20} className="text-[#167c73]" />
              <p className="mt-6 font-display text-2xl font-semibold uppercase">New sale</p>
              <p className="mt-1 text-xs text-[#6f746e]">Scan IMEI or barcode at the counter</p>
            </Link>
          )}
          {can("repair_bills") && (
            <Link href="/repairs/new" className="border border-[#d7d3c8] bg-white p-5 hover:border-[#167c73]">
              <Wrench size={20} className="text-[#167c73]" />
              <p className="mt-6 font-display text-2xl font-semibold uppercase">New repair</p>
              <p className="mt-1 text-xs text-[#6f746e]">Open a repair bill for a device</p>
            </Link>
          )}
          {(can("serial_inventory") || can("warranties")) && (
            <Link href={can("serial_inventory") ? "/serials" : "/warranties"} className="border border-[#d7d3c8] bg-white p-5 hover:border-[#167c73]">
              <Search size={20} className="text-[#167c73]" />
              <p className="mt-6 font-display text-2xl font-semibold uppercase">IMEI / warranty lookup</p>
              <p className="mt-1 text-xs text-[#6f746e]">Find a unit, sale, or cover</p>
            </Link>
          )}
          {can("billing") && (
            <Link href="/bills" className="border border-[#d7d3c8] bg-white p-5 hover:border-[#167c73]">
              <Banknote size={20} className="text-[#167c73]" />
              <p className="mt-6 font-display text-2xl font-semibold uppercase">Today&apos;s cash</p>
              <p className="mt-3 font-display text-3xl font-semibold">{money(data.today_income ?? 0)}</p>
            </Link>
          )}
        </div>
      )}
      {metrics.length > 0 && (
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(([label, value, Icon, color]) => <Panel key={label} className="relative overflow-hidden p-5"><div className="mb-8 flex items-start justify-between"><p className="text-xs font-bold uppercase text-[#6f746e]">{label}</p><Icon size={20} style={{ color }} /></div><p className="font-display text-3xl font-semibold sm:text-4xl">{value}</p><span className="absolute bottom-0 left-0 h-1 w-16" style={{ background: color }} /></Panel>)}
      </div>
      )}
      <div className="mt-5 grid gap-5 xl:grid-cols-[1.5fr_0.75fr]">
        {can("billing") && <Panel><div className="flex items-center justify-between border-b border-[#d7d3c8] px-5 py-4"><div><h2 className="font-display text-2xl font-semibold uppercase">{profile.recentBillsTitle}</h2><p className="text-xs text-[#6f746e]">{profile.recentBillsHint}</p></div><Link href="/bills" className="text-[#167c73]" aria-label={`View all ${profile.billingLabel}`}><ArrowRight size={20} /></Link></div><div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left text-sm"><thead className="bg-[#eeece5] text-[10px] uppercase text-[#6f746e]"><tr><th className="px-5 py-3">Ref</th><th>Detail</th><th>Customer</th><th>Status</th><th className="pr-5 text-right">Due</th></tr></thead><tbody>{data.recent_bills.map((bill) => <tr key={bill.id} className="border-t border-[#e2ded4]"><td className="px-5 py-4 font-semibold">{bill.bill_number}</td><td>{usesStoreCounter(profile.type) ? (bill.notes || "—") : jobSubjectLine(bill.vehicle)}</td><td>{bill.customer?.name ?? "Walk-in"}</td><td><span className={`px-2 py-1 text-[10px] font-bold uppercase ${billStatusClass(bill.status)}`}>{billStatusLabel(bill.status)}</span></td><td className="pr-5 text-right font-semibold">{money(bill.balance_due)}</td></tr>)}</tbody></table>{data.recent_bills.length === 0 && <p className="p-8 text-center text-sm text-[#6f746e]">No {profile.billingLabel.toLowerCase()} yet.</p>}</div></Panel>}
        <div className="space-y-5">
          {can("job_bookings") && (
            <Panel className="p-5">
              <p className="text-xs font-bold uppercase text-[#6f746e]">Upcoming bays</p>
              <div className="mt-3 space-y-3 text-sm">
                {(data.upcoming_job_bookings ?? []).slice(0, 4).map((booking) => (
                  <Link key={booking.id} href="/bay-calendar" className="flex justify-between border-b border-[#e2ded4] pb-2 hover:text-[#167c73]">
                    <span className="font-semibold">{booking.number_plate ?? booking.customer?.name ?? "Booking"}{booking.bay?.name ? ` · ${booking.bay.name}` : ""}</span>
                    <span className="text-[#6f746e]">{booking.starts_at ? new Date(booking.starts_at.replace(" ", "T")).toLocaleString() : ""}</span>
                  </Link>
                ))}
                {(data.upcoming_job_bookings ?? []).length === 0 && <p className="text-[#6f746e]">No upcoming bay bookings.</p>}
              </div>
            </Panel>
          )}
          {can("photo_bookings") && (
            <Panel className="p-5">
              <p className="text-xs font-bold uppercase text-[#6f746e]">Upcoming sessions</p>
              <div className="mt-3 space-y-3 text-sm">
                {(data.upcoming_bookings ?? []).slice(0, 4).map((booking) => (
                  <Link key={booking.id} href={`/bookings/${booking.id}`} className="flex justify-between border-b border-[#e2ded4] pb-2 hover:text-[#167c73]">
                    <span className="font-semibold">{booking.customer.name}</span>
                    <span className="text-[#6f746e]">{booking.scheduled_at ? new Date(booking.scheduled_at).toLocaleString() : booking.status}</span>
                  </Link>
                ))}
                {(data.upcoming_bookings ?? []).length === 0 && <p className="text-[#6f746e]">No upcoming bookings.</p>}
              </div>
            </Panel>
          )}
          {can("cottage_stays") && (
            <Panel className="p-5">
              <p className="text-xs font-bold uppercase text-[#6f746e]">Active stays</p>
              <div className="mt-3 space-y-3 text-sm">
                {(data.active_stays ?? []).slice(0, 4).map((stay) => (
                  <Link key={stay.id} href={`/stays/${stay.id}`} className="flex justify-between border-b border-[#e2ded4] pb-2 hover:text-[#167c73]">
                    <span className="font-semibold">{stay.customer.name} · {stay.room.name}</span>
                    <span className="text-[#6f746e]">{stay.status.replace("_", " ")}</span>
                  </Link>
                ))}
                {(data.active_stays ?? []).length === 0 && <p className="text-[#6f746e]">No active stays.</p>}
              </div>
            </Panel>
          )}
          {can("balance_sheet") && <Panel className="bg-[#242723] p-5 text-white"><div className="flex items-center gap-2 text-[#f5c842]"><CircleGauge size={20} /><p className="text-xs font-bold uppercase">This month</p></div><div className="mt-6 space-y-4 text-sm"><div className="flex justify-between border-b border-white/10 pb-3"><span className="text-white/55">Income</span><strong>{money(data.monthly_income ?? 0)}</strong></div><div className="flex justify-between border-b border-white/10 pb-3"><span className="text-white/55">Expenses</span><strong>{money(data.monthly_expenses ?? 0)}</strong></div><div className="flex justify-between text-lg"><span className="font-display uppercase">Net</span><strong className={(data.monthly_profit ?? 0) >= 0 ? "text-[#63c8b9]" : "text-[#ef8c7d]"}>{money(data.monthly_profit ?? 0)}</strong></div></div></Panel>}
          <Panel className="p-5"><p className="text-xs font-bold uppercase text-[#6f746e]">Quick actions</p><div className="mt-4 grid grid-cols-2 gap-2">{profile.quickActions.filter((action) => can(action.feature)).map((action) => <Link key={action.href + action.label} href={action.href} className="border border-[#d7d3c8] p-3 text-sm font-semibold hover:border-[#167c73]">{action.label}</Link>)}</div></Panel>
        </div>
      </div>
    </>}
  </AppShell>;
}
