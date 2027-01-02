function isLoopback(hostname: string) {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

function isPrivateHost(hostname: string) {
  return isLoopback(hostname)
    || /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname)
    || /^192\.168\.\d{1,3}\.\d{1,3}$/.test(hostname)
    || /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(hostname);
}

function resolveApiUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000/api";
  if (typeof window === "undefined") return configured.replace(/\/$/, "");
  try {
    const api = new URL(configured, window.location.origin);
    const pageHost = window.location.hostname;

    // A phone on the LAN should call the machine that served this page, still on :8000.
    if (isPrivateHost(pageHost) && !isLoopback(pageHost) && isPrivateHost(api.hostname)) {
      api.hostname = pageHost;
      return api.toString().replace(/\/$/, "");
    }

    // Live and demo stay on their own APIs:
    // https://iubits.cc -> https://api.iubits.cc/api
    // https://demo.iubits.cc -> https://api.demo.iubits.cc/api
    // Never http://<host>:8000, and never the other environment.
    if (!isPrivateHost(pageHost) && window.location.protocol === "https:") {
      return `https://api.${pageHost}/api`;
    }

    return api.toString().replace(/\/$/, "");
  } catch {
    return configured.replace(/\/$/, "");
  }
}

export const API_URL = resolveApiUrl();
export const APP_ORIGIN = API_URL.replace(/\/api\/?$/, "");

type ApiOptions = RequestInit & { authenticated?: boolean };

export function currentLocale(): "en" | "si" {
  if (typeof window === "undefined") return "en";
  const stored = localStorage.getItem("garage_locale");
  return stored === "si" ? "si" : "en";
}

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const token = typeof window === "undefined" ? null : localStorage.getItem("garage_token");
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");
  if (!(options.body instanceof FormData)) headers.set("Content-Type", "application/json");
  if (options.authenticated !== false && token) headers.set("Authorization", `Bearer ${token}`);
  const branchId = typeof window === "undefined" ? null : currentBranchId();
  if (options.authenticated !== false && branchId) headers.set("X-Branch-Id", String(branchId));
  headers.set("X-Locale", currentLocale());
  const response = await fetch(`${API_URL}${path}`, { ...options, headers });
  if (response.status === 401 && typeof window !== "undefined") {
    clearSession();
    window.location.href = "/login";
  }
  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: "Request failed." }));
    const validation = error.errors ? Object.values(error.errors).flat().join(" ") : null;
    throw new Error(validation || error.message || "Request failed.");
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export type FeatureKey =
  | "admit_vehicle"
  | "admit_repair"
  | "admit_service"
  | "admit_combined"
  | "admit_paint"
  | "admit_photos"
  | "admit_appliance"
  | "admit_site"
  | "job_board"
  | "job_bookings"
  | "service_reminders"
  | "purchase_orders"
  | "part_fitment"
  | "serial_inventory"
  | "cash_up"
  | "customers"
  | "billing"
  | "bill_sms"
  | "bill_whatsapp"
  | "bill_profits"
  | "repair_bills"
  | "warranties"
  | "payroll"
  | "balance_sheet"
  | "parts_inventory"
  | "inventory_edit"
  | "employees_management"
  | "attendance"
  | "reports"
  | "sold_inventory_report"
  | "photo_bookings"
  | "photo_packages"
  | "retail_pos"
  | "customer_display"
  | "product_catalog"
  | "cottage_rooms"
  | "cottage_stays"
  | "delivery_orders"
  | "delivery_lorries"
  | "delivery_rates"
  | "suppliers"
  | "owner_bill_sms"
  | "service_ops_report"
  | "station_consumables"
  | "expense_job_split"
  | "finance_report_export"
  | "owe_in_register"
  | "job_videos"
  | "job_photos"
  | "job_progress"
  | "job_commissions"
  | "free_service"
  | "comeback_repair"
  | "show_bill_technicians"
  | "line_discounts"
  | "line_vat"
  | "line_extra"
  | "advance_payment"
  | "bill_signatures"
  | "bank_details";

export type BusinessType = "garage" | "tyre" | "device_repair" | "ac_service" | "cctv" | "paint" | "photography" | "clothing" | "salon" | "cottage" | "store" | "mobile_shop" | "delivery" | "wholesale";

export type PhoneEntry = { label?: string; number: string };

