import type { FeatureKey, BusinessType } from "@/lib/api";
import {
  BedDouble,
  Boxes,
  CalendarDays,
  Camera,
  Cctv,
  ClipboardList,
  Contact,
  Droplets,
  Fingerprint,
  Gauge,
  Package,
  Percent,
  ReceiptText,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Store,
  Users,
  ChartNoAxesCombined,
  PieChart,
  Clock,
  Target,
  Truck,
  UserRound,
  Wrench,
  LayoutGrid,
  Bell,
  AirVent,
  Banknote,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  feature?: FeatureKey;
  owner?: boolean;
  staffSelf?: boolean;
};

export type BillItemTypeOption = {
  value: string;
  label: string;
  kind: "charge" | "stock" | "discount";
  allowQty?: boolean;
};

export type BusinessProfile = {
  type: BusinessType;
  label: string;
  operationsLabel: string;
  billingLabel: string;
  billingSingular: string;
  openBillsLabel: string;
  recentBillsTitle: string;
  recentBillsHint: string;
  primaryCta: { href: string; label: string; feature: FeatureKey };
  quickActions: Array<{ href: string; label: string; feature: FeatureKey }>;
  defaultFeatures: FeatureKey[];
  moduleCatalog: Array<{ key: FeatureKey; name: string; group: string }>;
  navigation: NavItem[];
  billItemTypes: BillItemTypeOption[];
};

const sharedPeopleFinance: Array<{ key: FeatureKey; name: string; group: string }> = [
  { key: "customers", name: "Customers", group: "Service Intake" },
  { key: "billing", name: "Billing", group: "Service Intake" },
  { key: "bill_sms", name: "Bill SMS", group: "Service Intake" },
  { key: "bill_whatsapp", name: "WhatsApp bill share", group: "Service Intake" },
  { key: "advance_payment", name: "Advance payment", group: "Service Intake" },
  { key: "bill_signatures", name: "Bill signatures", group: "Service Intake" },
  { key: "bank_details", name: "Bank details", group: "Service Intake" },
  { key: "bill_profits", name: "Bill Profits Analysis", group: "Service Intake" },
  { key: "line_discounts", name: "Line discount", group: "Service Intake" },
  { key: "line_vat", name: "Line VAT", group: "Service Intake" },
  { key: "employees_management", name: "Team", group: "People" },
  { key: "attendance", name: "Attendance", group: "People" },
  { key: "payroll", name: "Payroll", group: "People" },
  { key: "balance_sheet", name: "Finance", group: "Finance" },
  { key: "cash_up", name: "Day-end cash-up", group: "Finance" },
  { key: "reports", name: "Reports", group: "Finance" },
  { key: "sold_inventory_report", name: "Sold inventory report", group: "Finance" },
];

const inventoryPlanExtras: Array<{ key: FeatureKey; name: string; group: string }> = [
  { key: "purchase_orders", name: "Purchase orders", group: "Inventory" },
  { key: "part_fitment", name: "Part fitment / substitutes", group: "Inventory" },
];

const billProfitsNav: NavItem = { href: "/bill-profits", label: "Bill profits", icon: PieChart, feature: "bill_profits" };

const myJobsNav: NavItem = { href: "/my-jobs", label: "My jobs", icon: ClipboardList, feature: "billing", staffSelf: true };

const sharedNavTail: NavItem[] = [
  myJobsNav,
  { href: "/customers", label: "Customers", icon: Contact, feature: "customers" },
  { href: "/outstanding", label: "Outstanding", icon: Banknote, feature: "customers" },
  { href: "/employees", label: "Team", icon: Users, feature: "employees_management" },
  { href: "/shifts", label: "Shifts", icon: Clock, feature: "employees_management", staffSelf: true },
  { href: "/leave", label: "Leave", icon: CalendarDays, feature: "employees_management", staffSelf: true },
  { href: "/attendance", label: "Attendance", icon: Fingerprint, feature: "attendance" },
  { href: "/payroll", label: "Payroll", icon: ChartNoAxesCombined, feature: "payroll" },
  { href: "/commissions", label: "Commissions", icon: Percent, feature: "job_commissions" },
  { href: "/reports", label: "Reports", icon: ClipboardList, feature: "reports" },
  { href: "/cash-up", label: "Cash-up", icon: Wallet, feature: "cash_up" },
  { href: "/balance-sheet", label: "Finance", icon: ChartNoAxesCombined, feature: "balance_sheet" },
  { href: "/shops", label: "Shops", icon: Store },
  { href: "/profile", label: "Shop details", icon: UserRound, owner: true },
  { href: "/profile", label: "My details", icon: UserRound, staffSelf: true },
  { href: "/staff", label: "Staff access", icon: ShieldCheck, owner: true },
];

const garmentPeopleNav: NavItem[] = [
  myJobsNav,
  { href: "/customers", label: "Customers", icon: Contact, feature: "customers" },
  { href: "/outstanding", label: "Outstanding", icon: Banknote, feature: "customers" },
  { href: "/employees", label: "Team", icon: Users, feature: "employees_management" },
  { href: "/shifts", label: "Shifts", icon: Clock, feature: "employees_management", staffSelf: true },
  { href: "/leave", label: "Leave", icon: CalendarDays, feature: "employees_management", staffSelf: true },
  { href: "/targets", label: "Targets", icon: Target, feature: "employees_management" },
  { href: "/attendance", label: "Attendance", icon: Fingerprint, feature: "attendance" },
  { href: "/payroll", label: "Payroll", icon: ChartNoAxesCombined, feature: "payroll" },
  { href: "/commissions", label: "Commissions", icon: Percent, feature: "job_commissions" },
  { href: "/reports", label: "Reports", icon: ClipboardList, feature: "reports" },
  { href: "/cash-up", label: "Cash-up", icon: Wallet, feature: "cash_up" },
  { href: "/balance-sheet", label: "Finance", icon: ChartNoAxesCombined, feature: "balance_sheet" },
  { href: "/shops", label: "Shops", icon: Store },
  { href: "/profile", label: "Shop details", icon: UserRound, owner: true },
  { href: "/profile", label: "My details", icon: UserRound, staffSelf: true },
  { href: "/staff", label: "Staff access", icon: ShieldCheck, owner: true },
];

const suppliersNav: NavItem = { href: "/suppliers", label: "Suppliers", icon: Truck, feature: "suppliers" };
const warrantiesNav: NavItem = { href: "/warranties", label: "Warranties", icon: ShieldCheck, feature: "warranties" };
const serialsNav: NavItem = { href: "/serials", label: "IMEI stock", icon: Smartphone, feature: "serial_inventory" };
const bayCalendarNav: NavItem = { href: "/bay-calendar", label: "Bay calendar", icon: CalendarDays, feature: "job_bookings" };
const jobBoardNav: NavItem = { href: "/job-board", label: "Job board", icon: LayoutGrid, feature: "job_board" };
const remindersNav: NavItem = { href: "/service-reminders", label: "Service reminders", icon: Bell, feature: "service_reminders" };

