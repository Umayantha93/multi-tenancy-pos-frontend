import type { FeatureKey } from "@/lib/api";
import { BUSINESS_PROFILES, profileFor, type BusinessProfile } from "@/lib/business-profiles";

export type ModuleFeature = {
  id?: number;
  key: string;
  name: string;
  group?: string | null;
  description?: string | null;
};

const GROUP_ORDER = ["Dispatch", "Service Intake", "Inventory", "People", "Finance"];

const FALLBACK_GROUP: Record<string, string> = {
  admit_vehicle: "Service Intake",
  admit_repair: "Service Intake",
  admit_service: "Service Intake",
  admit_combined: "Service Intake",
  admit_paint: "Service Intake",
  admit_photos: "Service Intake",
  admit_appliance: "Service Intake",
  job_board: "Service Intake",
  job_bookings: "Service Intake",
  photo_bookings: "Service Intake",
  photo_packages: "Service Intake",
  retail_pos: "Service Intake",
  customer_display: "Service Intake",
  cottage_stays: "Service Intake",
  delivery_orders: "Dispatch",
  delivery_lorries: "Dispatch",
  delivery_rates: "Dispatch",
  customers: "Service Intake",
  billing: "Service Intake",
  bill_sms: "Service Intake",
  bill_whatsapp: "Service Intake",
  advance_payment: "Service Intake",
  bill_signatures: "Service Intake",
  bank_details: "Service Intake",
  service_reminders: "Service Intake",
  bill_profits: "Service Intake",
  repair_bills: "Service Intake",
  warranties: "Service Intake",
  owner_bill_sms: "Service Intake",
  job_photos: "Service Intake",
  job_progress: "Service Intake",
  job_videos: "Service Intake",
  job_commissions: "Service Intake",
  free_service: "Service Intake",
  comeback_repair: "Service Intake",
  show_bill_technicians: "Service Intake",
  line_discounts: "Service Intake",
  line_vat: "Service Intake",
  line_extra: "Service Intake",
  parts_inventory: "Inventory",
  inventory_edit: "Inventory",
  product_catalog: "Inventory",
  cottage_rooms: "Inventory",
  suppliers: "Inventory",
  purchase_orders: "Inventory",
  part_fitment: "Inventory",
  serial_inventory: "Inventory",
  station_consumables: "Inventory",
  employees_management: "People",
  attendance: "People",
  payroll: "People",
  balance_sheet: "Finance",
  cash_up: "Finance",
  reports: "Finance",
  sold_inventory_report: "Finance",
  service_ops_report: "Finance",
  expense_job_split: "Finance",
  finance_report_export: "Finance",
  owe_in_register: "Finance",
};

export const FEATURE_PARENTS: Record<string, string> = {
  admit_repair: "admit_vehicle",
  admit_service: "admit_vehicle",
  admit_combined: "admit_vehicle",
  admit_paint: "admit_vehicle",
  admit_photos: "admit_vehicle",
  admit_appliance: "admit_vehicle",
  job_board: "admit_vehicle",
  owner_bill_sms: "admit_vehicle",
  job_photos: "billing",
  job_progress: "billing",
  job_videos: "billing",
  bill_sms: "billing",
  service_reminders: "billing",
  job_commissions: "billing",
  free_service: "billing",
  comeback_repair: "billing",
  show_bill_technicians: "billing",
  line_discounts: "billing",
  line_vat: "billing",
  line_extra: "billing",
  customer_display: "retail_pos",
  serial_inventory: "parts_inventory",
  inventory_edit: "parts_inventory",
  station_consumables: "parts_inventory",
  bill_whatsapp: "billing",
  advance_payment: "billing",
  bill_signatures: "billing",
  bank_details: "billing",
  expense_job_split: "balance_sheet",
  finance_report_export: "balance_sheet",
  owe_in_register: "balance_sheet",
  sold_inventory_report: "reports",
};

/** Full catalog fallback — prefer profileFor(type).moduleCatalog when type is known. */
export const MODULE_CATALOG: Array<{ key: FeatureKey; name: string; group: string }> = Object.values(BUSINESS_PROFILES)
  .flatMap((profile) => profile.moduleCatalog)
  .filter((module, index, list) => list.findIndex((item) => item.key === module.key) === index);

export function catalogForType(type?: string | null): Array<{ key: FeatureKey; name: string; group: string }> {
  return profileFor(type).moduleCatalog;
}

export function defaultsForType(type?: string | null): FeatureKey[] {
  return profileFor(type).defaultFeatures;
}

export function groupModules<T extends ModuleFeature>(features: T[]) {
  const buckets = new Map<string, T[]>();

  for (const feature of features) {
    const group = feature.group || FALLBACK_GROUP[feature.key] || "Other";
    const list = buckets.get(group) ?? [];
    list.push(feature);
    buckets.set(group, list);
  }

  const orderedGroups = [
    ...GROUP_ORDER.filter((group) => buckets.has(group)),
    ...[...buckets.keys()].filter((group) => !GROUP_ORDER.includes(group)).sort(),
  ];

  return orderedGroups.map((group) => ({
    group,
    features: buckets.get(group) ?? [],
  }));
}

