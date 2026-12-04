"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight, Download, Search } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { ErrorMessage, ListPager, pageWindow, PageState, Panel, inputClass } from "@/components/ui";
import { API_URL, api, currentBranchId, currentFeatures, currentLocale, formatDate, money } from "@/lib/api";
import { billStatusClass, billStatusLabel } from "@/lib/bill-stamp";
import { useBusinessProfile } from "@/lib/use-business-profile";
import { allowsServiceJobs } from "@/lib/business-profiles";
import { ShopFilter } from "@/components/branch-chip";
import { formatStockQty } from "@/lib/stock-unit";

type EmployeeOption = { id: number; name: string; position?: string | null };
type EmployeeJob = {
  id: number;
  bill_number: string;
  admission_date: string;
  status: string;
  job_kind?: string | null;
  subtotal: string;
  balance_due: string;
  customer?: { name: string } | null;
  vehicle?: { number_plate: string } | null;
};

type Report = {
  from: string;
  to: string;
  sales: {
    billed: number;
    paid: number;
    outstanding: number;
    count: number;
    by_day: Array<{ date: string; billed: number; paid: number }>;
  };
  stock: {
    on_hand_value: number;
    sku_count: number;
    low_stock: Array<{ id: number; name: string; stock_qty: number; stock_unit?: string | null }>;
  };
  receivables: Array<{
    id: number;
    bill_number: string;
    status: string;
    balance_due: string;
    customer?: { name: string } | null;
  }>;
  staff: {
    payroll_net: number;
    payrolls: Array<{ id: number; net_salary: string; employee?: { name: string } | null }>;
    attendance: Array<{ employee_id: number; hours: number; overtime: number; days: number; employee?: { name: string } | null }>;
  };
  employees?: EmployeeOption[];
  employee_jobs?: {
    employee: EmployeeOption | null;
    count: number;
    billed: number;
    jobs: EmployeeJob[];
  } | null;
};

function monthBounds(month: number, year: number) {
  const from = `${year}-${String(month).padStart(2, "0")}-01`;
  const last = new Date(year, month, 0).getDate();
  const to = `${year}-${String(month).padStart(2, "0")}-${String(last).padStart(2, "0")}`;
  return { from, to };
}

function yearBounds(year: number) {
  return { from: `${year}-01-01`, to: `${year}-12-31` };
}

function localToday() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

const fieldClass = `${inputClass} mt-1`;
const labelClass = "block min-w-0 text-[10px] font-bold uppercase";

function tabClass(active: boolean) {
  return `inline-flex h-7 w-40 items-center justify-center whitespace-nowrap px-2 text-[10px] font-semibold uppercase leading-none tracking-wide border ${
    active ? "border-[#20221f] bg-[#20221f] text-white" : "border-[#c9c5b9] bg-white"
  }`;
}

type SoldRow = {
  date?: string;
  name: string;
  sold_qty: number;
  income: number;
};

type SoldReport = {
  from: string;
  to: string;
  detail: "normal" | "full";
  most_sold: SoldRow[];
  rows: SoldRow[];
  sold_qty: number;
  income: number;
};