export const BUSINESS_PROFILES: Record<BusinessType, BusinessProfile> = {
  garage: {
    type: "garage",
    label: "Garages",
    operationsLabel: "Garage operations",
    billingLabel: "Job cards",
    billingSingular: "Job card",
    openBillsLabel: "Open job cards",
    recentBillsTitle: "Latest job cards",
    recentBillsHint: "Open bills and active work across the counter",
    primaryCta: { href: "/vehicles/admit", label: "Admit vehicle", feature: "admit_vehicle" },
    quickActions: [
      { href: "/vehicles/admit", label: "New admission", feature: "admit_vehicle" },
      { href: "/parts-pos", label: "Instant bill", feature: "billing" },
      { href: "/warranties", label: "Warranties", feature: "warranties" },
      { href: "/parts", label: "Find inventory", feature: "parts_inventory" },
      { href: "/balance-sheet", label: "View finance", feature: "balance_sheet" },
    ],
    defaultFeatures: [
      "admit_vehicle", "admit_repair", "admit_service", "parts_inventory", "suppliers", "customers", "billing", "bill_sms", "bill_profits", "warranties",
      "employees_management", "attendance", "payroll", "balance_sheet", "reports",
    ],
    moduleCatalog: [
      { key: "admit_vehicle", name: "Admit vehicle", group: "Service Intake" },
      { key: "admit_repair", name: "Repair jobs", group: "Service Intake" },
      { key: "admit_service", name: "Service jobs", group: "Service Intake" },
      { key: "admit_combined", name: "Repair and service", group: "Service Intake" },
      { key: "admit_paint", name: "Paint jobs", group: "Service Intake" },
      { key: "admit_photos", name: "Admit photos", group: "Service Intake" },
      { key: "job_board", name: "Job status board", group: "Service Intake" },
      { key: "owner_bill_sms", name: "Owner bill SMS", group: "Service Intake" },
      { key: "job_photos", name: "Job photos", group: "Service Intake" },
      { key: "job_progress", name: "Job progress", group: "Service Intake" },
      { key: "job_videos", name: "Job videos", group: "Service Intake" },
      { key: "job_bookings", name: "Bay calendar", group: "Service Intake" },
      { key: "warranties", name: "Warranties", group: "Service Intake" },
      { key: "parts_inventory", name: "Inventory", group: "Inventory" },
      { key: "suppliers", name: "Suppliers", group: "Inventory" },
      { key: "purchase_orders", name: "Purchase orders", group: "Inventory" },
      { key: "part_fitment", name: "Part fitment / substitutes", group: "Inventory" },
      { key: "station_consumables", name: "Station consumables", group: "Inventory" },
      ...sharedPeopleFinance.map((m) => m.key === "billing" ? { ...m, name: "Job cards" } : m),
      { key: "service_reminders", name: "50-day SMS reminder", group: "Service Intake" },
      { key: "job_commissions", name: "Job commission", group: "Service Intake" },
      { key: "free_service", name: "Free service", group: "Service Intake" },
      { key: "comeback_repair", name: "Comeback repair", group: "Service Intake" },
      { key: "show_bill_technicians", name: "Technicians on the bill", group: "Service Intake" },
      { key: "service_ops_report", name: "Service operations report", group: "Finance" },
      { key: "expense_job_split", name: "Repair / service expenses", group: "Finance" },
      { key: "finance_report_export", name: "Finance report download", group: "Finance" },
      { key: "owe_in_register", name: "Owe-in register", group: "Finance" },
    ],
    navigation: [
      { href: "/dashboard", label: "Overview", icon: Gauge },
      { href: "/vehicles/admit", label: "Admit vehicle", icon: ClipboardList, feature: "admit_vehicle" },
      bayCalendarNav,
      jobBoardNav,
      { href: "/bills", label: "Job cards", icon: ReceiptText, feature: "billing" },
      remindersNav,
      warrantiesNav,
      { href: "/parts-pos", label: "Instant bill", icon: ShoppingBag, feature: "billing" },
      billProfitsNav,
      { href: "/parts", label: "Inventory", icon: Boxes, feature: "parts_inventory" },
      { href: "/station-use", label: "Station use", icon: Droplets, feature: "station_consumables", owner: true },
      suppliersNav,
      ...sharedNavTail,
    ],
    billItemTypes: [
      { value: "labor", label: "Labor", kind: "charge", allowQty: true },
      { value: "part", label: "Inventory", kind: "stock" },
      { value: "discount", label: "Discount", kind: "discount" },
    ],
  },
  ac_service: {
    type: "ac_service",
    label: "A/C repair",
    operationsLabel: "A/C operations",
    billingLabel: "Job cards",
    billingSingular: "Job card",
    openBillsLabel: "Open job cards",
    recentBillsTitle: "Latest job cards",
    recentBillsHint: "Vehicle air-conditioning and appliance repairs",
    primaryCta: { href: "/vehicles/admit", label: "Admit vehicle", feature: "admit_vehicle" },
    quickActions: [
      { href: "/vehicles/admit", label: "Admit vehicle", feature: "admit_vehicle" },
      { href: "/appliances/admit", label: "Admit appliance", feature: "admit_appliance" },
      { href: "/parts-pos", label: "Instant bill", feature: "billing" },
      { href: "/parts", label: "Find inventory", feature: "parts_inventory" },
      { href: "/balance-sheet", label: "View finance", feature: "balance_sheet" },
    ],
    defaultFeatures: [
      "admit_vehicle", "admit_repair", "admit_service", "admit_appliance", "parts_inventory", "suppliers", "customers", "billing", "bill_sms", "bill_profits", "warranties",
      "employees_management", "attendance", "payroll", "balance_sheet", "reports",
    ],
    moduleCatalog: [
      { key: "admit_vehicle", name: "Admit vehicle", group: "Service Intake" },
      { key: "admit_repair", name: "Repair jobs", group: "Service Intake" },
      { key: "admit_service", name: "Service jobs", group: "Service Intake" },
      { key: "admit_appliance", name: "Admit appliance", group: "Service Intake" },
      { key: "job_board", name: "Job status board", group: "Service Intake" },
      { key: "job_photos", name: "Job photos", group: "Service Intake" },
      { key: "job_progress", name: "Job progress", group: "Service Intake" },
      { key: "job_videos", name: "Job videos", group: "Service Intake" },
      { key: "job_bookings", name: "Bay calendar", group: "Service Intake" },
      { key: "warranties", name: "Warranties", group: "Service Intake" },
      { key: "parts_inventory", name: "Inventory", group: "Inventory" },
      { key: "suppliers", name: "Suppliers", group: "Inventory" },
      ...inventoryPlanExtras,
      { key: "station_consumables", name: "Station consumables", group: "Inventory" },
      ...sharedPeopleFinance.map((m) => m.key === "billing" ? { ...m, name: "Job cards" } : m),
      { key: "service_reminders", name: "50-day SMS reminder", group: "Service Intake" },
      { key: "job_commissions", name: "Job commission", group: "Service Intake" },
      { key: "free_service", name: "Free service", group: "Service Intake" },
      { key: "comeback_repair", name: "Comeback repair", group: "Service Intake" },
      { key: "show_bill_technicians", name: "Technicians on the bill", group: "Service Intake" },
      { key: "service_ops_report", name: "Service operations report", group: "Finance" },
      { key: "expense_job_split", name: "Repair / service expenses", group: "Finance" },
      { key: "finance_report_export", name: "Finance report download", group: "Finance" },
      { key: "owe_in_register", name: "Owe-in register", group: "Finance" },
    ],
    navigation: [
      { href: "/dashboard", label: "Overview", icon: Gauge },
      { href: "/vehicles/admit", label: "Admit vehicle", icon: ClipboardList, feature: "admit_vehicle" },
      { href: "/appliances/admit", label: "Admit appliance", icon: AirVent, feature: "admit_appliance" },
      bayCalendarNav,
      jobBoardNav,
      { href: "/bills", label: "Job cards", icon: ReceiptText, feature: "billing" },
      remindersNav,
      warrantiesNav,
      { href: "/parts-pos", label: "Instant bill", icon: ShoppingBag, feature: "billing" },
      billProfitsNav,
      { href: "/parts", label: "Inventory", icon: Boxes, feature: "parts_inventory" },
      { href: "/station-use", label: "Station use", icon: Droplets, feature: "station_consumables", owner: true },
      suppliersNav,
      ...sharedNavTail,
    ],
    billItemTypes: [
      { value: "labor", label: "Labor", kind: "charge", allowQty: true },
      { value: "part", label: "Inventory", kind: "stock" },
      { value: "discount", label: "Discount", kind: "discount" },
    ],
  },
  cctv: {
    type: "cctv",
    label: "CCTV shops",
    operationsLabel: "CCTV operations",
    billingLabel: "Job cards",
    billingSingular: "Job card",
    openBillsLabel: "Open job cards",
    recentBillsTitle: "Latest job cards",
    recentBillsHint: "Home and commercial installations, repairs, and counter sales",
    primaryCta: { href: "/sites/admit", label: "Admit site", feature: "admit_site" },
    quickActions: [
      { href: "/sites/admit", label: "Admit site", feature: "admit_site" },
      { href: "/parts-pos", label: "Instant bill", feature: "billing" },
      { href: "/parts", label: "Find stock", feature: "parts_inventory" },
      { href: "/balance-sheet", label: "View finance", feature: "balance_sheet" },
    ],
    defaultFeatures: [
      "admit_site", "parts_inventory", "suppliers", "customers", "billing", "bill_sms", "bill_profits", "warranties",
      "employees_management", "attendance", "payroll", "balance_sheet", "reports",
    ],
    moduleCatalog: [
      { key: "admit_site", name: "Admit site", group: "Service Intake" },
      { key: "warranties", name: "Warranties", group: "Service Intake" },
      { key: "job_photos", name: "Job photos", group: "Service Intake" },
      { key: "job_videos", name: "Job videos", group: "Service Intake" },
      { key: "job_bookings", name: "Bay calendar", group: "Service Intake" },
      { key: "job_commissions", name: "Job commission", group: "Service Intake" },
      { key: "show_bill_technicians", name: "Technicians on the bill", group: "Service Intake" },
      { key: "comeback_repair", name: "Comeback repair", group: "Service Intake" },
      { key: "line_extra", name: "Line extra", group: "Service Intake" },
      { key: "parts_inventory", name: "Cameras / stock", group: "Inventory" },
      { key: "suppliers", name: "Suppliers", group: "Inventory" },
      ...inventoryPlanExtras,
      { key: "serial_inventory", name: "Serial stock", group: "Inventory" },
      ...sharedPeopleFinance.map((m) => m.key === "billing" ? { ...m, name: "Job cards" } : m),
    ],
    navigation: [
      { href: "/dashboard", label: "Overview", icon: Gauge },
      { href: "/sites/admit", label: "Admit site", icon: Cctv, feature: "admit_site" },
      bayCalendarNav,
      { href: "/bills", label: "Job cards", icon: ReceiptText, feature: "billing" },
      warrantiesNav,
      { href: "/parts-pos", label: "Instant bill", icon: ShoppingBag, feature: "billing" },
      billProfitsNav,
      { href: "/parts", label: "Stock", icon: Boxes, feature: "parts_inventory" },
      { href: "/serials", label: "Serial stock", icon: Cctv, feature: "serial_inventory" },
      suppliersNav,
      ...sharedNavTail,
    ],
    billItemTypes: [
      { value: "labor", label: "Labor", kind: "charge", allowQty: true },
      { value: "part", label: "Inventory", kind: "stock" },
      { value: "discount", label: "Discount", kind: "discount" },
    ],
  },
  paint: {
    type: "paint",
    label: "Paint shops",
    operationsLabel: "Paint operations",
    billingLabel: "Paint jobs",
    billingSingular: "Paint job",
    openBillsLabel: "Open paint jobs",
    recentBillsTitle: "Latest paint jobs",
    recentBillsHint: "Open jobs and colour work across the booth",
    primaryCta: { href: "/vehicles/admit", label: "Admit vehicle", feature: "admit_vehicle" },
    quickActions: [
      { href: "/vehicles/admit", label: "New admission", feature: "admit_vehicle" },
      { href: "/parts-pos", label: "Counter sale", feature: "billing" },
      { href: "/parts", label: "Find a colour", feature: "parts_inventory" },
      { href: "/balance-sheet", label: "View finance", feature: "balance_sheet" },
    ],
    defaultFeatures: [
      "admit_vehicle", "parts_inventory", "suppliers", "customers", "billing", "bill_sms", "bill_profits", "warranties",
      "employees_management", "attendance", "payroll", "balance_sheet", "reports",
    ],
    moduleCatalog: [
      { key: "admit_vehicle", name: "Admit vehicle", group: "Service Intake" },
      { key: "warranties", name: "Warranties", group: "Service Intake" },
      { key: "comeback_repair", name: "Comeback repair", group: "Service Intake" },
      { key: "parts_inventory", name: "Color stock", group: "Inventory" },
      { key: "suppliers", name: "Suppliers", group: "Inventory" },
      ...inventoryPlanExtras,
      { key: "job_bookings", name: "Bay calendar", group: "Service Intake" },
      { key: "job_progress", name: "Job progress", group: "Service Intake" },
      ...sharedPeopleFinance.map((m) => m.key === "billing" ? { ...m, name: "Paint jobs" } : m),
    ],
    navigation: [
      { href: "/dashboard", label: "Overview", icon: Gauge },
      { href: "/vehicles/admit", label: "Admit vehicle", icon: ClipboardList, feature: "admit_vehicle" },
      bayCalendarNav,
      { href: "/bills", label: "Paint jobs", icon: ReceiptText, feature: "billing" },
      warrantiesNav,
      { href: "/parts-pos", label: "Counter sale", icon: ShoppingBag, feature: "billing" },
      billProfitsNav,
      { href: "/parts", label: "Color stock", icon: Boxes, feature: "parts_inventory" },
      suppliersNav,
      ...sharedNavTail,
    ],
    billItemTypes: [
      { value: "labor", label: "Panel", kind: "charge", allowQty: true },
      { value: "part", label: "Color", kind: "stock" },
      { value: "discount", label: "Discount", kind: "discount" },
    ],
  },
  photography: {
    type: "photography",
    label: "Studios",
    operationsLabel: "Studio operations",
    billingLabel: "Orders",
    billingSingular: "Order",
    openBillsLabel: "Open orders",
    recentBillsTitle: "Latest orders",
    recentBillsHint: "Session charges and client payments",
    primaryCta: { href: "/bookings/new", label: "New booking", feature: "photo_bookings" },
    quickActions: [
      { href: "/bookings/new", label: "New booking", feature: "photo_bookings" },
      { href: "/packages", label: "Packages", feature: "photo_packages" },
      { href: "/bills", label: "Take payment", feature: "billing" },
      { href: "/balance-sheet", label: "View finance", feature: "balance_sheet" },
    ],
    defaultFeatures: [
      "photo_bookings", "photo_packages", "customers", "billing", "bill_sms", "bill_profits",
      "employees_management", "attendance", "payroll", "balance_sheet", "reports",
    ],
    moduleCatalog: [
      { key: "photo_bookings", name: "Bookings", group: "Service Intake" },
      { key: "photo_packages", name: "Packages", group: "Service Intake" },
      ...sharedPeopleFinance.map((m) => m.key === "billing" ? { ...m, name: "Orders" } : m),
    ],
    navigation: [
      { href: "/dashboard", label: "Overview", icon: Gauge },
      { href: "/bookings", label: "Bookings", icon: CalendarDays, feature: "photo_bookings" },
      { href: "/packages", label: "Packages", icon: Camera, feature: "photo_packages" },
      { href: "/bills", label: "Orders", icon: ReceiptText, feature: "billing" },
      billProfitsNav,
      ...sharedNavTail,
    ],
    billItemTypes: [
      { value: "session", label: "Session / shoot", kind: "charge" },
      { value: "package", label: "Package", kind: "charge" },
      { value: "print", label: "Prints / products", kind: "charge", allowQty: true },
      { value: "addon", label: "Add-on", kind: "charge" },
      { value: "discount", label: "Discount", kind: "discount" },
    ],
  },
  clothing: {
    type: "clothing",
    label: "Garments",
    operationsLabel: "Garment operations",
    billingLabel: "Sales",
    billingSingular: "Sale",
    openBillsLabel: "Open sales",
    recentBillsTitle: "Latest sales",
    recentBillsHint: "Counter receipts and balances due",
    primaryCta: { href: "/clothing", label: "New sale", feature: "retail_pos" },
    quickActions: [
      { href: "/clothing", label: "New sale", feature: "retail_pos" },
      { href: "/catalog", label: "Catalog", feature: "product_catalog" },
      { href: "/bills", label: "Take payment", feature: "billing" },
      { href: "/balance-sheet", label: "View finance", feature: "balance_sheet" },
    ],
    defaultFeatures: [
      "retail_pos", "product_catalog", "suppliers", "customers", "billing", "bill_sms", "bill_profits",
      "employees_management", "attendance", "payroll", "balance_sheet", "reports",
    ],
    moduleCatalog: [
      { key: "retail_pos", name: "Point of sale", group: "Service Intake" },
      { key: "customer_display", name: "Customer display", group: "Service Intake" },
      { key: "product_catalog", name: "Product catalog", group: "Inventory" },
      { key: "suppliers", name: "Suppliers", group: "Inventory" },
      ...sharedPeopleFinance.map((m) => m.key === "billing" ? { ...m, name: "Sales" } : m),
    ],
    navigation: [
      { href: "/dashboard", label: "Overview", icon: Gauge },
      { href: "/clothing", label: "New sale", icon: ShoppingBag, feature: "retail_pos" },
      { href: "/catalog", label: "Catalog", icon: Package, feature: "product_catalog" },
      { href: "/bills", label: "Sales", icon: ReceiptText, feature: "billing" },
      billProfitsNav,
      suppliersNav,
      ...garmentPeopleNav,
    ],
    billItemTypes: [
      { value: "product", label: "Garment item", kind: "charge", allowQty: true },
      { value: "alteration", label: "Alteration", kind: "charge" },
      { value: "charge", label: "Other charge", kind: "charge" },
      { value: "discount", label: "Discount", kind: "discount" },
    ],
  },
  mobile_shop: {
    type: "mobile_shop",
    label: "Mobile shops",
    operationsLabel: "Mobile shop operations",
    billingLabel: "Sales",
    billingSingular: "Sale",
    openBillsLabel: "Open sales",
    recentBillsTitle: "Latest sales",
    recentBillsHint: "Phones, accessories, and open repairs",
    primaryCta: { href: "/pos", label: "New sale", feature: "billing" },
    quickActions: [
      { href: "/pos", label: "New sale", feature: "billing" },
      { href: "/repairs/new", label: "New repair", feature: "repair_bills" },
      { href: "/serials", label: "IMEI / warranty lookup", feature: "serial_inventory" },
      { href: "/warranties", label: "Warranties", feature: "warranties" },
      { href: "/parts", label: "Find stock", feature: "parts_inventory" },
      { href: "/bills", label: "Take payment", feature: "billing" },
      { href: "/balance-sheet", label: "View finance", feature: "balance_sheet" },
    ],
    defaultFeatures: [
      "parts_inventory", "suppliers", "customers", "billing", "bill_sms", "bill_profits",
      "repair_bills", "warranties",
      "employees_management", "attendance", "payroll", "balance_sheet", "cash_up", "reports",
    ],
    moduleCatalog: [
      { key: "billing", name: "Sales", group: "Service Intake" },
      { key: "repair_bills", name: "Repair", group: "Service Intake" },
      { key: "warranties", name: "Warranties", group: "Service Intake" },
      { key: "parts_inventory", name: "Phones / stock", group: "Inventory" },
      { key: "suppliers", name: "Suppliers", group: "Inventory" },
      ...inventoryPlanExtras,
      { key: "serial_inventory", name: "IMEI / serial stock", group: "Inventory" },
      ...sharedPeopleFinance.filter((m) => m.key !== "billing"),
    ],
    navigation: [
      { href: "/dashboard", label: "Overview", icon: Gauge },
      { href: "/pos", label: "New sale", icon: ShoppingBag, feature: "billing" },
      { href: "/bills", label: "Sales", icon: ReceiptText, feature: "billing" },
      { href: "/repairs", label: "Repair bills", icon: Wrench, feature: "repair_bills" },
      { href: "/warranties", label: "Warranties", icon: ShieldCheck, feature: "warranties" },
      billProfitsNav,
      { href: "/parts", label: "Stock", icon: Boxes, feature: "parts_inventory" },
      serialsNav,
      suppliersNav,
      ...sharedNavTail,
    ],
    billItemTypes: [
      { value: "part", label: "Item", kind: "stock", allowQty: true },
      { value: "charge", label: "Quick job", kind: "charge", allowQty: true },
      { value: "labor", label: "Repair", kind: "charge" },
      { value: "discount", label: "Discount", kind: "discount" },
    ],
  },
  store: {
    type: "store",
    label: "Stores",
    operationsLabel: "Store operations",
    billingLabel: "Sales",
    billingSingular: "Sale",
    openBillsLabel: "Open sales",
    recentBillsTitle: "Latest sales",
    recentBillsHint: "Counter receipts and balances due",
    primaryCta: { href: "/pos", label: "New sale", feature: "billing" },
    quickActions: [
      { href: "/pos", label: "New sale", feature: "billing" },
      { href: "/repairs/new", label: "New repair", feature: "repair_bills" },
      { href: "/serials", label: "IMEI / warranty lookup", feature: "serial_inventory" },
      { href: "/warranties", label: "Warranties", feature: "warranties" },
      { href: "/parts", label: "Find stock", feature: "parts_inventory" },
      { href: "/bills", label: "Take payment", feature: "billing" },
      { href: "/balance-sheet", label: "View finance", feature: "balance_sheet" },
    ],
    defaultFeatures: [
      "parts_inventory", "suppliers", "customers", "billing", "bill_sms", "bill_profits",
      "employees_management", "attendance", "payroll", "balance_sheet", "cash_up", "reports",
    ],
    moduleCatalog: [
      { key: "billing", name: "Sales", group: "Service Intake" },
      { key: "repair_bills", name: "Repair", group: "Service Intake" },
      { key: "warranties", name: "Warranties", group: "Service Intake" },
      { key: "parts_inventory", name: "Stock", group: "Inventory" },
      { key: "suppliers", name: "Suppliers", group: "Inventory" },
      ...inventoryPlanExtras,
      { key: "serial_inventory", name: "IMEI / serial stock", group: "Inventory" },
      ...sharedPeopleFinance.filter((m) => m.key !== "billing"),
    ],
    navigation: [
      { href: "/dashboard", label: "Overview", icon: Gauge },
      { href: "/pos", label: "New sale", icon: ShoppingBag, feature: "billing" },
      { href: "/bills", label: "Sales", icon: ReceiptText, feature: "billing" },
      { href: "/repairs", label: "Repair bills", icon: Wrench, feature: "repair_bills" },
      { href: "/warranties", label: "Warranties", icon: ShieldCheck, feature: "warranties" },
      billProfitsNav,
      { href: "/parts", label: "Stock", icon: Boxes, feature: "parts_inventory" },
      serialsNav,
      suppliersNav,
      ...sharedNavTail,
    ],
    billItemTypes: [
      { value: "part", label: "Item", kind: "stock", allowQty: true },
      { value: "charge", label: "Quick job", kind: "charge", allowQty: true },
      { value: "labor", label: "Repair", kind: "charge" },
      { value: "discount", label: "Discount", kind: "discount" },
    ],
  },
  cottage: {
    type: "cottage",
    label: "Cottages",
    operationsLabel: "Stay operations",
    billingLabel: "Stays billing",
    billingSingular: "Stay bill",
    openBillsLabel: "Open stay bills",
    recentBillsTitle: "Latest stay bills",
    recentBillsHint: "Room charges and guest payments",
    primaryCta: { href: "/stays/new", label: "New stay", feature: "cottage_stays" },
    quickActions: [
      { href: "/stays/new", label: "Check-in / book", feature: "cottage_stays" },
      { href: "/rooms", label: "Rooms", feature: "cottage_rooms" },
      { href: "/bills", label: "Take payment", feature: "billing" },
      { href: "/balance-sheet", label: "View finance", feature: "balance_sheet" },
    ],
    defaultFeatures: [
      "cottage_rooms", "cottage_stays", "customers", "billing", "bill_sms", "bill_profits",
      "employees_management", "attendance", "payroll", "balance_sheet", "reports",
    ],
    moduleCatalog: [
      { key: "cottage_stays", name: "Stays", group: "Service Intake" },
      { key: "cottage_rooms", name: "Rooms", group: "Inventory" },
      ...sharedPeopleFinance.map((m) => m.key === "billing" ? { ...m, name: "Stay billing" } : m),
    ],
    navigation: [
      { href: "/dashboard", label: "Overview", icon: Gauge },
      { href: "/stays", label: "Stays", icon: BedDouble, feature: "cottage_stays" },
      { href: "/rooms", label: "Rooms", icon: Package, feature: "cottage_rooms" },
      { href: "/bills", label: "Billing", icon: ReceiptText, feature: "billing" },
      billProfitsNav,
      ...sharedNavTail,
    ],
    billItemTypes: [
      { value: "room", label: "Room night", kind: "charge", allowQty: true },
      { value: "amenity", label: "Amenity / extras", kind: "charge" },
      { value: "meal", label: "Meals", kind: "charge", allowQty: true },
      { value: "discount", label: "Discount", kind: "discount" },
    ],
  },
  delivery: {
    type: "delivery",
    label: "Delivery",
    operationsLabel: "Delivery",
    billingLabel: "Orders",
    billingSingular: "Order",
    openBillsLabel: "Open orders",
    recentBillsTitle: "Latest orders",
    recentBillsHint: "Trips on the road and what is still owed",
    primaryCta: { href: "/delivery/orders/new", label: "New order", feature: "delivery_orders" },
    quickActions: [
      { href: "/delivery/orders/new", label: "New order", feature: "delivery_orders" },
      { href: "/delivery/lorries", label: "Lorries", feature: "delivery_lorries" },
      { href: "/delivery/orders", label: "Orders", feature: "delivery_orders" },
      { href: "/bills", label: "Payments", feature: "billing" },
    ],
    defaultFeatures: [
      "delivery_orders", "delivery_lorries", "delivery_rates", "customers", "billing", "bill_sms",
      "employees_management", "balance_sheet", "reports",
    ],
    moduleCatalog: [
      { key: "delivery_orders", name: "Orders", group: "Dispatch" },
      { key: "delivery_lorries", name: "Lorries", group: "Dispatch" },
      { key: "delivery_rates", name: "Rate card", group: "Dispatch" },
      ...sharedPeopleFinance
        .filter((item) => item.key !== "attendance" && item.key !== "payroll")
        .map((item) => item.key === "billing" ? { ...item, name: "Payments" } : item.key === "employees_management" ? { ...item, name: "Crew" } : item),
    ],
    navigation: [
      { href: "/delivery", label: "Today", icon: Gauge, feature: "delivery_orders" },
      { href: "/delivery/orders", label: "Orders", icon: ClipboardList, feature: "delivery_orders" },
      { href: "/delivery/lorries", label: "Lorries", icon: Truck, feature: "delivery_lorries" },
      { href: "/delivery/crew", label: "Crew", icon: Users, feature: "employees_management" },
      { href: "/delivery/pay", label: "Salaries", icon: Wallet, feature: "delivery_orders" },
      { href: "/customers", label: "Companies", icon: Contact, feature: "customers" },
      { href: "/delivery/rates", label: "Rate card", icon: Target, feature: "delivery_rates" },
      { href: "/bills", label: "Payments", icon: ReceiptText, feature: "billing" },
      billProfitsNav,
      ...sharedNavTail.filter((item) => !["/my-jobs", "/customers", "/employees", "/shifts", "/leave", "/attendance", "/payroll"].includes(item.href)),
    ],
    billItemTypes: [
      { value: "freight", label: "Freight", kind: "charge" },
      { value: "charge", label: "Other charge", kind: "charge" },
      { value: "discount", label: "Discount", kind: "discount" },
    ],
  },
  tyre: {
    type: "tyre",
    label: "Tyre shops",
    operationsLabel: "Tyre operations",
    billingLabel: "Job cards",
    billingSingular: "Job card",
    openBillsLabel: "Open job cards",
    recentBillsTitle: "Latest job cards",
    recentBillsHint: "Fitments, balancing, and open work",
    primaryCta: { href: "/vehicles/admit", label: "Admit vehicle", feature: "admit_vehicle" },
    quickActions: [
      { href: "/vehicles/admit", label: "New admission", feature: "admit_vehicle" },
      { href: "/parts-pos", label: "Instant bill", feature: "billing" },
      { href: "/parts", label: "Find a tyre", feature: "parts_inventory" },
      { href: "/balance-sheet", label: "View finance", feature: "balance_sheet" },
    ],
    defaultFeatures: [
      "admit_vehicle", "parts_inventory", "suppliers", "customers", "billing", "bill_sms", "bill_profits", "warranties",
      "employees_management", "attendance", "payroll", "balance_sheet", "reports",
    ],
    moduleCatalog: [
      { key: "admit_vehicle", name: "Admit vehicle", group: "Service Intake" },
      { key: "warranties", name: "Warranties", group: "Service Intake" },
      { key: "comeback_repair", name: "Comeback repair", group: "Service Intake" },
      { key: "parts_inventory", name: "Tyres / parts", group: "Inventory" },
      { key: "suppliers", name: "Suppliers", group: "Inventory" },
      ...inventoryPlanExtras,
      { key: "job_bookings", name: "Bay calendar", group: "Service Intake" },
      ...sharedPeopleFinance.map((m) => m.key === "billing" ? { ...m, name: "Job cards" } : m),
    ],
    navigation: [
      { href: "/dashboard", label: "Overview", icon: Gauge },
      { href: "/vehicles/admit", label: "Admit vehicle", icon: ClipboardList, feature: "admit_vehicle" },
      bayCalendarNav,
      { href: "/bills", label: "Job cards", icon: ReceiptText, feature: "billing" },
      warrantiesNav,
      { href: "/parts-pos", label: "Instant bill", icon: ShoppingBag, feature: "billing" },
      billProfitsNav,
      { href: "/parts", label: "Tyres", icon: Boxes, feature: "parts_inventory" },
      suppliersNav,
      ...sharedNavTail,
    ],
    billItemTypes: [
      { value: "labor", label: "Labor", kind: "charge" },
      { value: "part", label: "Tyre / part", kind: "stock" },
      { value: "discount", label: "Discount", kind: "discount" },
    ],
  },
  device_repair: {
    type: "device_repair",
    label: "Device repair",
    operationsLabel: "Repair operations",
    billingLabel: "Repair tickets",
    billingSingular: "Repair ticket",
    openBillsLabel: "Open tickets",
    recentBillsTitle: "Latest tickets",
    recentBillsHint: "Phones, appliances, and open repairs",
    primaryCta: { href: "/vehicles/admit", label: "Admit device", feature: "admit_vehicle" },
    quickActions: [
      { href: "/vehicles/admit", label: "New ticket", feature: "admit_vehicle" },
      { href: "/parts-pos", label: "Instant bill", feature: "billing" },
      { href: "/parts", label: "Find a spare", feature: "parts_inventory" },
      { href: "/balance-sheet", label: "View finance", feature: "balance_sheet" },
    ],
    defaultFeatures: [
      "admit_vehicle", "parts_inventory", "suppliers", "customers", "billing", "bill_sms", "bill_profits", "warranties",
      "employees_management", "attendance", "payroll", "balance_sheet", "reports",
    ],
    moduleCatalog: [
      { key: "admit_vehicle", name: "Admit device", group: "Service Intake" },
      { key: "warranties", name: "Warranties", group: "Service Intake" },
      { key: "comeback_repair", name: "Comeback repair", group: "Service Intake" },
      { key: "parts_inventory", name: "Spares", group: "Inventory" },
      { key: "suppliers", name: "Suppliers", group: "Inventory" },
      ...inventoryPlanExtras,
      { key: "serial_inventory", name: "IMEI / serial stock", group: "Inventory" },
      { key: "job_bookings", name: "Bay calendar", group: "Service Intake" },
      ...sharedPeopleFinance.map((m) => m.key === "billing" ? { ...m, name: "Repair tickets" } : m),
    ],
    navigation: [
      { href: "/dashboard", label: "Overview", icon: Gauge },
      { href: "/vehicles/admit", label: "Admit device", icon: ClipboardList, feature: "admit_vehicle" },
      bayCalendarNav,
      { href: "/bills", label: "Tickets", icon: ReceiptText, feature: "billing" },
      warrantiesNav,
      { href: "/parts-pos", label: "Instant bill", icon: ShoppingBag, feature: "billing" },
      billProfitsNav,
      { href: "/parts", label: "Spares", icon: Boxes, feature: "parts_inventory" },
      serialsNav,
      suppliersNav,
      ...sharedNavTail,
    ],
    billItemTypes: [
      { value: "labor", label: "Labor", kind: "charge" },
      { value: "part", label: "Spare", kind: "stock" },
      { value: "discount", label: "Discount", kind: "discount" },
    ],
  },
  salon: {
    type: "salon",
    label: "Salons",
    operationsLabel: "Salon operations",
    billingLabel: "Orders",
    billingSingular: "Order",
    openBillsLabel: "Open orders",
    recentBillsTitle: "Latest orders",
    recentBillsHint: "Appointments, retail, and balances due",
    primaryCta: { href: "/bookings/new", label: "New appointment", feature: "photo_bookings" },
    quickActions: [
      { href: "/bookings/new", label: "New appointment", feature: "photo_bookings" },
      { href: "/pos", label: "Retail sale", feature: "retail_pos" },
      { href: "/bills", label: "Take payment", feature: "billing" },
      { href: "/balance-sheet", label: "View finance", feature: "balance_sheet" },
    ],
    defaultFeatures: [
      "photo_bookings", "photo_packages", "retail_pos", "product_catalog", "customers", "billing", "bill_sms", "bill_profits",
      "employees_management", "attendance", "payroll", "balance_sheet", "reports",
    ],
    moduleCatalog: [
      { key: "photo_bookings", name: "Appointments", group: "Service Intake" },
      { key: "photo_packages", name: "Packages", group: "Service Intake" },
      { key: "retail_pos", name: "Point of sale", group: "Service Intake" },
      { key: "product_catalog", name: "Retail catalog", group: "Inventory" },
      ...sharedPeopleFinance.map((m) => m.key === "billing" ? { ...m, name: "Orders" } : m),
    ],
    navigation: [
      { href: "/dashboard", label: "Overview", icon: Gauge },
      { href: "/bookings", label: "Appointments", icon: CalendarDays, feature: "photo_bookings" },
      { href: "/packages", label: "Packages", icon: Camera, feature: "photo_packages" },
      { href: "/pos", label: "Retail sale", icon: ShoppingBag, feature: "retail_pos" },
      { href: "/catalog", label: "Catalog", icon: Package, feature: "product_catalog" },
      { href: "/bills", label: "Orders", icon: ReceiptText, feature: "billing" },
      billProfitsNav,
      ...garmentPeopleNav,
    ],
    billItemTypes: [
      { value: "session", label: "Service", kind: "charge" },
      { value: "package", label: "Package", kind: "charge" },
      { value: "product", label: "Retail product", kind: "charge", allowQty: true },
      { value: "addon", label: "Add-on", kind: "charge" },
      { value: "discount", label: "Discount", kind: "discount" },
    ],
  },
  wholesale: {
    type: "wholesale",
    label: "Wholesale",
    operationsLabel: "Wholesale",
    billingLabel: "Sales",
    billingSingular: "Sale",
    openBillsLabel: "Open sales",
    recentBillsTitle: "Latest sales",
    recentBillsHint: "Cash sales and credit still to collect",
    primaryCta: { href: "/pos", label: "New sale", feature: "billing" },
    quickActions: [
      { href: "/pos", label: "New sale", feature: "billing" },
      { href: "/customers", label: "Credit customers", feature: "customers" },
      { href: "/wholesale/reorder", label: "Reorder list", feature: "parts_inventory" },
      { href: "/parts", label: "Find stock", feature: "parts_inventory" },
      { href: "/bills", label: "Take payment", feature: "billing" },
      { href: "/wholesale/owners", label: "Owner split", feature: "balance_sheet" },
    ],
    defaultFeatures: [
      "parts_inventory", "suppliers", "purchase_orders", "customers", "billing", "bill_sms", "bill_profits",
      "employees_management", "attendance", "payroll", "balance_sheet", "cash_up", "reports", "sold_inventory_report",
    ],
    moduleCatalog: [
      { key: "billing", name: "Sales", group: "Service Intake" },
      { key: "parts_inventory", name: "Stock", group: "Inventory" },
      { key: "suppliers", name: "Suppliers", group: "Inventory" },
      { key: "purchase_orders", name: "Purchase orders", group: "Inventory" },
      ...sharedPeopleFinance.filter((m) => m.key !== "billing"),
    ],
    navigation: [
      { href: "/dashboard", label: "Overview", icon: Gauge },
      { href: "/pos", label: "New sale", icon: ShoppingBag, feature: "billing" },
      { href: "/bills", label: "Sales", icon: ReceiptText, feature: "billing" },
      billProfitsNav,
      { href: "/wholesale/reorder", label: "Reorder", icon: Package, feature: "parts_inventory" },
      { href: "/parts", label: "Stock", icon: Boxes, feature: "parts_inventory" },
      suppliersNav,
      { href: "/wholesale/owners", label: "Owners", icon: Percent, owner: true },
      { href: "/wholesale/targets", label: "Targets", icon: Target, feature: "billing" },
      { href: "/wholesale/salaries", label: "Salaries", icon: Banknote, feature: "employees_management", owner: true },
      ...sharedNavTail,
    ],
    billItemTypes: [
      { value: "part", label: "Item", kind: "stock", allowQty: true },
      { value: "discount", label: "Discount", kind: "discount" },
    ],
  },
};