export type NestedModule<T extends ModuleFeature> = { feature: T; children: T[] };

export type NavGroup<T> = {
  group: string;
  entries: Array<{ item: T; children: T[] }>;
};

export function groupNavigation<T extends { href: string; feature?: string | null }>(
  items: T[],
  catalog: Array<{ key: string; group: string }> = [],
): { pinned: T[]; groups: NavGroup<T>[]; account: T[] } {
  const pinned: T[] = [];
  const account: T[] = [];
  const featured: T[] = [];

  for (const item of items) {
    if (!item.feature) {
      if (item.href === "/dashboard") pinned.push(item);
      else account.push(item);
      continue;
    }
    featured.push(item);
  }

  const groupName = new Map(catalog.map((row) => [row.key, row.group]));
  const buckets = new Map<string, T[]>();
  for (const item of featured) {
    const key = item.feature ?? "";
    const group = groupName.get(key) || FALLBACK_GROUP[key] || "Other";
    const list = buckets.get(group) ?? [];
    list.push(item);
    buckets.set(group, list);
  }

  const orderedGroups = [
    ...GROUP_ORDER.filter((group) => buckets.has(group)),
    ...[...buckets.keys()].filter((group) => !GROUP_ORDER.includes(group)).sort(),
  ];

  const groups = orderedGroups.map((group) => {
    const groupItems = buckets.get(group) ?? [];
    const present = new Set(groupItems.map((item) => item.feature));
    const childFeatures = new Set(
      groupItems
        .map((item) => item.feature ?? "")
        .filter((key) => FEATURE_PARENTS[key] && present.has(FEATURE_PARENTS[key])),
    );
    const attached = new Set<string>();
    const entries: Array<{ item: T; children: T[] }> = [];

    for (const item of groupItems) {
      const key = item.feature ?? "";
      if (childFeatures.has(key)) continue;
      if (attached.has(key)) {
        entries.push({ item, children: [] });
        continue;
      }
      attached.add(key);
      entries.push({
        item,
        children: groupItems.filter((child) => FEATURE_PARENTS[child.feature ?? ""] === key),
      });
    }

    return { group, entries };
  });

  return { pinned, groups, account };
}

export function nestGroupFeatures<T extends ModuleFeature>(features: T[]): NestedModule<T>[] {
  const present = new Set(features.map((feature) => feature.key));
  const childKeys = new Set(
    features
      .filter((feature) => FEATURE_PARENTS[feature.key] && present.has(FEATURE_PARENTS[feature.key]))
      .map((feature) => feature.key),
  );
  return features
    .filter((feature) => !childKeys.has(feature.key))
    .map((feature) => ({
      feature,
      children: features.filter((child) => FEATURE_PARENTS[child.key] === feature.key),
    }));
}

export function togglePlanFeature(
  enabled: string[],
  key: string,
  options: { garageAdmit?: boolean } = {},
): FeatureKey[] {
  const turningOff = enabled.includes(key);
  const children = Object.entries(FEATURE_PARENTS)
    .filter(([, parent]) => parent === key)
    .map(([child]) => child);

  if (turningOff) {
    if (options.garageAdmit && (key === "admit_repair" || key === "admit_service" || key === "admit_paint")) {
      const remaining = ["admit_repair", "admit_service", "admit_paint"].filter((item) => item !== key && enabled.includes(item));
      if (remaining.length === 0 && enabled.includes("admit_vehicle")) {
        return enabled as FeatureKey[];
      }
    }
    let next = enabled.filter((item) => item !== key && !children.includes(item));
    if (key === "admit_service" || key === "admit_repair") {
      next = next.filter((item) => item !== "admit_combined");
    }
    if (key === "admit_service") {
      next = next.filter((item) => item !== "service_reminders" && item !== "service_ops_report");
    }
    if (key === "bill_sms") {
      next = next.filter((item) => item !== "service_reminders");
    }
    return next as FeatureKey[];
  }

  const next = [...enabled, key];
  const parent = FEATURE_PARENTS[key];
  if (parent && !next.includes(parent)) next.push(parent);
  if (key === "admit_combined") {
    for (const need of ["admit_vehicle", "admit_repair", "admit_service"]) {
      if (!next.includes(need)) next.push(need);
    }
  }
  if (key === "service_reminders") {
    for (const need of ["billing", "bill_sms", "admit_service"]) {
      if (!next.includes(need)) next.push(need);
    }
  }
  if (options.garageAdmit && key === "admit_vehicle" && !next.includes("admit_repair") && !next.includes("admit_service")) {
    next.push("admit_repair", "admit_service");
  }
  return next as FeatureKey[];
}

export type { BusinessProfile };
