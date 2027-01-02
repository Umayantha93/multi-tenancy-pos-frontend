export type RateBand = {
  id: number;
  key: string;
  name: string;
  min_km: number;
  max_km: number;
  rate_per_km: string | number;
  minimum_charge: string | number;
};

export type Lorry = {
  id: number;
  plate: string;
  body: string;
  trunk_ft?: string | null;
  capacity_ton: number;
  rate_per_km?: number;
  km_per_litre: number | null;
  status: "available" | "maintenance" | string;
  revenue_license_on?: string | null;
  insurance_on?: string | null;
  notes?: string | null;
  busy_order?: { id: number; number: string } | null;
};

export type CrewMember = {
  id?: number;
  employee_id: number;
  role: "driver" | "helper";
  charge: number;
  charge_per_km?: number;
  employee?: { id: number; name: string; position?: string | null } | null;
};

export type Assignment = {
  id?: number;
  lorry_id: number;
  cargo_note?: string | null;
  actual_km?: number;
  batta?: number;
  company_pays_batta?: boolean;
  advance?: number;
  fuel_litres?: number | null;
  fuel_price?: number | null;
  fuel_amount: number;
  fuel_is_lump: boolean;
  company_pays_fuel?: boolean;
  hours_worked?: number | null;
  ot_hourly_rate?: number;
  ot_hours?: number;
  ot_pay?: number;
  toll: number;
  other_cost: number;
  other_label?: string | null;
  started_at?: string | null;
  stopped_at?: string | null;
  start_meter?: number | null;
  end_meter?: number | null;
  night_shift?: boolean;
  night_shift_pay?: number;
  custom_expenses?: Array<{ description: string; amount: number }>;
  bill_night_shift?: number;
  bill_night_shift_note?: string | null;
  bill_driver_pay?: number;
  bill_driver_pay_note?: string | null;
  bill_labor?: number;
  bill_labor_note?: string | null;
  bill_ot?: number;
  bill_ot_note?: string | null;
  bill_other?: number;
  bill_other_note?: string | null;
  bill_other_items?: Array<{ description: string; amount: number }>;
  bill_total?: number;
  cost?: number;
  lorry?: Lorry | null;
  crew: CrewMember[];
};

export type DeliveryOrder = {
  id: number;
  number: string;
  status: string;
  scheduled_on?: string | null;
  window_label?: string | null;
  pickup_name: string;
  pickup_address?: string | null;
  pickup_contact?: string | null;
  drop_name: string;
  drop_address?: string | null;
  drop_contact?: string | null;
  distance_km: number;
  rate_per_km: number;
  band_key?: string | null;
  bill_return: boolean;
  count_return_fuel: boolean;
  loading_charge: number;
  unloading_charge: number;
  waiting_charge: number;
  extra_lorry_charge: number;
  receiver_name?: string | null;
  receiver_note?: string | null;
  notes?: string | null;
  freight: number;
  billed_extras?: number;
  customer_total: number;
  trip_cost: number;
  margin: number;
  amount_paid: number;
  balance_due: number;
  ask_ongoing?: boolean;
  trip_started?: boolean;
  trip_stopped?: boolean;
  customer?: { id: number; name: string; phone?: string | null; address?: string | null } | null;
  bill?: { id: number; bill_number: string; status: string; amount_paid: string | number; balance_due: string | number; owe_in_due_date?: string | null } | null;
  stops: Array<{ id?: number; name: string; address?: string | null }>;
  cargo: Array<{ id?: number; description: string; pieces: number; weight_ton: number }>;
  assignments: Assignment[];
};

export const BODY_LABEL: Record<string, string> = {
  box: "Box",
  open: "Open",
  heavy: "Heavy",
  city: "City",
};

export const TRUNK_LENGTHS = [
  "8.5", "10", "10.5", "12", "12.5", "14", "14.5", "16", "16.5",
  "17", "17.5", "18", "18.5", "19", "20", "20.5", "21", "22", "22.5", "24",
] as const;

export function trunkLabel(value?: string | null) {
  if (!value) return "";
  const [whole, fraction] = String(value).split(".");
  return fraction === "5" ? `${whole} 1/2 ft` : `${whole} ft`;
}

export const STATUS_LABEL: Record<string, string> = {
  pending: "Pending",
  draft: "Pending",
  accepted: "Accepted",
  ongoing: "Ongoing",
  completed: "Completed",
  settled: "Settled",
  cancelled: "Cancelled",
};

export function statusClass(status: string) {
  if (status === "pending" || status === "draft") return "bg-[#c2581c] text-white";
  if (status === "accepted") return "bg-[#4c51bf] text-white";
  if (status === "ongoing") return "bg-[#1b365d] text-white";
  if (status === "completed") return "bg-[#167c73] text-white";
  if (status === "settled") return "bg-[#2f855a] text-white";
  if (status === "cancelled") return "bg-[#b84837] text-white";
  return "bg-[#6f746e] text-white";
}

export function bandFor(km: number, bands: RateBand[]) {
  return bands.find((band) => km >= Number(band.min_km) && km <= Number(band.max_km)) ?? null;
}

export function moneyNumber(value: string | number | null | undefined) {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

export function freightOf(km: number, rate: number, billReturn: boolean, minimum: number) {
  const distance = billReturn ? km * 2 : km;
  const raw = Math.round(distance * rate * 100) / 100;
  if (raw > 0 && minimum > raw) return minimum;
  return raw;
}

export function suggestLitres(km: number, kmPerLitre: number | null | undefined, countReturn: boolean) {
  if (!kmPerLitre || kmPerLitre <= 0 || km <= 0) return null;
  const distance = countReturn ? km * 2 : km;
  return Math.round((distance / kmPerLitre) * 10) / 10;
}