export const BUSINESS_TYPE_OPTIONS: Array<{ value: BusinessType; label: string }> = [
  { value: "garage", label: "Garages" },
  { value: "ac_service", label: "A/C repair" },
  { value: "cctv", label: "CCTV shops" },
  { value: "tyre", label: "Tyre shops" },
  { value: "device_repair", label: "Device repair" },
  { value: "paint", label: "Paint shops" },
  { value: "photography", label: "Studios" },
  { value: "clothing", label: "Garments" },
  { value: "store", label: "Stores" },
  { value: "mobile_shop", label: "Mobile shops" },
  { value: "salon", label: "Salons" },
  { value: "cottage", label: "Cottages" },
  { value: "delivery", label: "Delivery" },
  { value: "wholesale", label: "Wholesale" },
];

/** Display-only labels stored on tenants.plan — does not gate features. */
export const PLAN_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "garage-pro", label: "Garage Pro" },
  { value: "paint-pro", label: "Paint Pro" },
  { value: "studio-pro", label: "Studio Pro" },
  { value: "retail-pro", label: "Retail Pro" },
  { value: "store-pro", label: "Store Pro" },
  { value: "mobile-pro", label: "Mobile Pro" },
  { value: "stay-pro", label: "Stay Pro" },
  { value: "salon-pro", label: "Salon Pro" },
  { value: "repair-pro", label: "Repair Pro" },
  { value: "ac-pro", label: "A/C Pro" },
  { value: "cctv-pro", label: "CCTV Pro" },
  { value: "haul-pro", label: "Haul Pro" },
  { value: "wholesale-pro", label: "Wholesale Pro" },
  { value: "Growth", label: "Growth" },
  { value: "Trial", label: "Trial" },
  { value: "Custom", label: "Custom" },
];