function soldQty(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

function noopSubscribe() {
  return () => {};
}

type ServiceOps = {
  from: string;
  to: string;
  jobs: number;
  addon_revenue: number;
  addon_consumable_cost?: number;
  addon_profit: number;
  average_addons_per_job: number;
  rows: Array<{
    key: string;
    service_addon_id: number | null;
    name: string;
    is_full_service: boolean;
    sold_qty: number;
    inside_full_service: number | null;
    revenue: number;
    consumable_cost?: number;
    profit: number;
  }>;
};

export default function ReportsPage() {
  const now = new Date();
  const [period, setPeriod] = useState<"month" | "year">("month");
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [todayMode, setTodayMode] = useState(false);
  const [employeeId, setEmployeeId] = useState("");
  const [shopFilter, setShopFilter] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const [serviceOps, setServiceOps] = useState<ServiceOps | null>(null);
  const [addonPage, setAddonPage] = useState(1);
  const [owingPage, setOwingPage] = useState(1);
  const [lowStockPage, setLowStockPage] = useState(1);
  const [addonQuery, setAddonQuery] = useState("");
  const [owingQuery, setOwingQuery] = useState("");
  const [lowStockQuery, setLowStockQuery] = useState("");
  const [tab, setTab] = useState<"overview" | "service">("overview");
  const [error, setError] = useState("");
  const [canServiceOps, setCanServiceOps] = useState(false);
  const [soldFrom, setSoldFrom] = useState("");
  const [soldTo, setSoldTo] = useState("");
  const [soldDetail, setSoldDetail] = useState<"normal" | "full">("normal");
  const [soldExport, setSoldExport] = useState<"xlsx" | "pdf">("xlsx");
  const [exportingSold, setExportingSold] = useState(false);
  const [sold, setSold] = useState<SoldReport | null>(null);
  const [soldQuery, setSoldQuery] = useState("");
  const [soldPage, setSoldPage] = useState(1);
  const canSold = useSyncExternalStore(
    noopSubscribe,
    () => currentFeatures().includes("sold_inventory_report"),
    () => false,
  );
  const profile = useBusinessProfile();
  const isPaint = profile.type === "paint";

  useEffect(() => {
    const isGarage = profile.type === "garage";
    setCanServiceOps(isGarage && currentFeatures().includes("service_ops_report") && allowsServiceJobs("garage", currentFeatures()));
  }, [profile.type]);

  const load = useCallback(() => {
    const today = localToday();
    const range = todayMode
      ? { from: today, to: today }
      : period === "year"
        ? yearBounds(year)
        : monthBounds(month, year);
    const params = new URLSearchParams({ from: range.from, to: range.to });
    if (employeeId) params.set("employee_id", employeeId);
    if (shopFilter) params.set("branch_id", shopFilter);
    api<Report>(`/reports?${params}`).then(setReport).catch((caught) => setError(caught.message));
    if (canServiceOps) {
      api<ServiceOps>(`/reports/service-ops?from=${range.from}&to=${range.to}`)
        .then(setServiceOps)
        .catch(() => setServiceOps(null));
    }
    if (canSold) {
      const partial = Boolean(soldFrom) !== Boolean(soldTo);
      const backwards = Boolean(soldFrom && soldTo && soldFrom > soldTo);
      if (partial || backwards) return;
      const soldRange = soldFrom && soldTo ? { from: soldFrom, to: soldTo } : range;
      const soldParams = new URLSearchParams({ from: soldRange.from, to: soldRange.to, type: soldDetail });
      if (shopFilter) soldParams.set("branch_id", shopFilter);
      api<SoldReport>(`/reports/sold-inventory?${soldParams}`)
        .then(setSold)
        .catch(() => setSold(null));
    }
  }, [period, month, year, employeeId, shopFilter, canServiceOps, canSold, todayMode, soldFrom, soldTo, soldDetail]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setAddonPage(1); }, [serviceOps]);
  useEffect(() => { setSoldPage(1); }, [sold, soldQuery]);
  useEffect(() => { setOwingPage(1); setLowStockPage(1); }, [report]);

  const addonNeedle = addonQuery.trim().toLowerCase();
  const visibleAddons = (serviceOps?.rows ?? []).filter((row) => !addonNeedle || row.name.toLowerCase().includes(addonNeedle));
  const addonWindow = pageWindow(visibleAddons, addonPage);
  const owingNeedle = owingQuery.trim().toLowerCase();
  const visibleOwing = (report?.receivables ?? []).filter((row) => !owingNeedle || `${row.bill_number} ${row.customer?.name ?? ""}`.toLowerCase().includes(owingNeedle));
  const owingWindow = pageWindow(visibleOwing, owingPage, 7);
  const stockNeedle = lowStockQuery.trim().toLowerCase();
  const visibleStock = (report?.stock.low_stock ?? []).filter((item) => !stockNeedle || item.name.toLowerCase().includes(stockNeedle));
  const stockWindow = pageWindow(visibleStock, lowStockPage, 7);

  const soldNeedle = soldQuery.trim().toLowerCase();
  const visibleSold = (sold?.rows ?? []).filter((row) => !soldNeedle || `${row.date ?? ""} ${row.name}`.toLowerCase().includes(soldNeedle));
  const soldWindow = pageWindow(visibleSold, soldPage, 12);
  const datesSelected = Boolean(soldFrom && soldTo && soldFrom <= soldTo);

  async function downloadSold() {
    if (!sold) return;
    setExportingSold(true);
    setError("");
    try {
      const params = new URLSearchParams({
        from: sold.from,
        to: sold.to,
        type: sold.detail,
        format: soldExport,
      });
      if (shopFilter) params.set("branch_id", shopFilter);
      const token = localStorage.getItem("garage_token");
      const headers = new Headers({ Accept: soldExport === "pdf" ? "application/pdf" : "*/*", "X-Locale": currentLocale() });
      if (token) headers.set("Authorization", `Bearer ${token}`);
      const branchId = currentBranchId();
      if (branchId) headers.set("X-Branch-Id", String(branchId));
      const response = await fetch(`${API_URL}/reports/sold-inventory/export?${params}`, { headers });
      if (response.status === 401) {
        window.location.href = "/login";
        return;
      }
      if (!response.ok) {
        const body = await response.json().catch(() => ({ message: "Could not download the sold inventory report." }));
        throw new Error(body.message || "Could not download the sold inventory report.");
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `sold-inventory-${sold.from}-to-${sold.to}-${sold.detail}.${soldExport}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not download the sold inventory report.");
    } finally {
      setExportingSold(false);
    }
  }

  function goToday() {
    if (todayMode) {
      setTodayMode(false);
      return;
    }
    const stamp = new Date();
    setTodayMode(true);
    setPeriod("month");
    setMonth(stamp.getMonth() + 1);
    setYear(stamp.getFullYear());
  }

  return (
    <AppShell title="Reports" eyebrow="Sales, stock, staff, and past jobs for the selected period">
      {canServiceOps && (
        <div className="mb-4 flex flex-wrap gap-1.5">
          <button type="button" onClick={() => setTab("overview")} className={tabClass(tab === "overview")}>
            Overview
          </button>
          <button type="button" onClick={() => setTab("service")} className={tabClass(tab === "service")}>
            Service operations
          </button>
        </div>
      )}
      <form className="mb-4 flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); load(); }}>
        <label className={`${labelClass} w-36`}>
          Period
          <select
            value={period}
            onChange={(event) => {
              setTodayMode(false);
              setPeriod(event.target.value as "month" | "year");
            }}
            className={fieldClass}
          >
            <option value="month">Month</option>
            <option value="year">Year</option>
          </select>
        </label>
        {period === "month" && (
          <label className={`${labelClass} w-36`}>
            Month
            <select
              value={month}
              onChange={(event) => {
                setTodayMode(false);
                setMonth(Number(event.target.value));
              }}
              className={fieldClass}
            >
              {Array.from({ length: 12 }, (_, index) => (
                <option key={index + 1} value={index + 1}>{new Date(2026, index).toLocaleString("en", { month: "long" })}</option>
              ))}
            </select>
          </label>
        )}
        <label className={`${labelClass} w-36`}>
          Year
          <input
            value={year}
            onChange={(event) => {
              setTodayMode(false);
              setYear(Number(event.target.value));
            }}
            type="number"
            className={fieldClass}
          />
        </label>
        <label className={`${labelClass} w-36`}>
          Employee
          <select value={employeeId} onChange={(event) => setEmployeeId(event.target.value)} className={fieldClass}>
            <option value="">All employees</option>
            {(report?.employees ?? []).map((employee) => (
              <option key={employee.id} value={employee.id}>{employee.name}</option>
            ))}
          </select>
        </label>
        <ShopFilter value={shopFilter} onChange={setShopFilter} className="w-36" />
        <button
          type="button"
          onClick={goToday}
          className={`inline-flex h-8 w-36 items-center justify-center border px-2 text-[11px] font-semibold ${
            todayMode ? "border-[#20221f] bg-[#20221f] text-white" : "border-[#20221f] bg-white hover:bg-[#f5c842]"
          }`}
        >
          Today
        </button>
      </form>
      {todayMode && (
        <p className="mb-4 text-xs font-bold uppercase text-[#167c73]">Showing today · {formatDate(localToday())}</p>
      )}
      {error && <div className="mb-5"><ErrorMessage message={error} /></div>}
      {canServiceOps && tab === "service" ? (
        serviceOps ? (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {[
                ["Jobs", String(serviceOps.jobs)],
                ["Addon revenue", money(serviceOps.addon_revenue)],
                ...(Number(serviceOps.addon_consumable_cost) > 0 ? [["Station tins cost", money(serviceOps.addon_consumable_cost ?? 0)]] : []),
                ["Est. profit", money(serviceOps.addon_profit)],
                ["Avg addons / job", String(serviceOps.average_addons_per_job)],
              ].map(([label, value]) => (
                <Panel key={label} className="p-5">
                  <p className="text-xs font-bold uppercase text-[#6f746e]">{label}</p>
                  <p className="mt-3 font-display text-3xl font-semibold">{value}</p>
                </Panel>
              ))}
            </div>
            <Panel>
              <div className="border-b border-[#d7d3c8] px-5 py-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h2 className="font-display text-2xl font-semibold uppercase">Service addons</h2>
                    <p className="text-xs text-[#6f746e]">Sold qty is billed lines only. Inside full service does not inflate sold qty. {formatDate(serviceOps.from)} – {formatDate(serviceOps.to)}</p>
                  </div>
                  <label className="relative block w-full max-w-xs">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6f746e]" size={14} />
                    <input
                      value={addonQuery}
                      onChange={(event) => { setAddonQuery(event.target.value); setAddonPage(1); }}
                      className={`${inputClass} pl-8`}
                      placeholder="Search service"
                      aria-label="Search service addons"
                    />
                  </label>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="bg-[#eeece5] text-[10px] uppercase text-[#6f746e]">
                    <tr>
                      <th className="px-5 py-3">Service</th>
                      <th>Sold qty</th>
                      <th>Inside full svc</th>
                      <th className="text-right">Revenue</th>
                      <th className="text-right">Tin cost</th>
                      <th className="pr-5 text-right">Est. profit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {addonWindow.rows.map((row) => (
                      <tr key={row.key} className="border-t border-[#e2ded4]">
                        <td className="px-5 py-3 font-semibold">{row.name}</td>
                        <td>{row.sold_qty}</td>
                        <td>{row.inside_full_service == null ? "—" : row.inside_full_service}</td>
                        <td className="text-right tabular-nums">{money(row.revenue)}</td>
                        <td className="text-right tabular-nums text-[#6f746e]">{Number(row.consumable_cost) > 0 ? money(row.consumable_cost ?? 0) : "—"}</td>
                        <td className={`pr-5 text-right tabular-nums ${Number(row.profit) < 0 ? "text-[#b84837]" : ""}`}>{money(row.profit)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {serviceOps.rows.length === 0 && <p className="p-8 text-center text-sm text-[#6f746e]">No billed service addons in this period.</p>}
                {serviceOps.rows.length > 0 && visibleAddons.length === 0 && <p className="p-8 text-center text-sm text-[#6f746e]">No service addons match that search.</p>}
              </div>
              <ListPager page={addonWindow.page} lastPage={addonWindow.lastPage} onPage={setAddonPage} />
            </Panel>
          </div>
        ) : <PageState message="Loading service operations..." />
      ) : !report && !error ? <PageState message="Loading reports..." /> : report && (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              ["Billed", money(report.sales.billed)],
              ["Collected", money(report.sales.paid)],
              ["Outstanding", money(report.sales.outstanding)],
              ["Bills", String(report.sales.count)],
            ].map(([label, value]) => (
              <Panel key={label} className="p-5">
                <p className="text-xs font-bold uppercase text-[#6f746e]">{label}</p>
                <p className="mt-3 font-display text-3xl font-semibold">{value}</p>
              </Panel>
            ))}
          </div>
          {employeeId && (
            <Panel>
              <div className="border-b border-[#d7d3c8] px-5 py-4">
                <h2 className="font-display text-2xl font-semibold uppercase">
                  Past jobs{report.employee_jobs?.employee ? ` · ${report.employee_jobs.employee.name}` : ""}
                </h2>
                <p className="text-xs text-[#6f746e]">
                  {report.employee_jobs?.count ?? 0} job{(report.employee_jobs?.count ?? 0) === 1 ? "" : "s"}
                  {" · "}
                  billed {money(report.employee_jobs?.billed ?? 0)}
                  {" · "}
                  {formatDate(report.from)} – {formatDate(report.to)}
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="bg-[#eeece5] text-[10px] uppercase text-[#6f746e]">
                    <tr>
                      <th className="px-5 py-3">Bill</th>
                      <th>Date</th>
                      <th>Customer</th>
                      <th>Vehicle</th>
                      <th>Status</th>
                      <th className="pr-5 text-right">Total</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {(report.employee_jobs?.jobs ?? []).map((job) => (
                      <tr key={job.id} className="border-t border-[#e2ded4]">
                        <td className="px-5 py-3 font-semibold">{job.bill_number}</td>
                        <td>{formatDate(job.admission_date)}</td>
                        <td>{job.customer?.name ?? "Walk-in"}</td>
                        <td>{job.vehicle?.number_plate ?? "—"}</td>
                        <td>
                          <span className={`px-2 py-1 text-[10px] font-bold uppercase ${billStatusClass(job.status)}`}>
                            {billStatusLabel(job.status)}
                          </span>
                        </td>
                        <td className="pr-5 text-right font-semibold">{money(job.subtotal)}</td>
                        <td className="pr-4">
                          <Link href={`/bills/${job.id}`} className="text-[#167c73]"><ArrowRight size={16} /></Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {(report.employee_jobs?.jobs ?? []).length === 0 && (
                  <p className="p-8 text-center text-sm text-[#6f746e]">No jobs assigned to this employee in this period.</p>
                )}
              </div>
            </Panel>
          )}
          <div className="grid gap-5 xl:grid-cols-2">
            <Panel>
              <div className="border-b border-[#d7d3c8] px-5 py-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <h2 className="font-display text-2xl font-semibold uppercase">Owing customers</h2>
                  <label className="relative block w-full max-w-xs">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6f746e]" size={14} />
                    <input
                      value={owingQuery}
                      onChange={(event) => { setOwingQuery(event.target.value); setOwingPage(1); }}
                      className={`${inputClass} pl-8`}
                      placeholder="Bill or customer"
                      aria-label="Search owing customers"
                    />
                  </label>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-left text-sm">
                  <thead className="bg-[#eeece5] text-[10px] uppercase text-[#6f746e]">
                    <tr><th className="px-5 py-3">Bill</th><th>Customer</th><th className="pr-5 text-right">Due</th></tr>
                  </thead>
                  <tbody>
                    {owingWindow.rows.map((row) => (
                      <tr key={row.id} className="border-t border-[#e2ded4]">
                        <td className="px-5 py-3 font-semibold">{row.bill_number}</td>
                        <td>{row.customer?.name ?? "—"}</td>
                        <td className="pr-5 text-right font-semibold">{money(row.balance_due)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {report.receivables.length === 0 && <p className="p-8 text-center text-sm text-[#6f746e]">No outstanding bills.</p>}
                {report.receivables.length > 0 && visibleOwing.length === 0 && <p className="p-8 text-center text-sm text-[#6f746e]">No owing customers match that search.</p>}
              </div>
              <ListPager page={owingWindow.page} lastPage={owingWindow.lastPage} onPage={setOwingPage} />
            </Panel>
            <Panel>
              <div className="border-b border-[#d7d3c8] px-5 py-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h2 className="font-display text-2xl font-semibold uppercase">Low stock</h2>
                    <p className="text-xs text-[#6f746e]">{money(report.stock.on_hand_value)} on hand · {report.stock.sku_count} SKUs</p>
                  </div>
                  <label className="relative block w-full max-w-xs">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6f746e]" size={14} />
                    <input
                      value={lowStockQuery}
                      onChange={(event) => { setLowStockQuery(event.target.value); setLowStockPage(1); }}
                      className={`${inputClass} pl-8`}
                      placeholder="Search item"
                      aria-label="Search low stock"
                    />
                  </label>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#eeece5] text-[10px] uppercase text-[#6f746e]">
                    <tr><th className="px-5 py-3">Item</th><th className="pr-5 text-right">Qty</th></tr>
                  </thead>
                  <tbody>
                    {stockWindow.rows.map((item) => (
                      <tr key={`${item.id}-${item.name}`} className="border-t border-[#e2ded4]">
                        <td className="px-5 py-3 font-semibold">{item.name}</td>
                        <td className="pr-5 text-right">{formatStockQty(item.stock_qty, item.stock_unit, isPaint)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {report.stock.low_stock.length === 0 && <p className="p-8 text-center text-sm text-[#6f746e]">No low-stock items.</p>}
                {report.stock.low_stock.length > 0 && visibleStock.length === 0 && <p className="p-8 text-center text-sm text-[#6f746e]">No low-stock items match that search.</p>}
              </div>
              <ListPager page={stockWindow.page} lastPage={stockWindow.lastPage} onPage={setLowStockPage} />
            </Panel>
          </div>
          {canSold && (
          <>
            <Panel className="p-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl font-semibold uppercase">Sold inventory</h2>
                  <p className="mt-1 max-w-2xl text-xs text-[#6f746e]">
                    Inventory sold on bills. The normal report lists each item, how many sold, and the income, with no date column.
                    Choose dates to limit that list. The full report adds the date of each item.
                    {sold ? `${formatDate(sold.from)} – ${formatDate(sold.to)}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <label className="inline-flex h-7 w-44 items-stretch overflow-hidden border border-[#c9c5b9] bg-white">
                    <span className="flex w-12 shrink-0 items-center border-r border-[#c9c5b9] px-1.5 text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">From</span>
                    <input
                      type="date"
                      value={soldFrom}
                      onChange={(event) => setSoldFrom(event.target.value)}
                      aria-label="From date"
                      className="h-7 min-w-0 flex-1 bg-white px-1.5 text-[11px] outline-none"
                    />
                  </label>
                  <label className="inline-flex h-7 w-44 items-stretch overflow-hidden border border-[#c9c5b9] bg-white">
                    <span className="flex w-12 shrink-0 items-center border-r border-[#c9c5b9] px-1.5 text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">To</span>
                    <input
                      type="date"
                      value={soldTo}
                      onChange={(event) => setSoldTo(event.target.value)}
                      aria-label="To date"
                      className="h-7 min-w-0 flex-1 bg-white px-1.5 text-[11px] outline-none"
                    />
                  </label>
                  {(soldFrom || soldTo) && (
                    <button
                      type="button"
                      onClick={() => { setSoldFrom(""); setSoldTo(""); }}
                      className="inline-flex h-7 items-center border border-[#c9c5b9] bg-white px-2.5 text-[10px] font-bold uppercase tracking-wide hover:bg-[#f7f5ef]"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
              {(soldFrom && !soldTo) || (!soldFrom && soldTo) ? (
                <p className="mt-3 text-sm text-[#6f746e]">Choose both a from date and a to date.</p>
              ) : null}
              {soldFrom && soldTo && soldFrom > soldTo && (
                <p className="mt-3 text-sm text-[#b84837]">The from date has to be on or before the to date.</p>
              )}
              <div className="mt-4 flex flex-wrap items-center gap-1.5">
                <div className="inline-flex h-7 overflow-hidden border border-[#c9c5b9] bg-white" role="group" aria-label="Report type">
                  <button
                    type="button"
                    onClick={() => setSoldDetail("normal")}
                    className={`inline-flex h-7 w-20 items-center justify-center text-[10px] font-bold uppercase tracking-wide ${soldDetail === "normal" ? "bg-[#20221f] text-white" : "text-[#20221f] hover:bg-[#f7f5ef]"}`}
                  >
                    Normal
                  </button>
                  <button
                    type="button"
                    onClick={() => setSoldDetail("full")}
                    className={`inline-flex h-7 w-20 items-center justify-center border-l border-[#c9c5b9] text-[10px] font-bold uppercase tracking-wide ${soldDetail === "full" ? "bg-[#20221f] text-white" : "text-[#20221f] hover:bg-[#f7f5ef]"}`}
                  >
                    Full
                  </button>
                </div>
                <label className="inline-flex h-7 items-stretch overflow-hidden border border-[#c9c5b9] bg-white">
                  <span className="flex items-center border-r border-[#c9c5b9] px-2 text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">File</span>
                  <select
                    value={soldExport}
                    onChange={(event) => setSoldExport(event.target.value as "xlsx" | "pdf")}
                    className="h-7 bg-white px-2 text-[10px] font-semibold uppercase outline-none"
                    aria-label="Download file type"
                  >
                    <option value="xlsx">Excel</option>
                    <option value="pdf">PDF</option>
                  </select>
                </label>
                <button
                  type="button"
                  onClick={() => void downloadSold()}
                  disabled={exportingSold || (Boolean(soldFrom || soldTo) && !datesSelected)}
                  className="inline-flex h-7 items-center gap-1.5 border border-[#20221f] bg-[#20221f] px-2.5 text-[10px] font-bold uppercase tracking-wide text-white hover:bg-[#167c73] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Download size={12} />
                  {exportingSold ? "Downloading..." : "Download"}
                </button>
              </div>
            </Panel>
            {sold ? (
            <>
            <Panel>
              <div className="border-b border-[#d7d3c8] px-5 py-4">
                <h2 className="font-display text-2xl font-semibold uppercase">Most sold</h2>
                <p className="text-xs text-[#6f746e]">The items with the highest sold count in this range, listed apart from the full table.</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[480px] text-left text-sm">
                  <thead className="bg-[#eeece5] text-[10px] uppercase text-[#6f746e]">
                    <tr>
                      <th className="px-5 py-3">Item name</th>
                      <th className="text-right">Sold count</th>
                      <th className="pr-5 text-right">Total income</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sold.most_sold.map((row) => (
                      <tr key={row.name} className="border-t border-[#e2ded4]">
                        <td className="px-5 py-3 font-semibold">{row.name}</td>
                        <td className="text-right tabular-nums">{soldQty(row.sold_qty)}</td>
                        <td className="pr-5 text-right tabular-nums">{money(row.income)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {sold.most_sold.length === 0 && <p className="p-8 text-center text-sm text-[#6f746e]">No items sold in this range.</p>}
              </div>
            </Panel>
            <Panel>
              <div className="border-b border-[#d7d3c8] px-5 py-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h2 className="font-display text-2xl font-semibold uppercase">{sold.detail === "full" ? "Full report" : "Normal report"}</h2>
                    <p className="text-xs text-[#6f746e]">
                      {sold.detail === "full"
                        ? "Date, item name, sold count, and total income."
                        : datesSelected
                          ? "Item name, sold count, and total income for the selected dates."
                          : "Item name, sold count, and total income. No date column."}
                      {" "}Sold {soldQty(sold.sold_qty)} · income {money(sold.income)}
                    </p>
                  </div>
                  <label className="relative block w-full max-w-xs">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6f746e]" size={14} />
                    <input
                      value={soldQuery}
                      onChange={(event) => setSoldQuery(event.target.value)}
                      className={`${inputClass} pl-8`}
                      placeholder="Search item"
                      aria-label="Search sold items"
                    />
                  </label>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-left text-sm">
                  <thead className="bg-[#eeece5] text-[10px] uppercase text-[#6f746e]">
                    <tr>
                      {sold.detail === "full" && <th className="px-5 py-3">Date</th>}
                      <th className={sold.detail === "full" ? "py-3" : "px-5 py-3"}>Item name</th>
                      <th className="text-right">Sold count</th>
                      <th className="pr-5 text-right">Total income</th>
                    </tr>
                  </thead>
                  <tbody>
                    {soldWindow.rows.map((row) => (
                      <tr key={`${row.date ?? "all"}-${row.name}`} className="border-t border-[#e2ded4]">
                        {sold.detail === "full" && <td className="px-5 py-3">{row.date ? formatDate(row.date) : "—"}</td>}
                        <td className={`${sold.detail === "full" ? "" : "px-5"} py-3 font-semibold`}>{row.name}</td>
                        <td className="text-right tabular-nums">{soldQty(row.sold_qty)}</td>
                        <td className="pr-5 text-right tabular-nums">{money(row.income)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {sold.rows.length === 0 && <p className="p-8 text-center text-sm text-[#6f746e]">No items sold in this range.</p>}
                {sold.rows.length > 0 && visibleSold.length === 0 && <p className="p-8 text-center text-sm text-[#6f746e]">No items match that search.</p>}
              </div>
              <ListPager page={soldWindow.page} lastPage={soldWindow.lastPage} onPage={setSoldPage} />
            </Panel>
            </>
            ) : (
              <PageState message="Loading sold inventory..." />
            )}
          </>
          )}
          <Panel>
            <div className="border-b border-[#d7d3c8] px-5 py-4">
              <h2 className="font-display text-2xl font-semibold uppercase">Staff this period</h2>
              <p className="text-xs text-[#6f746e]">Payroll net {money(report.staff.payroll_net)} · {formatDate(report.from)} – {formatDate(report.to)}</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead className="bg-[#eeece5] text-[10px] uppercase text-[#6f746e]">
                  <tr><th className="px-5 py-3">Employee</th><th>Days</th><th>Hours</th><th className="pr-5 text-right">OT</th></tr>
                </thead>
                <tbody>
                  {report.staff.attendance.map((row) => (
                    <tr key={row.employee_id} className="border-t border-[#e2ded4]">
                      <td className="px-5 py-3 font-semibold">{row.employee?.name ?? `#${row.employee_id}`}</td>
                      <td>{row.days}</td>
                      <td>{row.hours}</td>
                      <td className="pr-5 text-right">{row.overtime}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {report.staff.attendance.length === 0 && <p className="p-8 text-center text-sm text-[#6f746e]">No attendance in this period.</p>}
            </div>
          </Panel>
        </div>
      )}
    </AppShell>
  );
}