export type Tenant = {
  id: number;
  business_name: string;
  business_type: BusinessType;
  commission_type?: "labor_excess" | "line_percent" | string | null;
  commission_rules?: {
    excess_percent?: number;
    service_share_percent?: number;
    repair_share_percent?: number;
    uses_employee_percent?: boolean;
  } | null;
  status: "active" | "inactive";
  dual_financial_view_enabled?: boolean;
  inventory_cost_method?: "average" | "latest" | null;
  plan?: string | null;
  payment_plan?: "monthly" | "yearly" | null;
  plan_amount?: number | string | null;
  setup_fee_amount?: number | string | null;
  setup_fee_paid?: number | string | null;
  setup_fee_balance?: number | string | null;
  setup_fee_settled?: boolean;
  payment_due_soon?: boolean;
  payment_due_kind?: "month_end" | "overdue" | null;
  payment_due_year?: number | null;
  payment_due_month?: number | null;
  show_overdue_fee_banner?: boolean;
  current_month_paid?: boolean;
  created_at?: string | null;
  logo?: string | null;
  logo_url?: string | null;
  bill_prefix?: string | null;
  bill_sequence?: number | null;
  bill_number_locked_at?: string | null;
  bill_number_locked?: boolean;
  half_view?: boolean;
  advance_payment_percent?: number | string | null;
  bank_name?: string | null;
  bank_branch?: string | null;
  bank_account_name?: string | null;
  bank_account_number?: string | null;
  show_bill_signatures?: boolean;
  show_advance_payment?: boolean;
  show_bank_details?: boolean;
  next_bill_number?: string | null;
  owner_name?: string | null;
  owner_email?: string | null;
  owner_phone?: string | null;
  owner_phones?: PhoneEntry[] | null;
  contact_email?: string | null;
  contact_phone?: string | null;
  contact_phones?: PhoneEntry[] | null;
  address?: string | null;
  tin?: string | null;
  vat_registered?: boolean;
  sscl_registered?: boolean;
  vat_rate?: number | string | null;
  sscl_rate?: number | string | null;
  demo_ends_at?: string | null;
  demo_days_left?: number | null;
  is_demo?: boolean;
};
export type Branch = {
  id: number;
  name: string;
  code?: string | null;
  address?: string | null;
  phone?: string | null;
  is_default?: boolean;
  status?: "active" | "inactive";
};

export type User = {
  id: number;
  tenant_id: number | null;
  name: string;
  phone?: string | null;
  email: string;
  role: "super_admin" | "business_owner" | "staff" | "sales_ref";
  status: "active" | "inactive";
  locale?: "en" | "si" | string | null;
  employee_id?: number | null;
  home_branch_id?: number | null;
  last_branch_id?: number | null;
  employee?: { id: number; name: string; phone?: string; position?: string; nic?: string } | null;
  is_secondary_view?: boolean;
  tenant?: Tenant | null;
};

export type SessionPayload = {
  token?: string;
  user: User;
  features: string[];
  branches?: Branch[];
  active_branch?: Branch | null;
  can_switch_branch?: boolean;
};

export function storeSession(token: string, user: User, features: string[], extras?: { branches?: Branch[]; active_branch?: Branch | null }) {
  localStorage.setItem("garage_token", token);
  localStorage.setItem("garage_user", JSON.stringify(user));
  localStorage.setItem("garage_features", JSON.stringify(features));
  if (user.locale === "si" || user.locale === "en") {
    localStorage.setItem("garage_locale", user.locale);
  }
  if (extras?.branches) localStorage.setItem("garage_branches", JSON.stringify(extras.branches));
  if (extras?.active_branch?.id) localStorage.setItem("garage_branch_id", String(extras.active_branch.id));
}

export function clearSession() {
  localStorage.removeItem("garage_token");
  localStorage.removeItem("garage_user");
  localStorage.removeItem("garage_features");
  localStorage.removeItem("garage_branches");
  localStorage.removeItem("garage_branch_id");
}

export function currentUser(): User | null {
  if (typeof window === "undefined") return null;
  const value = localStorage.getItem("garage_user");
  return value ? JSON.parse(value) as User : null;
}

export function currentFeatures(): string[] {
  if (typeof window === "undefined") return [];
  const value = localStorage.getItem("garage_features");
  return value ? JSON.parse(value) as string[] : [];
}

export function currentBranches(): Branch[] {
  if (typeof window === "undefined") return [];
  const value = localStorage.getItem("garage_branches");
  return value ? JSON.parse(value) as Branch[] : [];
}

export function currentBranchId(): number | null {
  if (typeof window === "undefined") return null;
  const value = localStorage.getItem("garage_branch_id");
  const id = value ? Number(value) : NaN;
  return Number.isFinite(id) ? id : null;
}

export function setCurrentBranchId(id: number) {
  localStorage.setItem("garage_branch_id", String(id));
  window.dispatchEvent(new Event("garage-branch-changed"));
}

export function currentBranch(): Branch | null {
  const id = currentBranchId();
  if (!id) return currentBranches()[0] ?? null;
  return currentBranches().find((branch) => branch.id === id) ?? currentBranches()[0] ?? null;
}

export function isMultiBranch() {
  return currentBranches().filter((branch) => branch.status !== "inactive").length > 1;
}

export function money(value: number | string) {
  return new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR", maximumFractionDigits: 2 }).format(Number(value));
}

export function formatDate(value?: string | null) {
  if (!value) return "—";
  const raw = String(value).trim();
  const dateOnly = raw.match(/^(\d{4}-\d{2}-\d{2})/)?.[1];
  const parsed = new Date(dateOnly ? `${dateOnly}T12:00:00` : raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  const locale = typeof window !== "undefined" && localStorage.getItem("garage_locale") === "si" ? "si-LK" : "en-GB";
  return parsed.toLocaleDateString(locale, { day: "2-digit", month: "short", year: "numeric" });
}

export function mediaUrl(path?: string | null) {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const cleaned = path.replace(/^\/+/, "");
  if (cleaned.startsWith("storage/")) return `${APP_ORIGIN}/${cleaned}`;
  return `${APP_ORIGIN}/storage/${cleaned}`;
}