export const PAYMENT_PLAN_OPTIONS: Array<{ value: "monthly" | "yearly"; label: string }> = [
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
];

export function defaultPlanFor(type: BusinessType): string {
  return matchPlan(type);
}

function matchPlan(type: BusinessType): string {
  switch (type) {
    case "photography":
      return "studio-pro";
    case "clothing":
      return "retail-pro";
    case "store":
      return "store-pro";
    case "mobile_shop":
      return "mobile-pro";
    case "cottage":
      return "stay-pro";
    case "salon":
      return "salon-pro";
    case "device_repair":
      return "repair-pro";
    case "ac_service":
      return "ac-pro";
    case "cctv":
      return "cctv-pro";
    case "paint":
      return "paint-pro";
    case "delivery":
      return "haul-pro";
    case "wholesale":
      return "wholesale-pro";
    default:
      return "garage-pro";
  }
}

export function usesVehicleJobs(type?: string | null): boolean {
  return type === "garage" || type === "tyre" || type === "device_repair" || type === "ac_service" || type === "paint";
}

export function usesLaborCatalog(type?: string | null): boolean {
  return type === "garage" || type === "paint" || type === "ac_service" || type === "cctv";
}

export function usesSiteJobs(type?: string | null): boolean {
  return type === "cctv";
}

export function usesServiceAddonWorkspace(type?: string | null): boolean {
  return type === "garage" || type === "paint" || type === "ac_service";
}

export function usesStoreCounter(type?: string | null): boolean {
  return type === "store" || type === "mobile_shop" || type === "wholesale";
}

export function isLowStock(type: string | null | undefined, qty: number): boolean {
  if (type === "wholesale") return qty < 50;
  if (type === "paint") return qty <= 250;
  return qty <= 5;
}

export function usesCounterHome(type?: string | null, features: string[] = []): boolean {
  if (type === "mobile_shop") return true;
  return type === "store" && features.includes("repair_bills");
}

export function usesDeviceJobs(type?: string | null): boolean {
  return type === "device_repair";
}

export function optionalFeaturesFor(type?: string | null): FeatureKey[] {
  if (type === "store") return ["repair_bills", "warranties", "purchase_orders", "part_fitment", "serial_inventory", "bill_whatsapp", "advance_payment", "bill_signatures", "bank_details", "line_discounts", "line_vat", "sold_inventory_report"];
  if (type === "mobile_shop") return ["purchase_orders", "part_fitment", "serial_inventory", "bill_whatsapp", "advance_payment", "bill_signatures", "bank_details", "line_discounts", "line_vat", "sold_inventory_report"];
  if (type === "garage") {
    return [
      "owner_bill_sms", "service_ops_report", "job_photos", "job_videos", "job_commissions",
      "free_service", "comeback_repair", "show_bill_technicians", "line_discounts", "line_vat",
      "admit_combined", "admit_paint", "admit_photos",
      "job_board", "job_bookings", "service_reminders",
      "purchase_orders", "part_fitment", "cash_up", "bill_whatsapp", "advance_payment", "bill_signatures", "bank_details", "station_consumables",
      "expense_job_split", "finance_report_export", "owe_in_register", "job_progress", "sold_inventory_report",
    ];
  }
  if (type === "tyre") return ["comeback_repair", "sold_inventory_report", "job_bookings", "purchase_orders", "part_fitment", "cash_up", "bill_whatsapp", "advance_payment", "bill_signatures", "bank_details", "line_discounts", "line_vat"];
  if (type === "paint") return ["comeback_repair", "sold_inventory_report", "job_progress", "job_bookings", "purchase_orders", "part_fitment", "cash_up", "bill_whatsapp", "advance_payment", "bill_signatures", "bank_details", "line_discounts", "line_vat"];
  if (type === "device_repair") return ["comeback_repair", "sold_inventory_report", "job_bookings", "purchase_orders", "part_fitment", "serial_inventory", "cash_up", "bill_whatsapp", "advance_payment", "bill_signatures", "bank_details", "line_discounts", "line_vat"];
  if (type === "ac_service") {
    return [
      "job_photos", "job_videos", "job_commissions",
      "free_service", "comeback_repair", "show_bill_technicians", "line_discounts", "line_vat",
      "job_board", "job_bookings", "service_reminders", "station_consumables",
      "service_ops_report", "expense_job_split", "finance_report_export", "owe_in_register", "job_progress", "sold_inventory_report",
      "purchase_orders", "part_fitment", "cash_up", "bill_whatsapp", "advance_payment", "bill_signatures", "bank_details",
    ];
  }
  if (type === "cctv") {
    return [
      "job_photos", "job_videos", "job_commissions", "show_bill_technicians", "comeback_repair",
      "line_discounts", "line_vat", "line_extra", "job_bookings", "serial_inventory", "sold_inventory_report",
      "purchase_orders", "part_fitment", "cash_up", "bill_whatsapp", "advance_payment", "bill_signatures", "bank_details",
    ];
  }
  if (type === "clothing") return ["customer_display", "cash_up", "bill_whatsapp", "advance_payment", "bill_signatures", "bank_details", "line_discounts", "line_vat", "sold_inventory_report"];
  if (type === "wholesale") return ["line_discounts", "line_vat", "bill_whatsapp", "advance_payment", "bill_signatures", "bank_details"];
  return ["cash_up", "bill_whatsapp", "advance_payment", "bill_signatures", "bank_details", "line_discounts", "line_vat", "sold_inventory_report"];
}

export function allowsPaintJobs(type?: string | null, features: string[] = []): boolean {
  return type === "garage" && features.includes("admit_paint");
}

export function allowsServiceJobs(type?: string | null, features: string[] = []): boolean {
  if (type !== "garage" && type !== "ac_service") return type === "paint" || type === "tyre" || type === "device_repair";
  const hasLocks = features.includes("admit_repair") || features.includes("admit_service");
  if (!hasLocks) return true;
  return features.includes("admit_service");
}

export function allowsCombinedJobs(type?: string | null, features: string[] = []): boolean {
  return type === "garage"
    && features.includes("admit_combined")
    && allowsRepairJobs(type, features)
    && allowsServiceJobs(type, features);
}

export function allowsRepairJobs(type?: string | null, features: string[] = []): boolean {
  if (type !== "garage" && type !== "ac_service") return true;
  const hasLocks = features.includes("admit_repair") || features.includes("admit_service");
  if (!hasLocks) return true;
  return features.includes("admit_repair");
}

export const APPLIANCE_TYPE_LABELS: Record<string, string> = {
  split_ac: "Split AC",
  window_ac: "Window AC",
  cassette: "Cassette AC",
  fridge: "Fridge",
  freezer: "Freezer",
  other: "Other",
};

export function applianceTypeLabel(type?: string | null, name?: string | null): string {
  if (type && APPLIANCE_TYPE_LABELS[type]) return APPLIANCE_TYPE_LABELS[type];
  if (name) return name;
  return "Appliance";
}

export function jobSubjectLine(vehicle?: {
  number_plate?: string | null;
  asset_kind?: string | null;
  appliance_type?: string | null;
  appliance_type_name?: string | null;
  site_type?: string | null;
} | null): string {
  if (!vehicle?.number_plate) return "—";
  if (vehicle.asset_kind === "appliance") {
    return `${applianceTypeLabel(vehicle.appliance_type, vehicle.appliance_type_name)} · ${vehicle.number_plate}`;
  }
  if (vehicle.asset_kind === "site") {
    const kind = vehicle.site_type === "commercial" ? "Commercial" : "Home";
    return `${kind} · ${vehicle.number_plate}`;
  }
  return vehicle.number_plate;
}

export function profileFor(type?: string | null): BusinessProfile {
  if (type && type in BUSINESS_PROFILES) {
    return BUSINESS_PROFILES[type as BusinessType];
  }
  return BUSINESS_PROFILES.garage;
}

export function billLinePresentation(item: {
  description: string;
  included_services?: string[] | null;
}): { title: string; inclusions: string[] } {
  if (Array.isArray(item.included_services) && item.included_services.length > 0) {
    const names = item.included_services.map((name) => String(name).trim()).filter(Boolean);
    return {
      title: names.length > 0 ? `${item.description} (${names.join(", ")})` : item.description,
      inclusions: [],
    };
  }
  const match = item.description.match(/^(.*?)\s*\(includes\s+(.+)\)\s*$/i);
  if (match) {
    const names = match[2].split(/\s*,\s*/).map((name) => name.trim()).filter(Boolean);
    return {
      title: names.length > 0 ? `${match[1].trim()} (${names.join(", ")})` : match[1].trim(),
      inclusions: [],
    };
  }
  return { title: item.description, inclusions: [] };
}

export function billItemLabel(
  type: string,
  profile?: BusinessProfile | null,
  t?: (key: string, replacements?: Record<string, string | number>) => string,
): string {
  const match = profile?.billItemTypes.find((item) => item.value === type);
  const english = match
    ? match.label
    : type === "customer_part"
      ? "Customer part"
      : type === "service" || type === "service_addon"
        ? "Service"
        : type === "charge"
          ? "Service / charge"
          : type.replaceAll("_", " ");
  return t ? t(`terms.${english}`) : english;
}

export const PAINT_PANEL_NAMES = [
  "Front bumper",
  "Rear bumper",
  "Bonnet",
  "Roof",
  "Boot lid",
  "Door",
  "Front fender",
  "Rear quarter",
  "Pillar",
  "Mirror cover",
  "Sill",
  "Alloy wheel",
] as const;

/** Inventory / parts first, other charges, labor, discount last. Panel groups stay together.
 *  Two prices for one part stay in the order they were billed: oldest price, then the new price. */
export function sortBillItems<T extends { id: number; type: string; panel_group_id?: string | null; part_id?: number | null }>(items: T[]): T[] {
  const firstId = new Map<string, number>();
  for (const item of items) {
    const key = item.panel_group_id || `item-${item.id}`;
    const current = firstId.get(key);
    if (current === undefined || item.id < current) firstId.set(key, item.id);
  }

  const rank = (type: string) => {
    if (type === "part" || type === "customer_part") return 1;
    if (type === "labor") return 3;
    if (type === "discount") return 4;
    return 2;
  };

  return [...items].sort((a, b) => {
    if (a.part_id != null && a.part_id === b.part_id && !a.panel_group_id && !b.panel_group_id) {
      return a.id - b.id;
    }
    const aKey = a.panel_group_id || `item-${a.id}`;
    const bKey = b.panel_group_id || `item-${b.id}`;
    const aFirst = firstId.get(aKey) ?? a.id;
    const bFirst = firstId.get(bKey) ?? b.id;
    if (aFirst !== bFirst) return aFirst - bFirst;
    if (a.panel_group_id && a.panel_group_id === b.panel_group_id) return a.id - b.id;
    const byType = rank(a.type) - rank(b.type);
    return byType !== 0 ? byType : a.id - b.id;
  });
}
