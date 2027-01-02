"use client";

import { FormEvent, Fragment, type MouseEvent as ReactMouseEvent, ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ChevronDown, CreditCard, Lock, MessageCircle, MessageSquare, Percent, Plus, Printer, RotateCcw, ShieldCheck, Trash2, X } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { EmployeePicker } from "@/components/employee-picker";
import { LaborCatalogPicker, type LaborCategory } from "@/components/labor-catalog-picker";
import { buttonClass, ConfirmModal, ErrorMessage, inputClass, PageState, Panel } from "@/components/ui";
import { api, currentUser, formatDate, isMultiBranch, mediaUrl, money, SessionPayload, storeSession, Tenant } from "@/lib/api";
import { APPLIANCE_TYPE_LABELS, applianceTypeLabel, billItemLabel, billLinePresentation, jobSubjectLine, PAINT_PANEL_NAMES, profileFor, sortBillItems, usesLaborCatalog, usesServiceAddonWorkspace, usesSiteJobs, usesStoreCounter, usesVehicleJobs } from "@/lib/business-profiles";
import { warrantyLabel } from "@/lib/warranty";
import { billNetTotal, billStamp, billStampDateLabel, billStatusLabel, garageBillPdfTitle, latestPaymentAt } from "@/lib/bill-stamp";
import { BillStatusSeal } from "@/components/bill-status-seal";
import { BillWatermark } from "@/components/bill-watermark";
import { BillPrintClose } from "@/components/bill-print-close";
import { WholesaleApprovePanel, WholesaleBillMeta, WholesaleDeliveryDate, WholesaleOutstandingTable, WholesaleRejectedPanel, WholesaleReturnPanel, type OutstandingRow, type ReturnInvoice } from "@/components/wholesale-bill-extra";
import { BillingBranchBanner } from "@/components/branch-chip";
import { WarrantyFields, warrantyFromForm } from "@/components/warranty-fields";
import { JobPhotos } from "@/components/job-photos";
import { JobProgress } from "@/components/job-progress";
import { JobVideos } from "@/components/job-videos";
import { useLocale, useT } from "@/lib/locale";
import { formatStockQty, stockAllowsDecimal, stockUnitLabel } from "@/lib/stock-unit";
import { billShareUrl, whatsappHref } from "@/lib/whatsapp";

type Part = { id: number; name: string; price: string; cost_price?: string | number | null; pending_price?: string | null; pending_price_at_qty?: string | number | null; stock_qty: number; stock_unit?: string | null; sku?: string | null; barcode?: string | null; brand?: string; serialized?: boolean };

type CustomerMatch = {
  id: number;
  name: string;
  phone?: string | null;
  address?: string | null;
  vehicles_count?: number;
};

function partPriceLabel(part: Part): string {
  const oldLeft = Math.max(0, Number(part.stock_qty) - Number(part.pending_price_at_qty ?? 0));
  if (part.pending_price == null || oldLeft <= 0.0001) return money(part.pending_price ?? part.price);
  return `${money(part.price)} · then ${money(part.pending_price)}`;
}

const COMMISSION_LINE_TYPES = new Set(["labor", "service_addon", "service", "charge"]);

function commissionSharePercent(
  item: { type: string; section?: string | null },
  jobKind: string | null | undefined,
  rules: { service_share_percent: number; repair_share_percent: number },
): number {
  if (!COMMISSION_LINE_TYPES.has(item.type)) return 0;
  if (jobKind === "service") return rules.service_share_percent;
  if (jobKind === "repair" || jobKind === "parts_sale") return rules.repair_share_percent;
  return item.section === "service" ? rules.service_share_percent : rules.repair_share_percent;
}
type ComposerLabor = { key: string; laborItemId: string; name: string; hours: string; rate: number };
type ComposerMaterial = { key: string; partId: number; name: string; qty: string; unitPrice: number; stock: number; cost: number; shopUse: boolean };
type ServiceAddon = {
  id: number;
  name: string;
  price: string;
  is_full_service: boolean;
  active: boolean;
  inclusions?: Array<{ id: number; name: string }>;
  vehicle_prices?: Array<{ service_vehicle_class_id: number; price: string | null; offered: boolean }>;
};
type VehicleClassRow = {
  id: number;
  name: string;
  active: boolean;
};
type DiscountTypeRow = {
  id: number;
  name: string;
  mode: "amount" | "percent";
  value: string | number;
  active: boolean;
};
type Bill = {
  id: number;
  bill_number: string;
  share_token?: string | null;
  status: string;
  admission_date?: string | null;
  quotation_date?: string | null;
  delivery_date?: string | null;
  sales_ref?: { id: number; name: string; phone?: string | null } | null;
  rejection_comment?: string | null;
  customer_outstanding?: OutstandingRow[] | null;
  return_invoices?: ReturnInvoice[] | null;
  returned_quantities?: Record<string, string | number> | null;
  created_at?: string | null;
  job_kind?: string | null;
  paint_mode?: string | null;
  service_vehicle_class_id?: number | null;
  service_vehicle_class?: { id: number; name: string } | null;
  hide_amounts?: boolean;
  delivery_month?: { customer_id: number; lorry_id?: number | null; year: number; month: number } | null;
  is_free?: boolean;
  is_comeback?: boolean;
  free_reason?: string | null;
  owe_in_due_date?: string | null;
  subtotal: string;
  total_deductions: string;
  vat_rate?: string | number | null;
  sscl_rate?: string | number | null;
  vat_amount?: string | number | null;
  sscl_amount?: string | number | null;
  amount_paid: string;
  amount_refunded?: string | number;
  balance_due: string;
  customer_balance?: string | number;
  driver_name?: string | null;
  driver_phone?: string | null;
  mileage?: number | string | null;
  next_service_mileage?: number | string | null;
  next_service_due_on?: string | null;
  floor_status?: string | null;
  odometer?: number | string | null;
  notes?: string | null;
  internal_notes?: string | null;
  additional_note_color?: string | null;
  warranty_months?: number | null;
  warranty_starts_on?: string | null;
  warranty_until?: string | null;
  service_place?: "workshop" | "on_site" | null;
  customer: { id?: number; name: string; phone?: string | null; address?: string | null } | null;
  vehicle: { number_plate: string; chassis_number?: string | null; make?: string | null; model?: string | null; year?: number | string | null; asset_kind?: string | null; appliance_type?: string | null; appliance_type_name?: string | null; site_type?: "home" | "commercial" | string | null; fault_description?: string | null } | null;
  employees?: Array<{
    id: number;
    name: string;
    position?: string | null;
    commission_percent?: string | number | null;
    pivot?: { commission_amount?: string | number | null; commission_deducted_at?: string | null };
  }>;
  items: Array<{
    id: number;
    type: string;
    section?: string | null;
    description: string;
    included_services?: string[] | null;
    quantity: string;
    unit_price: string;
    discount_percent?: string | number | null;
    line_vat?: string | number | null;
    line_discount?: string | number | null;
    line_extra?: string | number | null;
    is_free?: boolean;
    shop_use?: boolean;
    purchase_unit_cost?: string | number | null;
    below_cost?: boolean;
    line_total: string;
    employee_id?: number | null;
    technician_name?: string | null;
    commission_amount?: string | number | null;
    part_id?: number | null;
    part?: { id?: number; stock_unit?: string | null } | null;
    panel_group_id?: string | null;
    panel_name?: string | null;
    warranty_months?: number | null;
    warranty_starts_on?: string | null;
    warranty_until?: string | null;
  }>;
  payments: Array<{
    id: number;
    amount: string;
    method: string;
    paid_at: string;
    reference?: string | null;
    cheque_number?: string | null;
    cheque_date?: string | null;
    cheque_status?: string | null;
    cleared_on?: string | null;
  }>;
  refunds?: Array<{
    id: number;
    refunded_at: string;
    reason: string;
    method: string;
    amount: string;
    items?: Array<{
      id: number;
      bill_item_id: number;
      quantity: string;
      amount: string;
      disposition: string;
      bill_item?: { description?: string | null; type?: string } | null;
    }>;
  }>;
  has_pending_cheque?: boolean;
  pending_cheque_date?: string | null;
  refund_status?: string;
  branch?: { id: number; name: string; address?: string | null; phone?: string | null } | null;
};

type RefundDraftLine = {
  bill_item_id: number;
  selected: boolean;
  quantity: string;
  disposition: "restock" | "write_off" | "none";
  maxQty: number;
  soldQty: number;
  netTotal: number;
  refundedAmount: number;
  unitPrice: number;
  description: string;
  type: string;
  canRestock: boolean;
};

const REFUND_CHARGE_TYPES = ["labor", "charge", "part", "service", "service_addon", "session", "package", "print", "addon", "product", "alteration", "room", "amenity", "meal"];
const headerInputClass = "no-print mt-1 h-8 w-full border border-[#c9c5b9] bg-white px-2 text-[12px] normal-case outline-none focus:border-[#167c73]";
const headerSideButton = "inline-flex h-8 min-w-[4.5rem] items-center justify-center border px-2 text-[10px] font-bold uppercase leading-none";

function HeaderField({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <label className={`block min-w-0 text-[9px] font-bold uppercase tracking-wide text-[#6f746e] ${className ?? ""}`}>
      {label}
      {children}
    </label>
  );
}

function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function lineNetRefund(item: { type: string; is_free?: boolean; shop_use?: boolean; line_total: string }, items: Array<{ type: string; is_free?: boolean; shop_use?: boolean; line_total: string }>, bill: { is_free?: boolean; is_comeback?: boolean; vat_amount?: string | number | null; sscl_amount?: string | number | null }) {
  if (item.is_free || item.shop_use || bill.is_comeback || !REFUND_CHARGE_TYPES.includes(item.type)) return 0;
  const charges = items
    .filter((row) => REFUND_CHARGE_TYPES.includes(row.type) && !row.is_free && !row.shop_use)
    .reduce((sum, row) => sum + Number(row.line_total), 0);
  if (charges <= 0) return 0;
  const discounts = items
    .filter((row) => row.type === "discount")
    .reduce((sum, row) => sum + Number(row.line_total), 0);
  const taxable = Math.max(0, charges - discounts);
  const net = bill.is_free || bill.is_comeback ? 0 : taxable + Number(bill.vat_amount || 0) + Number(bill.sscl_amount || 0);
  return roundMoney((Number(item.line_total) / charges) * net);
}

function draftRefundAmount(line: RefundDraftLine) {
  const quantity = Number(line.quantity || 0);
  if (quantity <= 0 || line.soldQty <= 0) return 0;
  if (Math.abs(quantity - line.maxQty) < 0.00001) {
    return Math.max(0, roundMoney(line.netTotal - line.refundedAmount));
  }
  return Math.max(0, roundMoney(line.netTotal * (quantity / line.soldQty)));
}

type PendingDelete =
  | { kind: "item"; id: number; label: string }
  | { kind: "payment"; id: number; method: string; amount: string };

function lineSection(item: { type: string; section?: string | null }, jobKind?: string | null) {
  if (item.section === "service" || item.section === "repair" || item.section === "discount") return item.section;
  if (item.type === "discount") return "discount";
  if (item.type === "service_addon" || item.type === "service" || item.type === "charge") return "service";
  if (item.type === "labor") return "repair";
  return jobKind === "service" ? "service" : "repair";
}

export default function BillDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const t = useT();
  const { locale } = useLocale();
  const [bill, setBill] = useState<Bill | null>(null);
  const [parts, setParts] = useState<Part[]>([]);
  const [addons, setAddons] = useState<ServiceAddon[]>([]);
  const [vehicleClasses, setVehicleClasses] = useState<VehicleClassRow[]>([]);
  const [discountTypes, setDiscountTypes] = useState<DiscountTypeRow[]>([]);
  const [selectedDiscountTypeId, setSelectedDiscountTypeId] = useState("");
  const [lineDiscountPercent, setLineDiscountPercent] = useState("");
  const [addonQty, setAddonQty] = useState("1");
  const [serviceCustom, setServiceCustom] = useState(false);
  const [customServiceName, setCustomServiceName] = useState("");
  const [customServicePrice, setCustomServicePrice] = useState("");
  const [addingCustomService, setAddingCustomService] = useState(false);
  const [itemQty, setItemQty] = useState("1");
  const [itemSerials, setItemSerials] = useState("");
  const [addingAddonId, setAddingAddonId] = useState<number | null>(null);
  const [serviceAddMode, setServiceAddMode] = useState<"services" | "inventory" | "discount">("services");
  const [combinedSection, setCombinedSection] = useState<"service" | "repair" | "discount">("service");
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"item" | "payment">("item");
  const [floorPane, setFloorPane] = useState<"work" | "pay">("work");
  const [type, setType] = useState<string>("");
  const [partQuery, setPartQuery] = useState("");
  const [selectedPartId, setSelectedPartId] = useState("");
  const [outsidePart, setOutsidePart] = useState(false);
  const [customerPart, setCustomerPart] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [pendingClose, setPendingClose] = useState(false);
  const [pendingOweIn, setPendingOweIn] = useState(false);
  const [oweInDate, setOweInDate] = useState("");
  const [oweInMenu, setOweInMenu] = useState(false);
  const closeMenuRef = useRef<HTMLDivElement>(null);
  const [closing, setClosing] = useState(false);
  const [markingOweIn, setMarkingOweIn] = useState(false);
  const [sendingSms, setSendingSms] = useState(false);
  const [smsNotice, setSmsNotice] = useState("");
  const [refundOpen, setRefundOpen] = useState(false);
  const [refunding, setRefunding] = useState(false);
  const [refundDate, setRefundDate] = useState("");
  const [refundReason, setRefundReason] = useState("");
  const [refundMethod, setRefundMethod] = useState("cash");
  const [refundLines, setRefundLines] = useState<RefundDraftLine[]>([]);
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [clearingPaymentId, setClearingPaymentId] = useState<number | null>(null);
  const [mileageDraft, setMileageDraft] = useState("");
  const [customerNameDraft, setCustomerNameDraft] = useState("");
  const [customerPhoneDraft, setCustomerPhoneDraft] = useState("");
  const [customerAddressDraft, setCustomerAddressDraft] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null);
  const [selectedCustomerName, setSelectedCustomerName] = useState("");
  const [customerContactDirty, setCustomerContactDirty] = useState(false);
  const [customerMatches, setCustomerMatches] = useState<CustomerMatch[]>([]);
  const [showCustomerSuggestions, setShowCustomerSuggestions] = useState(false);
  const [lookingUpCustomer, setLookingUpCustomer] = useState(false);
  const customerNameBoxRef = useRef<HTMLDivElement>(null);
  const [driverNameDraft, setDriverNameDraft] = useState("");
  const [plateDraft, setPlateDraft] = useState("");
  const [applianceTypeDraft, setApplianceTypeDraft] = useState("split_ac");
  const [siteTypeDraft, setSiteTypeDraft] = useState("home");
  const [applianceTypes, setApplianceTypes] = useState<Array<{ key: string; name: string }>>([]);
  const [faultDraft, setFaultDraft] = useState("");
  const [servicePlaceDraft, setServicePlaceDraft] = useState("workshop");
  const [chassisDraft, setChassisDraft] = useState("");
  const [makeDraft, setMakeDraft] = useState("");
  const [modelDraft, setModelDraft] = useState("");
  const [yearDraft, setYearDraft] = useState("");
  const [driverPhoneDraft, setDriverPhoneDraft] = useState("");
  const [nextServiceMileageDraft, setNextServiceMileageDraft] = useState("");
  const [nextServiceDueDraft, setNextServiceDueDraft] = useState("");
  const [jobDateDraft, setJobDateDraft] = useState("");
  const [savingJobDate, setSavingJobDate] = useState(false);
  const [headerEditing, setHeaderEditing] = useState(false);
  const headerEditingRef = useRef(false);
  const skipHeaderSubmit = useRef(false);
  const [savingHeader, setSavingHeader] = useState(false);
  const [savingFloor, setSavingFloor] = useState(false);
  const [internalNotes, setInternalNotes] = useState("");
  const [noteColor, setNoteColor] = useState<"blue" | "red">("blue");
  const [savingNotes, setSavingNotes] = useState(false);
  const [employees, setEmployees] = useState<Array<{ id: number; name: string; position?: string | null }>>([]);
  const [employeeIds, setEmployeeIds] = useState<number[]>([]);
  const [savingEmployees, setSavingEmployees] = useState(false);
  const [laborCategories, setLaborCategories] = useState<LaborCategory[]>([]);
  const [selectedLaborId, setSelectedLaborId] = useState("");
  const [laborHours, setLaborHours] = useState("1");
  const [panelName, setPanelName] = useState("");
  const [panelCustom, setPanelCustom] = useState(false);
  const [composerLabor, setComposerLabor] = useState<ComposerLabor[]>([]);
  const [composerMaterials, setComposerMaterials] = useState<ComposerMaterial[]>([]);
  const [mixQuery, setMixQuery] = useState("");
  const [addingPanel, setAddingPanel] = useState(false);
  const [addingItem, setAddingItem] = useState(false);
  const [recordingPayment, setRecordingPayment] = useState(false);
  const [addingOweDiscount, setAddingOweDiscount] = useState(false);
  const submitLock = useRef(false);
  const [expandedPanels, setExpandedPanels] = useState<Record<string, boolean>>({});
  const composerKey = useRef(0);
  const [savingLaborHours, setSavingLaborHours] = useState<number | null>(null);
  const [features, setFeatures] = useState<string[]>([]);
  const [warrantyItem, setWarrantyItem] = useState<Bill["items"][number] | null>(null);
  const [savingWarranty, setSavingWarranty] = useState(false);
  const [savingJobWarranty, setSavingJobWarranty] = useState(false);
  const [savingFreeId, setSavingFreeId] = useState<number | null>(null);
  const [savingShopUseId, setSavingShopUseId] = useState<number | null>(null);
  const [standaloneShopUse, setStandaloneShopUse] = useState(false);
  const [savingComeback, setSavingComeback] = useState(false);
  const [printWithLogo, setPrintWithLogo] = useState(true);
  const [printThermal, setPrintThermal] = useState(false);
  const canSendSms = features.includes("bill_sms");
  const canWhatsapp = features.includes("bill_whatsapp");
  const canOwnerSms = features.includes("owner_bill_sms");
  const canJobVideos = features.includes("job_videos");
  const canJobPhotos = features.includes("job_photos");
  const canJobProgress = features.includes("job_progress");
  const canAdmitPhotos = features.includes("admit_photos");
  const canCommission = features.includes("job_commissions");
  const laborExcessCommission = (tenant?.commission_type ?? "labor_excess") !== "line_percent";
  const commissionRules = {
    excess_percent: Number(tenant?.commission_rules?.excess_percent ?? 10),
    service_share_percent: Number(tenant?.commission_rules?.service_share_percent ?? 50),
    repair_share_percent: Number(tenant?.commission_rules?.repair_share_percent ?? 100),
  };
  const canShowTechnicians = features.includes("show_bill_technicians");
  const canFreeService = features.includes("free_service");
  const canComeback = features.includes("comeback_repair");
  const canLineDiscount = features.includes("line_discounts");
  const canLineVat = features.includes("line_vat");
  const canLineExtra = features.includes("line_extra");
  const itemColumnCount = 5 + (canLineVat ? 1 : 0) + (canLineDiscount ? 1 : 0);
  const canAssignLine = canCommission || canShowTechnicians;
  const canJobBoard = features.includes("job_board");
  const canReminders = features.includes("service_reminders");
  const canAssignEmployees = features.includes("employees_management") || features.includes("attendance");
  const canWarranty = features.includes("warranties");
  const canSerial = features.includes("serial_inventory");

  const logoUrl = mediaUrl(tenant?.logo_url || tenant?.logo);
  const contactEmail = tenant?.contact_email || tenant?.owner_email || "";
  const contactPhones = (tenant?.contact_phones?.length
    ? tenant.contact_phones.map((p) => p.number)
    : [tenant?.contact_phone || tenant?.owner_phone].filter(Boolean)) as string[];
  const profile = profileFor(tenant?.business_type);
  const isPaintShop = profile.type === "paint";
  const isGarage = profile.type === "garage";
  const isAc = profile.type === "ac_service";
  const isAppliance = bill?.vehicle?.asset_kind === "appliance";
  const isSite = bill?.vehicle?.asset_kind === "site";
  const isCctv = profile.type === "cctv";
  const isCctvInstant = isCctv && bill?.job_kind === "parts_sale";
  const isGaragePaintJob = isGarage && bill?.job_kind === "paint";
  const isPaint = isPaintShop || isGaragePaintJob;
  const isPaintPackage = isPaintShop ? bill?.job_kind === "service" : isGaragePaintJob && bill?.paint_mode === "package";
  const isGarageInstant = isGarage && bill?.job_kind === "parts_sale";
  const isStore = usesStoreCounter(profile.type);
  const itemTypes = profile.billItemTypes.filter((option) => {
    if (option.value === "charge") return isStore && bill?.job_kind !== "repair";
    if (isGaragePaintJob && option.value === "part") return false;
    if (isStore && option.value === "labor" && bill?.job_kind !== "repair") return false;
    if (isGarage && bill?.job_kind === "parts_sale") {
      return option.value === "part" || option.value === "labor" || option.value === "discount";
    }
    if (isCctvInstant) return option.value === "part" || option.value === "discount";
    return true;
  }).sort((a, b) => {
    if (!(isGarage && bill?.job_kind === "parts_sale")) return 0;
    const order = ["part", "labor", "discount"];
    return order.indexOf(a.value) - order.indexOf(b.value);
  });
  const selectedType = itemTypes.find((option) => option.value === type) ?? itemTypes[0];
  const activeType = type || selectedType?.value || "labor";
  const isAcApplianceService = isAc && isAppliance && bill?.job_kind === "service";
  const isServiceJob = isPaintPackage
    || isAcApplianceService
    || (!isAc && !isGaragePaintJob && usesServiceAddonWorkspace(profile.type) && bill?.job_kind === "service");
  const isCombinedJob = isGarage && bill?.job_kind === "both";
  const serviceWorkspace = isServiceJob || (isCombinedJob && combinedSection === "service");
  const showsServiceFields = isServiceJob || isCombinedJob;
  const pickerTypes = isCombinedJob && combinedSection === "repair"
    ? itemTypes.filter((option) => option.value === "labor" || option.value === "part")
    : isCombinedJob && combinedSection === "discount"
      ? itemTypes.filter((option) => option.value === "discount")
      : itemTypes;
  useEffect(() => {
    setJobDateDraft(bill?.admission_date ? String(bill.admission_date).slice(0, 10) : "");
  }, [bill?.admission_date]);
  useEffect(() => {
    if (!isCombinedJob) return;
    if (combinedSection === "repair") setType("labor");
    if (combinedSection === "discount") setType("discount");
    if (combinedSection === "service") setServiceAddMode((mode) => (mode === "discount" ? "services" : mode));
  }, [combinedSection, isCombinedJob]);
  const serviceClassId = bill?.service_vehicle_class_id ? String(bill.service_vehicle_class_id) : "";
  const needsServiceClass = !isPaint && !isAc && vehicleClasses.length > 0 && !serviceClassId;
  const addonSetting = (addon: ServiceAddon) => serviceClassId
    ? addon.vehicle_prices?.find((row) => String(row.service_vehicle_class_id) === serviceClassId) ?? null
    : null;
  const addonTypePrice = (addon: ServiceAddon) => {
    const price = addonSetting(addon)?.price;
    return price === null || price === undefined ? null : Number(price);
  };
  const offeredAddons = isPaint || isAc ? addons : addons.filter((addon) => addonSetting(addon)?.offered !== false);
  const canEditServicePrice = (isGarage || isAc) && !isPaint;
  // Instant bills: labor = free-text custom line (not labor catalog).
  const isLaborType = activeType === "labor" && usesLaborCatalog(profile.type) && !isGarageInstant;
  const selectedLabor = useMemo(() => {
    for (const category of laborCategories) {
      const match = (category.items ?? []).find((item) => String(item.id) === selectedLaborId);
      if (match) return match;
    }
    return null;
  }, [laborCategories, selectedLaborId]);
  const laborAmount = selectedLabor
    ? Number(selectedLabor.hourly_rate) * Number(laborHours || 0)
    : 0;
  const isPanelComposer = isPaint && isLaborType && !isPaintPackage && bill?.job_kind !== "parts_sale";
  const composerLaborAmount = composerLabor.reduce((sum, row) => sum + Number(row.hours || 0) * row.rate, 0);
  const composerMaterialAmount = composerMaterials.reduce((sum, row) => sum + (row.shopUse ? 0 : Number(row.qty || 0) * row.unitPrice), 0);
  const composerShopCost = composerMaterials.reduce((sum, row) => sum + (row.shopUse ? Number(row.qty || 0) * row.cost : 0), 0);
  const panelTotal = composerLaborAmount + composerMaterialAmount;
  const jobKindLabel =
    bill?.job_kind === "both"
      ? t("admit.both")
      : bill?.job_kind === "installation"
        ? t("admit.installation")
      : bill?.job_kind === "paint"
        ? (bill.paint_mode === "package" ? t("admit.paint_package") : t("admit.panel_work"))
      : bill?.job_kind === "service"
      ? (isPaint ? t("bills.package") : t("bills.service"))
      : bill?.job_kind === "parts_sale"
        ? (isPaint ? t("bill.counter_sale") : isStore ? t("bill.sale") : t("terms.Instant"))
        : (isPaint ? t("admit.panel_work") : t("bills.repair"));
  const showJobKind = usesVehicleJobs(profile.type) || usesSiteJobs(profile.type) || isStore;
  const billItems = useMemo(() => sortBillItems(bill?.items ?? []), [bill?.items]);
  const lineTechnicians = (bill?.employees ?? []).map((employee) => ({
    id: employee.id,
    name: employee.name,
    locked: Boolean(employee.pivot?.commission_deducted_at),
  }));
  const chargeItems = useMemo(() => billItems.filter((item) => item.type !== "discount"), [billItems]);
  const chargeGroups = useMemo(() => {
    const seen = new Set<string>();
    const rows: Array<
      | { kind: "group"; groupId: string; name: string; total: number; shopCost: number; items: typeof chargeItems }
      | { kind: "line"; item: (typeof chargeItems)[number] }
    > = [];
    for (const item of chargeItems) {
      if (item.panel_group_id) {
        if (seen.has(item.panel_group_id)) continue;
        seen.add(item.panel_group_id);
        const members = chargeItems.filter((line) => line.panel_group_id === item.panel_group_id);
        rows.push({
          kind: "group",
          groupId: item.panel_group_id,
          name: item.panel_name || item.description,
          total: members.reduce((sum, line) => sum + (line.is_free || line.shop_use ? 0 : Number(line.line_total)), 0),
          shopCost: members.reduce((sum, line) => sum + (line.shop_use ? Number(line.purchase_unit_cost || 0) * Number(line.quantity) : 0), 0),
          items: members,
        });
      } else {
        rows.push({ kind: "line", item });
      }
    }
    return rows;
  }, [chargeItems]);
  const discountItems = useMemo(() => billItems.filter((item) => item.type === "discount"), [billItems]);
  const employeeOptions = useMemo(() => {
    const byId = new Map(employees.map((employee) => [employee.id, employee]));
    for (const assigned of bill?.employees ?? []) {
      if (!byId.has(assigned.id)) byId.set(assigned.id, assigned);
    }
    return [...byId.values()];
  }, [employees, bill?.employees]);
  const isClosed = bill?.status === "closed";
  const isOweIn = bill?.status === "owe_in";
  const isQuotation = bill?.status === "quotation" || bill?.status === "rejected";
  const isRejected = bill?.status === "rejected";
  const isLocked = isClosed || isOweIn;
  const owePaneBillId = useRef<number | null>(null);
  const chargeableLines = (bill?.items ?? []).filter((item) => !["discount", "advance", "customer_part"].includes(item.type) && !item.shop_use);
  const allLinesFree = chargeableLines.some((item) => item.is_free) && chargeableLines.every((item) => item.is_free || Number(item.line_total) <= 0);
  const isPaid = Boolean(bill && Number(bill.balance_due) <= 0 && (Number(bill.amount_paid) > 0 || bill.is_free || bill.is_comeback || allLinesFree));
  const amountRefunded = Number(bill?.amount_refunded ?? 0);
  const canRefund = Boolean(isClosed && Number(bill?.amount_paid ?? 0) - amountRefunded > 0.00001);
  const hasPendingCheque = Boolean(bill?.has_pending_cheque);
  const canCloseBill = Boolean(isPaid && !hasPendingCheque);
  const stamp = bill ? billStamp(bill) : "quote";
  const hidePrintMoney = Boolean(isGarage && bill?.hide_amounts && Number(bill.amount_paid) <= 0);
  const paymentDate = bill ? billStampDateLabel(latestPaymentAt(bill.payments)) : null;
  const refundTotal = useMemo(
    () => refundLines
      .filter((line) => line.selected)
      .reduce((sum, line) => sum + draftRefundAmount(line), 0),
    [refundLines],
  );

  useEffect(() => {
    if (!bill || bill.status !== "owe_in" || owePaneBillId.current === bill.id) return;
    owePaneBillId.current = bill.id;
    setMode("payment");
  }, [bill]);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem("bill-print-with-logo");
      if (stored === "0") setPrintWithLogo(false);
      if (stored === "1") setPrintWithLogo(true);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    setPrintThermal((isStore || isGarage) && bill?.job_kind === "parts_sale");
  }, [isStore, isGarage, bill?.job_kind]);

  useEffect(() => {
    if (!isGarage || !bill) return;
    const previous = document.title;
    document.title = garageBillPdfTitle(tenant?.business_name, bill.vehicle?.number_plate);
    return () => {
      document.title = previous;
    };
  }, [isGarage, bill, tenant?.business_name]);

  useEffect(() => {
    if (!itemTypes.length) return;
    if (!type || !itemTypes.some((option) => option.value === type)) {
      setType(itemTypes[0].value);
    }
  }, [itemTypes, type]);

  useEffect(() => {
    if (isPaint && serviceAddMode === "inventory") {
      setServiceAddMode("services");
    }
  }, [isPaint, serviceAddMode]);

  useEffect(() => {
    function onPointer(event: MouseEvent) {
      if (!closeMenuRef.current?.contains(event.target as Node)) {
        setOweInMenu(false);
      }
    }
    window.addEventListener("mousedown", onPointer);
    return () => window.removeEventListener("mousedown", onPointer);
  }, []);

  function resetItemForm(nextType?: string) {
    setType(nextType || itemTypes[0]?.value || "");
    setPartQuery("");
    setSelectedPartId("");
    setOutsidePart(false);
    setCustomerPart(false);
    setSelectedLaborId("");
    setLaborHours("1");
    setAddonQty("1");
    setItemQty("1");
    setLineDiscountPercent("");
    setSelectedDiscountTypeId("");
    setItemSerials("");
    setPanelName("");
    setPanelCustom(false);
    setComposerLabor([]);
    setComposerMaterials([]);
    setMixQuery("");
    setFormKey((value) => value + 1);
  }

  function nextComposerKey() {
    composerKey.current += 1;
    return `row-${composerKey.current}`;
  }

  function addComposerLabor(item: { id: number; name: string; hourly_rate: string; standard_hours: string }) {
    setComposerLabor((current) => {
      if (current.some((row) => row.laborItemId === String(item.id))) return current;
      return [...current, {
        key: nextComposerKey(),
        laborItemId: String(item.id),
        name: item.name,
        hours: String(Number(item.standard_hours) || 1),
        rate: Number(item.hourly_rate),
      }];
    });
    setSelectedLaborId("");
    setError("");
  }

  function addComposerMaterial(part: Part) {
    setComposerMaterials((current) => {
      if (current.some((row) => row.partId === part.id)) return current;
      return [...current, {
        key: nextComposerKey(),
        partId: part.id,
        name: part.name,
        qty: "",
        unitPrice: Number(part.price),
        stock: part.stock_qty,
        cost: Number(part.cost_price || 0),
        shopUse: true,
      }];
    });
    setMixQuery("");
    setError("");
  }

  function switchServiceAddMode(next: "services" | "inventory" | "discount") {
    setServiceAddMode(next);
    setSelectedPartId("");
    setPartQuery("");
    setOutsidePart(false);
    setCustomerPart(false);
    setServiceCustom(false);
    setCustomServiceName("");
    setCustomServicePrice("");
    setError("");
    setItemQty("1");
    setAddonQty("1");
    setLineDiscountPercent("");
    setSelectedDiscountTypeId("");
    if (next === "inventory") setType("part");
    if (next === "discount") setType("discount");
    setFormKey((value) => value + 1);
  }

  async function sendBillSms() {
    if (!bill?.customer?.phone) {
      setError(t("bill.err_phone_sms"));
      return;
    }

    setError("");
    setSmsNotice("");
    setSendingSms(true);
    try {
      const result = await api<{ message: string; share_token?: string }>(`/bills/${bill.id}/send-sms`, {
        method: "POST",
      });
      if (result.share_token && result.share_token !== bill.share_token) {
        setBill({ ...bill, share_token: result.share_token });
      }
      setSmsNotice(result.message || t("bill.sms_sent"));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("bill.err_sms"));
    } finally {
      setSendingSms(false);
    }
  }

  function openBillWhatsApp() {
    if (!bill?.customer?.phone) {
      setError(t("bill.whatsapp_need_phone"));
      return;
    }
    const link = billShareUrl(bill.share_token);
    if (!link) {
      setError(t("bill.whatsapp_need_link"));
      return;
    }
    const name = bill.customer.name?.trim();
    const greeting = name ? `Hi ${name},` : "Hi,";
    const kind = stamp === "paid" ? "paid bill" : bill.hide_amounts ? "repair note" : "quotation";
    const href = whatsappHref(bill.customer.phone, `${greeting} ${kind} from ${tenant?.business_name || "us"}: ${link}`);
    if (!href) {
      setError(t("bill.whatsapp_need_phone"));
      return;
    }
    window.open(href, "_blank", "noopener,noreferrer");
  }

  function printBill() {
    const previousTitle = document.title;
    if (isGarage) {
      document.title = garageBillPdfTitle(tenant?.business_name, bill?.vehicle?.number_plate);
    }
    document.documentElement.classList.toggle("thermal-print", printThermal);
    const cleanup = () => {
      document.documentElement.classList.remove("thermal-print");
      document.title = previousTitle;
    };
    window.addEventListener("afterprint", cleanup, { once: true });
    window.print();
  }

  async function toggleHideAmounts() {
    if (!bill) return;
    setError("");
    try {
      const updated = await api<Bill>(`/bills/${bill.id}`, {
        method: "PUT",
        body: JSON.stringify({ hide_amounts: !bill.hide_amounts }),
      });
      setBill({ ...bill, hide_amounts: updated.hide_amounts });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("bill.err_repair_note"));
    }
  }

  async function toggleComeback(next: boolean) {
    if (!bill || bill.status === "closed") return;
    setSavingComeback(true);
    setError("");
    try {
      const updated = await api<Bill>(`/bills/${bill.id}/comeback`, {
        method: "PUT",
        body: JSON.stringify({ is_comeback: next }),
      });
      setBill(updated);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("bill.comeback_failed"));
    } finally {
      setSavingComeback(false);
    }
  }

  const load = useCallback(() => {
    api<Bill>(`/bills/${id}`)
      .then((result) => {
        if (currentUser()?.tenant?.business_type === "delivery") {
          if (result.delivery_month?.lorry_id) {
            router.replace(`/delivery/billing/${result.delivery_month.customer_id}/${result.delivery_month.lorry_id}?year=${result.delivery_month.year}&month=${result.delivery_month.month}`);
          } else if (result.delivery_month) {
            router.replace(`/delivery/billing/${result.delivery_month.customer_id}?year=${result.delivery_month.year}&month=${result.delivery_month.month}`);
          } else {
            router.replace("/delivery/billing");
          }
          return;
        }
        setBill(result);
        if (!headerEditingRef.current) {
          setHeaderEditing(false);
        }
        if (headerEditingRef.current) return;
        setCustomerNameDraft(result.customer?.name ?? "");
        setCustomerPhoneDraft(result.customer?.phone ?? "");
        setCustomerAddressDraft(result.customer?.address ?? "");
        setSelectedCustomerId(result.customer?.id ?? null);
        setSelectedCustomerName(result.customer?.name ?? "");
        setCustomerContactDirty(false);
        setShowCustomerSuggestions(false);
        setCustomerMatches([]);
        setDriverNameDraft(result.driver_name ?? "");
        setDriverPhoneDraft(result.driver_phone ?? "");
        setPlateDraft(result.vehicle?.number_plate ?? "");
        setApplianceTypeDraft(result.vehicle?.appliance_type || "split_ac");
        setSiteTypeDraft(result.vehicle?.site_type || "home");
        setFaultDraft(result.vehicle?.fault_description ?? "");
        setServicePlaceDraft(result.service_place || "workshop");
        setChassisDraft(result.vehicle?.chassis_number ?? "");
        setMakeDraft(result.vehicle?.make ?? "");
        setModelDraft(result.vehicle?.model ?? "");
        setYearDraft(result.vehicle?.year != null && result.vehicle.year !== "" ? String(result.vehicle.year) : "");
        setMileageDraft(result.mileage != null && result.mileage !== "" ? String(result.mileage) : "");
        setNextServiceMileageDraft(result.next_service_mileage != null && result.next_service_mileage !== "" ? String(result.next_service_mileage) : "");
        setNextServiceDueDraft(result.next_service_due_on ? String(result.next_service_due_on).slice(0, 10) : "");
        setInternalNotes(result.internal_notes || result.notes || "");
        setNoteColor(result.additional_note_color === "red" ? "red" : "blue");
        setEmployeeIds((result.employees ?? []).map((employee) => employee.id));
      })
      .catch((caught) => setError(caught.message));
  }, [id, router]);

  const loadParts = useCallback((term = "") => {
    const params = new URLSearchParams({ per_page: "100" });
    const q = term.trim();
    if (q) params.set("search", q);
    return api<{ data: Part[] }>(`/parts?${params}`)
      .then((result) => setParts(result.data))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    load();
    void loadParts("");
    api<SessionPayload>("/user")
      .then((result) => {
        setTenant(result.user.tenant ?? null);
        setFeatures(result.features);
        const token = localStorage.getItem("garage_token");
        if (token) storeSession(token, result.user, result.features, {
          branches: result.branches,
          active_branch: result.active_branch,
        });
      })
      .catch(() => undefined);
  }, [load, loadParts]);

  useEffect(() => {
    const term = (mixQuery.trim() || partQuery.trim());
    const handle = window.setTimeout(() => {
      void loadParts(term);
    }, term ? 250 : 0);
    return () => window.clearTimeout(handle);
  }, [partQuery, mixQuery, loadParts]);

  useEffect(() => {
    if (profile.type !== "ac_service") return;
    api<Array<{ key: string; name: string }>>("/appliance-types")
      .then((rows) => setApplianceTypes(rows))
      .catch(() => undefined);
  }, [profile.type]);

  useEffect(() => {
    if (!usesLaborCatalog(profile.type) && !usesServiceAddonWorkspace(profile.type)) return;
    if (profile.type === "garage" && !bill) return;
    const paintCatalog = profile.type === "paint" || bill?.job_kind === "paint";
    const catalog = profile.type === "ac_service" ? "ac" : profile.type === "cctv" ? "cctv" : paintCatalog ? "paint" : "garage";
    if (profile.type === "garage" && !paintCatalog) {
      api<VehicleClassRow[]>("/service-vehicle-classes")
        .then((rows) => setVehicleClasses(rows.filter((row) => row.active !== false)))
        .catch(() => undefined);
    }
    api<ServiceAddon[]>(`/service-addons?catalog=${catalog}`)
      .then((result) => setAddons(result.filter((addon) => addon.active !== false)))
      .catch(() => undefined);
    if (profile.type === "garage" || profile.type === "paint" || profile.type === "ac_service") {
      api<DiscountTypeRow[]>("/discount-types")
        .then((result) => setDiscountTypes(result.filter((row) => row.active !== false)))
        .catch(() => undefined);
    }
    api<LaborCategory[]>(`/labor-catalog?catalog=${catalog}`)
      .then((result) => setLaborCategories(result))
      .catch(() => undefined);
  }, [profile.type, bill?.job_kind]);

  async function selectServiceClass(nextId: string) {
    if (!id || isLocked || !nextId) return;
    setBill((current) => (current ? { ...current, service_vehicle_class_id: Number(nextId) } : current));
    try {
      const updated = await api<Bill>(`/bills/${id}`, {
        method: "PUT",
        body: JSON.stringify({ service_vehicle_class_id: Number(nextId) }),
      });
      setBill(updated);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("bill.err_item"));
    }
  }

  useEffect(() => {
    if (!canAssignEmployees) return;
    api<{ data: Array<{ id: number; name: string; position?: string | null }> }>("/employees?active_only=1&per_page=100")
      .then((result) => setEmployees(result.data))
      .catch(() => undefined);
  }, [canAssignEmployees]);

  useEffect(() => {
    if (!headerEditing || selectedCustomerId) {
      setLookingUpCustomer(false);
      return;
    }
    const nameQuery = customerNameDraft.trim();
    if (nameQuery.length < 2) {
      setCustomerMatches([]);
      setLookingUpCustomer(false);
      return;
    }
    setCustomerMatches([]);
    setLookingUpCustomer(true);
    let cancelled = false;
    const timer = window.setTimeout(() => {
      api<{ data: CustomerMatch[] }>(`/customers?name=${encodeURIComponent(nameQuery)}&per_page=10`)
        .then((result) => {
          if (cancelled) return;
          setCustomerMatches(result.data);
          setShowCustomerSuggestions(true);
        })
        .catch(() => {
          if (!cancelled) setCustomerMatches([]);
        })
        .finally(() => {
          if (!cancelled) setLookingUpCustomer(false);
        });
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [headerEditing, customerNameDraft, selectedCustomerId]);

  useEffect(() => {
    function onPointer(event: MouseEvent) {
      if (!customerNameBoxRef.current?.contains(event.target as Node)) {
        setShowCustomerSuggestions(false);
      }
    }
    window.addEventListener("mousedown", onPointer);
    return () => window.removeEventListener("mousedown", onPointer);
  }, []);

  const filteredParts = useMemo(() => {
    const query = partQuery.trim().toLowerCase();
    return parts
      .filter((part) => part.stock_qty > 0)
      .filter((part) => {
        if (!query) return true;
        return [part.name, part.sku, part.barcode, part.brand].filter(Boolean).join(" ").toLowerCase().includes(query);
      });
  }, [partQuery, parts]);

  const mixMatches = useMemo(() => {
    const query = mixQuery.trim().toLowerCase();
    const chosen = new Set(composerMaterials.map((row) => row.partId));
    return parts
      .filter((part) => part.stock_qty > 0 && !chosen.has(part.id))
      .filter((part) => {
        if (!query) return true;
        return [part.name, part.sku, part.barcode, part.brand].filter(Boolean).join(" ").toLowerCase().includes(query);
      })
      .slice(0, 8);
  }, [mixQuery, composerMaterials, parts]);

  const selectedPart = parts.find((part) => String(part.id) === selectedPartId);
  const isStockType = selectedType?.kind === "stock" || (serviceWorkspace && serviceAddMode === "inventory");
  const isDiscountType = activeType === "discount" || (serviceWorkspace && serviceAddMode === "discount");
  const showQuantity = isStockType || Boolean(selectedType?.allowQty);
  const showCost = !isStockType || outsidePart;
  const selectedDiscountType = discountTypes.find((row) => String(row.id) === selectedDiscountTypeId) ?? null;
  const linePctPreview = Math.min(100, Math.max(0, Number(lineDiscountPercent) || 0));
  const stockUnitPrice = outsidePart ? null : Number(selectedPart?.price ?? 0);
  const stockQtyPreview = Number(itemQty) || 0;
  const stockNetPreview = stockUnitPrice != null && stockQtyPreview > 0 && linePctPreview > 0
    ? stockUnitPrice * stockQtyPreview * (1 - linePctPreview / 100)
    : null;
  const useStockSearch = isStockType && !outsidePart && !customerPart;

  async function addGarageStockLine(part: Part, quantity = 1) {
    if (isLocked) return;
    setError("");
    try {
      await api(`/bills/${id}/items`, {
        method: "POST",
        body: JSON.stringify({
          type: "part",
          part_id: part.id,
          quantity,
          ...(isCombinedJob ? { section: combinedSection === "repair" ? "repair" : "service" } : {}),
        }),
      });
      setSelectedPartId("");
      setPartQuery("");
      load();
      void loadParts(partQuery);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("bill.err_item"));
    }
  }

  function findPartByCode(code: string, catalog: Part[] = parts) {
    const needle = code.trim().toLowerCase();
    if (!needle) return null;
    return catalog.find((part) => {
      if (part.stock_qty <= 0) return false;
      return part.barcode?.toLowerCase() === needle || part.sku?.toLowerCase() === needle;
    }) ?? null;
  }

  async function selectPartByScan(code: string) {
    const trimmed = code.trim();
    if (!trimmed) return false;

    const local = findPartByCode(trimmed);
    if (local) {
      if (isGarageInstant && activeType === "part") {
        await addGarageStockLine(local);
        return true;
      }
      setSelectedPartId(String(local.id));
      setPartQuery(local.name);
      setError("");
      return true;
    }

    try {
      const result = await api<{ data: Part[] }>(`/parts?barcode=${encodeURIComponent(trimmed)}&per_page=5`);
      const match = result.data.find((part) => part.stock_qty > 0) ?? null;
      if (match) {
        if (isGarageInstant && activeType === "part") {
          setParts((current) => (current.some((part) => part.id === match.id) ? current : [...current, match]));
          await addGarageStockLine(match);
          return true;
        }
        setParts((current) => (current.some((part) => part.id === match.id) ? current : [...current, match]));
        setSelectedPartId(String(match.id));
        setPartQuery(match.name);
        setError("");
        return true;
      }
    } catch {
      // Fall through to filtered name match / barcode error below.
    }

    const matches = parts
      .filter((part) => part.stock_qty > 0)
      .filter((part) =>
        [part.name, part.sku, part.barcode, part.brand]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(trimmed.toLowerCase()),
      );
    if (matches.length === 1) {
      if (isGarageInstant && activeType === "part") {
        await addGarageStockLine(matches[0]);
        return true;
      }
      setSelectedPartId(String(matches[0].id));
      setPartQuery(matches[0].name);
      setError("");
      return true;
    }

    if (!/\s/.test(trimmed)) {
      setError(t("bill.err_barcode", { code: trimmed }));
      setSelectedPartId("");
    }
    return false;
  }

  async function addItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLocked || submitLock.current) return;
    submitLock.current = true;
    setAddingItem(true);
    setError("");
    try {
    const form = event.currentTarget;
    const formData = new FormData(form);
    const lineType = activeType;
    const payload: Record<string, unknown> = {
      type: String(formData.get("type") || lineType),
    };

    if (isLaborType && !isPaint) {
      const qty = Number(laborHours);
      if (!Number.isFinite(qty) || qty <= 0) {
        setError(t("bill.err_hours"));
        return;
      }
    }

    if (isPanelComposer) {
      const name = (panelCustom ? String(formData.get("panel_name") || "") : panelName).trim();
      if (!name) {
        setError(t("bill.err_panel"));
        return;
      }
      const labor: Array<Record<string, string>> = [];
      for (const row of composerLabor) {
        const hours = Number(row.hours);
        if (!Number.isFinite(hours) || hours <= 0) {
          setError(t("bill.err_hours_for", { name: row.name }));
          return;
        }
        labor.push({ labor_item_id: row.laborItemId, quantity: row.hours });
      }
      const materials: Array<Record<string, string>> = [];
      for (const row of composerMaterials) {
        const ml = Number(row.qty);
        if (!Number.isFinite(ml) || ml <= 0 || ml !== Math.floor(ml)) {
          setError(t("bill.err_ml_for", { name: row.name }));
          return;
        }
        if (ml > row.stock) {
          setError(t("bill.err_stock_ml", { name: row.name, qty: row.stock }));
          return;
        }
        materials.push({ part_id: String(row.partId), quantity: String(ml), shop_use: row.shopUse ? "1" : "0" });
      }
      if (labor.length === 0 && materials.length === 0) {
        setError(t("bill.err_panel_lines"));
        return;
      }

      setAddingPanel(true);
      try {
        await api(`/bills/${id}/items/panel`, {
          method: "POST",
          body: JSON.stringify({ panel_name: name, labor, materials }),
        });
        resetItemForm(itemTypes[0]?.value);
        load();
        void loadParts(partQuery);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : t("bill.err_panel_add"));
        load();
        void loadParts(partQuery);
      } finally {
        setAddingPanel(false);
      }
      return;
    }

    if (isStockType) {
      if (customerPart) {
        payload.type = "customer_part";
        payload.description = String(formData.get("description") || "");
        payload.quantity = String(formData.get("quantity") || "1");
        payload.unit_price = "0";
      } else if (outsidePart) {
        payload.description = String(formData.get("description") || "");
        payload.unit_price = String(formData.get("unit_price") || "");
        payload.purchase_unit_cost = String(formData.get("purchase_unit_cost") || "");
        payload.quantity = String(formData.get("quantity") || "1");
        const outsidePct = Number(formData.get("discount_percent") || lineDiscountPercent || 0);
        if (Number.isFinite(outsidePct) && outsidePct > 0) {
          payload.discount_percent = String(outsidePct);
        }
      } else {
        if (!selectedPartId) {
          setError(t("bill.err_part"));
          return;
        }
        payload.part_id = selectedPartId;
        payload.quantity = String(formData.get("quantity") || "1");
        if (canSerial && selectedPart?.serialized) {
          const serials = itemSerials.split(/[\n,;]+/).map((code) => code.trim()).filter(Boolean);
          if (serials.length === 0) {
            setError(t("serials.need_imei"));
            return;
          }
          payload.serials = serials;
          payload.quantity = String(serials.length);
        }
        const linePct = Number(formData.get("discount_percent") || lineDiscountPercent || 0);
        if (Number.isFinite(linePct) && linePct > 0) {
          payload.discount_percent = String(linePct);
        }
      }
    } else if (isLaborType && selectedLaborId) {
      payload.type = "labor";
      payload.labor_item_id = selectedLaborId;
      payload.quantity = laborHours || "1";
    } else if (isLaborType) {
      payload.description = String(formData.get("description") || "");
      payload.unit_price = String(formData.get("unit_price") || "");
      payload.quantity = laborHours || "1";
    } else if (payload.type === "discount" && selectedDiscountTypeId) {
      payload.discount_type_id = selectedDiscountTypeId;
    } else {
      if (isGarageInstant && payload.type === "labor") payload.type = "service_addon";
      payload.description = String(formData.get("description") || "");
      payload.unit_price = String(formData.get("unit_price") || "");
      payload.quantity = showQuantity ? String(formData.get("quantity") || "1") : "1";
    }

    if (isCombinedJob) {
      payload.section = payload.type === "discount" ? "discount" : (combinedSection === "repair" ? "repair" : "service");
    }

    if (isPaintShop && payload.type === "part" && bill?.job_kind !== "parts_sale") {
      payload.shop_use = standaloneShopUse;
    }

    try {
      const warranty = canWarranty && payload.type !== "discount" ? warrantyFromForm(formData) : null;
      await api(`/bills/${id}/items`, { method: "POST", body: JSON.stringify(warranty ? { ...payload, ...warranty } : payload) });
      setStandaloneShopUse(false);
      resetItemForm(serviceWorkspace ? (serviceAddMode === "discount" ? "discount" : "part") : pickerTypes[0]?.value);
      load();
      void loadParts(partQuery);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("bill.err_item"));
    }
    } finally {
      submitLock.current = false;
      setAddingItem(false);
    }
  }

  async function addOweInDiscount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isOweIn || submitLock.current) return;
    submitLock.current = true;
    const form = event.currentTarget;
    const formData = new FormData(form);
    const payload: Record<string, string> = { type: "discount", quantity: "1" };
    if (selectedDiscountTypeId) {
      payload.discount_type_id = selectedDiscountTypeId;
    } else {
      payload.description = String(formData.get("description") || "");
      payload.unit_price = String(formData.get("unit_price") || "");
    }
    if (isCombinedJob) payload.section = "discount";
    setAddingOweDiscount(true);
    setError("");
    try {
      await api(`/bills/${id}/items`, { method: "POST", body: JSON.stringify(payload) });
      setSelectedDiscountTypeId("");
      form.reset();
      load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("bill.err_item"));
    } finally {
      submitLock.current = false;
      setAddingOweDiscount(false);
    }
  }

  async function saveWarranty(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!warrantyItem || isLocked) return;
    setSavingWarranty(true);
    setError("");
    try {
      await api(`/bills/${id}/items/${warrantyItem.id}/warranty`, {
        method: "PUT",
        body: JSON.stringify(warrantyFromForm(new FormData(event.currentTarget))),
      });
      setWarrantyItem(null);
      load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("bill.err_warranty"));
    } finally {
      setSavingWarranty(false);
    }
  }

  async function saveJobWarranty(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!bill || isLocked) return;
    setSavingJobWarranty(true);
    setError("");
    try {
      const updated = await api<Bill>(`/bills/${id}/warranty`, {
        method: "PUT",
        body: JSON.stringify(warrantyFromForm(new FormData(event.currentTarget))),
      });
      setBill(updated);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("bill.err_warranty"));
    } finally {
      setSavingJobWarranty(false);
    }
  }

  async function addAddon(addon: ServiceAddon) {
    if (isLocked || needsServiceClass || submitLock.current) return;
    submitLock.current = true;
    setError("");
    setAddingAddonId(addon.id);
    try {
      await api(`/bills/${id}/items`, {
        method: "POST",
        body: JSON.stringify({
          type: "service_addon",
          service_addon_id: addon.id,
          quantity: addonQty || "1",
          ...(isCombinedJob ? { section: "service" } : {}),
        }),
      });
      load();
      setAddonQty("1");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("bill.err_service"));
    } finally {
      submitLock.current = false;
      setAddingAddonId(null);
    }
  }

  async function addCustomService(event?: FormEvent) {
    event?.preventDefault();
    if (isLocked || submitLock.current) return;
    const description = customServiceName.trim();
    const unitPrice = Number(customServicePrice);
    const quantity = Math.max(1, Number(addonQty) || 1);
    if (!description || !Number.isFinite(unitPrice) || unitPrice < 0) {
      setError(t("bill.custom_service_required"));
      return;
    }
    submitLock.current = true;
    setError("");
    setAddingCustomService(true);
    try {
      await api(`/bills/${id}/items`, {
        method: "POST",
        body: JSON.stringify({
          type: "service_addon",
          description,
          unit_price: unitPrice,
          quantity,
          ...(isCombinedJob ? { section: "service" } : {}),
        }),
      });
      load();
      setCustomServiceName("");
      setCustomServicePrice("");
      setAddonQty("1");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("bill.err_service"));
    } finally {
      submitLock.current = false;
      setAddingCustomService(false);
    }
  }

  async function saveLaborHours(itemId: number, hours: string) {
    if (isLocked) return;
    const quantity = Number(hours);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      setError(t("bill.err_hours_gt"));
      return;
    }
    setSavingLaborHours(itemId);
    setError("");
    try {
      await api(`/bills/${id}/items/${itemId}`, { method: "PUT", body: JSON.stringify({ quantity: hours }) });
      load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("bill.err_hours_update"));
    } finally {
      setSavingLaborHours(null);
    }
  }

  async function toggleLineShopUse(itemId: number, next: boolean) {
    if (!bill || isLocked) return;
    setSavingShopUseId(itemId);
    setError("");
    try {
      await api(`/bills/${id}/items/${itemId}`, {
        method: "PUT",
        body: JSON.stringify({ shop_use: next }),
      });
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("bill.shop_use_failed"));
    } finally {
      setSavingShopUseId(null);
    }
  }

  async function toggleLineFree(itemId: number, next: boolean) {
    if (!bill || isLocked) return;
    setSavingFreeId(itemId);
    setError("");
    try {
      await api(`/bills/${id}/items/${itemId}`, {
        method: "PUT",
        body: JSON.stringify({ is_free: next }),
      });
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("bill.free_failed"));
    } finally {
      setSavingFreeId(null);
    }
  }

  async function assignTechnician(itemId: number, employeeId: number | null) {
    if (isLocked) return;
    setError("");
    try {
      await api(`/bills/${id}/items/${itemId}`, { method: "PUT", body: JSON.stringify({ employee_id: employeeId }) });
      load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not assign this line.");
    }
  }

  async function saveLineVat(itemId: number, amount: string) {
    if (isClosed) return;
    const vat = Number(amount);
    if (amount.trim() === "" || !Number.isFinite(vat) || vat < 0) {
      setError(t("bill.err_vat"));
      return;
    }
    setSavingLaborHours(itemId);
    setError("");
    try {
      await api(`/bills/${id}/items/${itemId}`, { method: "PUT", body: JSON.stringify({ line_vat: vat }) });
      load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("bill.err_vat"));
    } finally {
      setSavingLaborHours(null);
    }
  }

  async function saveLineDiscount(itemId: number, discount: string) {
    if (isLocked) return;
    const amount = Number(discount);
    if (discount.trim() === "" || !Number.isFinite(amount) || amount < 0) {
      setError(t("bill.err_discount"));
      return;
    }
    setSavingLaborHours(itemId);
    setError("");
    try {
      await api(`/bills/${id}/items/${itemId}`, { method: "PUT", body: JSON.stringify({ line_discount: amount }) });
      load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("bill.err_discount"));
    } finally {
      setSavingLaborHours(null);
    }
  }

  async function saveLineExtra(itemId: number, extra: string) {
    if (isLocked) return;
    const amount = Number(extra);
    if (extra.trim() === "" || !Number.isFinite(amount) || amount < 0) {
      setError(t("bill.err_extra"));
      return;
    }
    setSavingLaborHours(itemId);
    setError("");
    try {
      await api(`/bills/${id}/items/${itemId}`, { method: "PUT", body: JSON.stringify({ line_extra: amount }) });
      load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("bill.err_extra"));
    } finally {
      setSavingLaborHours(null);
    }
  }

  async function saveLinePrice(itemId: number, price: string) {
    if (isLocked) return;
    const unitPrice = Number(price);
    if (price.trim() === "" || !Number.isFinite(unitPrice) || unitPrice < 0) {
      setError(t("bill.err_price_invalid"));
      return;
    }
    setSavingLaborHours(itemId);
    setError("");
    try {
      await api(`/bills/${id}/items/${itemId}`, { method: "PUT", body: JSON.stringify({ unit_price: unitPrice }) });
      load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("bill.err_price_update"));
    } finally {
      setSavingLaborHours(null);
    }
  }

  async function addPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isClosed || submitLock.current) return;
    submitLock.current = true;
    setRecordingPayment(true);
    const form = event.currentTarget;
    setError("");
    try {
      await api(`/bills/${id}/payments`, { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(form))) });
      form.reset();
      setPaymentMethod("cash");
      load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("bill.err_payment"));
    } finally {
      submitLock.current = false;
      setRecordingPayment(false);
    }
  }

  async function clearCheque(paymentId: number) {
    if (isClosed) return;
    setClearingPaymentId(paymentId);
    setError("");
    try {
      await api(`/bills/${id}/payments/${paymentId}/clear`, { method: "POST" });
      load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("bill.err_clear"));
    } finally {
      setClearingPaymentId(null);
    }
  }

  async function bounceCheque(paymentId: number) {
    if (isClosed) return;
    setClearingPaymentId(paymentId);
    setError("");
    try {
      await api(`/bills/${id}/payments/${paymentId}/bounce`, { method: "POST" });
      load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("bill.err_bounce"));
    } finally {
      setClearingPaymentId(null);
    }
  }

  async function remove(itemId: number) {
    const item = bill?.items.find((entry) => entry.id === itemId);
    if (isClosed || (isOweIn && item?.type !== "discount")) return;
    const grouped = item?.panel_group_id
      ? bill?.items.filter((entry) => entry.panel_group_id === item.panel_group_id) ?? []
      : [];
    setPendingDelete({
      kind: "item",
      id: itemId,
      label: grouped.length > 1
        ? `${item?.panel_name || item?.description || "this panel"} and its labor/materials`
        : item?.description || "this line item",
    });
  }

  async function removePayment(paymentId: number) {
    if (isLocked) return;
    const payment = bill?.payments.find((entry) => entry.id === paymentId);
    if (!payment) return;
    setPendingDelete({
      kind: "payment",
      id: paymentId,
      method: payment.method.replace("_", " "),
      amount: payment.amount,
    });
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    setError("");
    try {
      if (pendingDelete.kind === "item") {
        await api(`/bills/${id}/items/${pendingDelete.id}`, { method: "DELETE" });
        void loadParts(partQuery);
      } else {
        await api(`/bills/${id}/payments/${pendingDelete.id}`, { method: "DELETE" });
      }
      setPendingDelete(null);
      load();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : pendingDelete.kind === "item"
            ? t("bill.err_remove_item")
            : t("bill.err_remove_payment"),
      );
    } finally {
      setDeleting(false);
    }
  }

  function fillHeaderDrafts(source: Bill) {
    setCustomerNameDraft(source.customer?.name ?? "");
    setCustomerPhoneDraft(source.customer?.phone ?? "");
    setCustomerAddressDraft(source.customer?.address ?? "");
    setSelectedCustomerId(source.customer?.id ?? null);
    setSelectedCustomerName(source.customer?.name ?? "");
    setCustomerContactDirty(false);
    setShowCustomerSuggestions(false);
    setCustomerMatches([]);
    setDriverNameDraft(source.driver_name ?? "");
    setDriverPhoneDraft(source.driver_phone ?? "");
    setPlateDraft(source.vehicle?.number_plate ?? "");
    setApplianceTypeDraft(source.vehicle?.appliance_type || "split_ac");
    setSiteTypeDraft(source.vehicle?.site_type || "home");
    setFaultDraft(source.vehicle?.fault_description ?? "");
    setServicePlaceDraft(source.service_place || "workshop");
    setChassisDraft(source.vehicle?.chassis_number ?? "");
    setMakeDraft(source.vehicle?.make ?? "");
    setModelDraft(source.vehicle?.model ?? "");
    setYearDraft(source.vehicle?.year != null && source.vehicle.year !== "" ? String(source.vehicle.year) : "");
    setMileageDraft(source.mileage != null && source.mileage !== "" ? String(source.mileage) : "");
    setNextServiceMileageDraft(
      source.next_service_mileage != null && source.next_service_mileage !== "" ? String(source.next_service_mileage) : "",
    );
    setNextServiceDueDraft(source.next_service_due_on ? String(source.next_service_due_on).slice(0, 10) : "");
  }

  function beginHeaderEdit(event: ReactMouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (isClosed || !bill?.vehicle) return;
    skipHeaderSubmit.current = true;
    window.setTimeout(() => {
      skipHeaderSubmit.current = false;
    }, 0);
    fillHeaderDrafts(bill);
    headerEditingRef.current = true;
    setHeaderEditing(true);
  }

  function cancelHeaderEdit() {
    if (bill) fillHeaderDrafts(bill);
    headerEditingRef.current = false;
    setHeaderEditing(false);
  }

  function chooseCustomer(match: CustomerMatch) {
    setCustomerNameDraft(match.name || "");
    setCustomerPhoneDraft(match.phone || "");
    setCustomerAddressDraft(match.address || "");
    setSelectedCustomerId(match.id);
    setSelectedCustomerName(match.name || "");
    setCustomerContactDirty(false);
    setShowCustomerSuggestions(false);
    setCustomerMatches([]);
  }

  async function saveJobDate(next: string) {
    if (!bill || !next) return;
    const current = bill.admission_date ? String(bill.admission_date).slice(0, 10) : "";
    if (next === current) return;
    setSavingJobDate(true);
    setError("");
    try {
      const updated = await api<Bill>(`/bills/${id}`, {
        method: "PUT",
        body: JSON.stringify({ admission_date: next }),
      });
      setBill(updated);
    } catch (caught) {
      setJobDateDraft(current);
      setError(caught instanceof Error ? caught.message : "Could not save the job date.");
    } finally {
      setSavingJobDate(false);
    }
  }

  async function saveHeader(event?: FormEvent) {
    event?.preventDefault();
    if (skipHeaderSubmit.current) return;
    if (!headerEditingRef.current || isClosed || !bill?.vehicle) return;
    const plate = plateDraft.trim().toUpperCase();
    let customerId = selectedCustomerId;
    let phoneDraft = customerPhoneDraft;
    let addressDraft = customerAddressDraft;
    const typedName = customerNameDraft.trim();
    const selectionMatches = customerId != null && typedName.toLowerCase() === selectedCustomerName.trim().toLowerCase();
    if (!selectionMatches && typedName.toLowerCase() !== (bill.customer?.name ?? "").trim().toLowerCase()) {
      try {
        const result = await api<{ data: CustomerMatch[] }>(`/customers?name=${encodeURIComponent(typedName)}&per_page=10`);
        const exact = result.data.filter((row) => row.name.trim().toLowerCase() === typedName.toLowerCase());
        if (exact.length > 1) {
          setError("More than one customer uses that name. Pick the customer from the list.");
          setShowCustomerSuggestions(true);
          return;
        }
        if (exact.length === 1) {
          customerId = exact[0].id;
          if (!customerContactDirty) {
            phoneDraft = exact[0].phone || "";
            addressDraft = exact[0].address || "";
            setCustomerPhoneDraft(phoneDraft);
            setCustomerAddressDraft(addressDraft);
          }
          setSelectedCustomerId(exact[0].id);
          setSelectedCustomerName(exact[0].name || "");
        } else {
          customerId = null;
        }
      } catch {
        customerId = null;
      }
    }
    const switchingCustomer = customerId != null && customerId !== bill.customer?.id;
    const removed = (current: string | number | null | undefined, draft: string, message: string) =>
      String(current ?? "").trim() !== "" && draft.trim() === "" ? message : "";
    const blocked = [
      switchingCustomer ? "" : removed(bill.customer?.name, customerNameDraft, "The customer name cannot be removed."),
      switchingCustomer ? "" : removed(bill.customer?.phone, phoneDraft, "The customer phone cannot be removed."),
      switchingCustomer ? "" : removed(bill.customer?.address, addressDraft, "The customer address cannot be removed."),
      removed(bill.driver_name, driverNameDraft, "The driver name cannot be removed."),
      removed(bill.driver_phone, driverPhoneDraft, "The driver phone cannot be removed."),
      removed(bill.vehicle.number_plate, plate, isSite ? "The site name cannot be removed." : isAppliance ? "The serial cannot be removed." : "The vehicle number cannot be removed."),
      isAppliance || isSite ? "" : removed(bill.vehicle.chassis_number, chassisDraft, "The chassis number cannot be removed."),
      isSite ? "" : removed(bill.vehicle.make, makeDraft, "The make cannot be removed."),
      isSite ? "" : removed(bill.vehicle.model, modelDraft, "The model cannot be removed."),
      isAppliance || isSite ? "" : removed(bill.vehicle.year, yearDraft, "The vehicle year cannot be removed."),
      isAppliance || isSite ? "" : removed(bill.mileage, mileageDraft, "The mileage cannot be removed."),
      showsServiceFields ? removed(bill.next_service_mileage, nextServiceMileageDraft, "The next service km cannot be removed.") : "",
      showsServiceFields && canReminders ? removed(bill.next_service_due_on, nextServiceDueDraft, "The next service date cannot be removed.") : "",
    ].find(Boolean);
    if (!plate || blocked) {
      setError(blocked || (isSite ? "Enter the site name." : isAppliance ? "Enter the serial." : "Enter the vehicle number."));
      return;
    }
    setSavingHeader(true);
    setError("");
    try {
      const payload: Record<string, number | string | null> = {
        customer_id: customerId,
        customer_name: customerNameDraft.trim() || null,
        customer_phone: phoneDraft.trim() || null,
        customer_address: addressDraft.trim() || null,
        driver_name: driverNameDraft.trim() || null,
        driver_phone: driverPhoneDraft.trim() || null,
        number_plate: plate,
        make: makeDraft.trim() || null,
        model: modelDraft.trim() || null,
      };
      if (isSite) {
        payload.site_type = siteTypeDraft;
        payload.fault_description = faultDraft.trim() || null;
      }
      if (isAppliance) {
        payload.appliance_type = applianceTypeDraft;
        payload.fault_description = faultDraft.trim() || null;
        payload.service_place = servicePlaceDraft;
      } else if (!isSite) {
        payload.chassis_number = chassisDraft.trim() || null;
        payload.year = yearDraft.trim() === "" ? null : Number(yearDraft);
        payload.mileage = mileageDraft === "" ? null : Number(mileageDraft);
      }
      if (showsServiceFields && !isAppliance && !isSite) {
        payload.next_service_mileage = nextServiceMileageDraft === "" ? null : Number(nextServiceMileageDraft);
        if (canReminders) {
          payload.next_service_due_on = nextServiceDueDraft === "" ? null : nextServiceDueDraft;
        }
      }
      const updated = await api<Bill>(`/bills/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      setBill(updated);
      fillHeaderDrafts(updated);
      headerEditingRef.current = false;
      setHeaderEditing(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save the vehicle details.");
    } finally {
      setSavingHeader(false);
    }
  }

  async function saveInternalNotes(event: FormEvent) {
    event.preventDefault();
    if (!bill || isClosed) return;
    setSavingNotes(true);
    setError("");
    try {
      const updated = await api<Bill>(`/bills/${id}`, {
        method: "PUT",
        body: JSON.stringify({
          internal_notes: internalNotes || null,
          additional_note_color: isGarage ? noteColor : null,
        }),
      });
      setBill(updated);
      setInternalNotes(updated.internal_notes || updated.notes || "");
      setNoteColor(updated.additional_note_color === "red" ? "red" : "blue");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("bill.err_note"));
    } finally {
      setSavingNotes(false);
    }
  }

  async function saveEmployees(ids: number[]) {
    if (!bill || isClosed) return;
    setEmployeeIds(ids);
    setSavingEmployees(true);
    setError("");
    try {
      const updated = await api<Bill>(`/bills/${id}/employees`, {
        method: "PUT",
        body: JSON.stringify({ employee_ids: ids }),
      });
      setBill(updated);
      setEmployeeIds((updated.employees ?? []).map((employee) => employee.id));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("bill.err_employees"));
    } finally {
      setSavingEmployees(false);
    }
  }

  function openRefundModal() {
    if (!bill || !canRefund) return;
    const refundedQty = new Map<number, number>();
    for (const refund of bill.refunds ?? []) {
      for (const line of refund.items ?? []) {
        refundedQty.set(line.bill_item_id, (refundedQty.get(line.bill_item_id) ?? 0) + Number(line.quantity));
      }
    }
    const refundedAmount = new Map<number, number>();
    for (const refund of bill.refunds ?? []) {
      for (const line of refund.items ?? []) {
        refundedAmount.set(line.bill_item_id, (refundedAmount.get(line.bill_item_id) ?? 0) + Number(line.amount));
      }
    }
    const drafts: RefundDraftLine[] = bill.items
      .filter((item) => item.type !== "discount")
      .map((item) => {
        const soldQty = Number(item.quantity);
        const maxQty = Math.max(0, soldQty - (refundedQty.get(item.id) ?? 0));
        const canRestock = item.type === "part" && Boolean(item.part_id);
        const disposition: RefundDraftLine["disposition"] = canRestock ? "restock" : "none";
        const netTotal = lineNetRefund(item, bill.items, bill);
        return {
          bill_item_id: item.id,
          selected: maxQty > 0,
          quantity: maxQty > 0 ? String(maxQty) : "0",
          disposition,
          maxQty,
          soldQty,
          netTotal,
          refundedAmount: refundedAmount.get(item.id) ?? 0,
          unitPrice: soldQty > 0 ? netTotal / soldQty : Number(item.unit_price),
          description: item.description,
          type: item.type,
          canRestock,
        };
      })
      .filter((line) => line.maxQty > 0);

    setRefundDate(new Date().toISOString().slice(0, 10));
    setRefundReason("");
    setRefundMethod("cash");
    setRefundLines(drafts);
    setRefundOpen(true);
  }

  async function submitRefund(event: FormEvent) {
    event.preventDefault();
    if (!bill || !canRefund) return;
    const selected = refundLines.filter((line) => line.selected && Number(line.quantity) > 0);
    if (!selected.length) {
      setError(t("bill.err_refund_select"));
      return;
    }
    setRefunding(true);
    setError("");
    try {
      await api(`/bills/${id}/refunds`, {
        method: "POST",
        body: JSON.stringify({
          refunded_at: refundDate,
          reason: refundReason,
          method: refundMethod,
          items: selected.map((line) => ({
            bill_item_id: line.bill_item_id,
            quantity: Number(line.quantity),
            disposition: line.canRestock ? line.disposition : "none",
          })),
        }),
      });
      setRefundOpen(false);
      load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("bill.err_refund"));
    } finally {
      setRefunding(false);
    }
  }

  async function confirmClose() {
    if (!bill || isClosed || !isPaid) return;
    setClosing(true);
    setError("");
    try {
      await api(`/bills/${id}/close`, { method: "POST" });
      setPendingClose(false);
      load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("bill.err_close", { kind: t(`terms.${profile.billingSingular}`).toLowerCase() }));
    } finally {
      setClosing(false);
    }
  }

  async function confirmOweIn() {
    if (!bill || isLocked || isPaid || !oweInDate) return;
    setMarkingOweIn(true);
    setError("");
    try {
      await api(`/bills/${id}/owe-in`, { method: "POST", body: JSON.stringify({ due_date: oweInDate }) });
      setPendingOweIn(false);
      setOweInMenu(false);
      load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("bill.err_owe"));
    } finally {
      setMarkingOweIn(false);
    }
  }

  if (!bill) {
    return (
      <AppShell title={t(`terms.${profile.billingSingular}`)} eyebrow={t("bill.eyebrow")}>
        {error ? <ErrorMessage message={error} /> : <PageState message={t("bill.opening", { kind: t(`terms.${profile.billingSingular}`).toLowerCase() })} />}
      </AppShell>
    );
  }

  return (
    <AppShell
      title={bill.bill_number}
      eyebrow={`${bill.vehicle ? jobSubjectLine(bill.vehicle) : (bill.customer?.name ?? t(`terms.${profile.billingSingular}`))}${showJobKind ? ` · ${jobKindLabel}` : ""} · ${billStatusLabel(bill.status, t)}`}
      action={
        <div className="no-print flex w-full min-w-0 flex-wrap items-center gap-2">
          {isGarage && Number(bill.amount_paid) <= 0 && (
            <button
              type="button"
              onClick={() => void toggleHideAmounts()}
              className={`h-8 shrink-0 whitespace-nowrap border px-2.5 text-[11px] font-bold uppercase ${bill.hide_amounts ? "border-[#167c73] bg-[#167c73] text-white" : "border-[#c9c5b9] bg-white"}`}
              title={t("bill.hide_amounts_title")}
            >
              {bill.hide_amounts ? t("bill.repair_note") : t("bill.hide_amounts")}
            </button>
          )}
          {canComeback && (
            <label
              className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap border px-2.5 text-[11px] font-bold uppercase ${bill.is_comeback ? "border-[#b84837] bg-[#b84837] text-white" : "border-[#c9c5b9] bg-white"} ${isClosed || savingComeback || Number(bill.amount_paid) > 0 ? "cursor-not-allowed opacity-70" : ""}`}
              title={t("bill.comeback_title")}
            >
              <input
                type="checkbox"
                checked={Boolean(bill.is_comeback)}
                disabled={isClosed || savingComeback || Number(bill.amount_paid) > 0}
                onChange={(event) => void toggleComeback(event.target.checked)}
                className="size-3.5 accent-[#b84837]"
              />
              {t("bill.comeback")}
            </label>
          )}
          {canSendSms && (
            <button
              type="button"
              onClick={sendBillSms}
              disabled={sendingSms || !bill.customer?.phone}
              className="grid size-8 shrink-0 place-items-center border border-[#c9c5b9] disabled:cursor-not-allowed disabled:opacity-40"
              title={
                !bill.customer?.phone
                  ? t("bill.sms_need_phone")
                  : canOwnerSms
                    ? t("bill.sms_owner")
                    : stamp === "paid"
                      ? t("bill.sms_paid")
                      : bill.hide_amounts
                        ? t("bill.sms_note")
                        : t("bill.sms_quote")
              }
            >
              <MessageSquare size={15} />
            </button>
          )}
          {canWhatsapp && (
            <button
              type="button"
              onClick={openBillWhatsApp}
              disabled={!bill.customer?.phone || !bill.share_token}
              className="grid size-8 shrink-0 place-items-center border border-[#c9c5b9] disabled:cursor-not-allowed disabled:opacity-40"
              title={!bill.customer?.phone ? t("bill.whatsapp_need_phone") : t("bill.whatsapp")}
            >
              <MessageCircle size={15} />
            </button>
          )}
          <label className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap border border-[#c9c5b9] bg-white px-2.5 text-[11px] font-bold uppercase">
            <input
              type="checkbox"
              checked={printThermal}
              onChange={(event) => setPrintThermal(event.target.checked)}
              className="size-3.5 accent-[#167c73]"
            />
            {t("bill.print_80")}
          </label>
          <label className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap border border-[#c9c5b9] bg-white px-2.5 text-[11px] font-bold uppercase">
            <input
              type="checkbox"
              checked={printWithLogo}
              onChange={(event) => {
                const next = event.target.checked;
                setPrintWithLogo(next);
                try {
                  window.localStorage.setItem("bill-print-with-logo", next ? "1" : "0");
                } catch {
                  /* ignore */
                }
              }}
              className="size-3.5 accent-[#167c73]"
            />
            {t("common.watermark")}
          </label>
          <button onClick={printBill} className="grid size-8 shrink-0 place-items-center border border-[#c9c5b9]" title={t("bill.print_bill")}>
            <Printer size={15} />
          </button>
          {canRefund && (
            <button
              type="button"
              onClick={openRefundModal}
              className="inline-flex h-8 shrink-0 items-center gap-2 border border-[#b84837]/40 bg-white px-2.5 text-[11px] font-semibold text-[#b84837] hover:bg-[#b84837]/5"
              title={t("bill.refund_title")}
            >
              <RotateCcw size={14} />
              <span className="hidden sm:inline">{t("bill.refund")}</span>
            </button>
          )}
          {!isClosed && !isOweIn && (
            <div ref={closeMenuRef} className="relative shrink-0">
              <div className="inline-flex h-8 overflow-hidden border border-[#c9c5b9] bg-white">
                <button
                  type="button"
                  disabled={!canCloseBill}
                  onClick={() => setPendingClose(true)}
                  className="inline-flex h-8 items-center gap-2 px-2.5 text-[11px] font-semibold hover:bg-[#f7f5ef] disabled:cursor-not-allowed disabled:opacity-40"
                  title={
                    hasPendingCheque
                      ? t("bill.close_cheques")
                      : isPaid
                      ? t("bill.close_title", { kind: t(`terms.${profile.billingSingular}`).toLowerCase() })
                      : t("bill.close_pay_first", { kind: t(`terms.${profile.billingSingular}`).toLowerCase() })
                  }
                >
                  <Lock size={14} />
                  <span className="hidden sm:inline">{t("bill.close")}</span>
                </button>
                <span className="w-px self-stretch bg-[#c9c5b9]" />
                <button
                  type="button"
                  onClick={() => setOweInMenu((open) => !open)}
                  className="grid h-8 w-8 place-items-center hover:bg-[#f7f5ef]"
                  title={t("bill.more_close")}
                  aria-label={t("bill.more_close")}
                  aria-expanded={oweInMenu}
                >
                  <ChevronDown size={16} />
                </button>
              </div>
              {oweInMenu && (
                <div className="absolute right-0 z-30 mt-1 min-w-[160px] border border-[#c9c5b9] bg-white shadow-[0_12px_28px_rgba(24,27,25,0.16)]">
                  <button
                    type="button"
                    disabled={isPaid}
                    onClick={() => {
                      setOweInMenu(false);
                      setOweInDate(new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10));
                      setPendingOweIn(true);
                    }}
                    className="block w-full px-4 py-2.5 text-left text-sm font-semibold hover:bg-[#f7f5ef] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {t("bill.owe_in")}
                  </button>
                </div>
              )}
            </div>
          )}
          {isOweIn && canCloseBill && (
            <button
              type="button"
              onClick={() => setPendingClose(true)}
              className="inline-flex h-8 items-center gap-2 border border-[#20221f] bg-white px-2.5 text-[11px] font-semibold hover:bg-[#20221f] hover:text-white"
            >
              <Lock size={16} />
              <span className="hidden sm:inline">{t("bill.close")}</span>
            </button>
          )}
          {isOweIn && hasPendingCheque && (
            <span className="text-[10px] font-semibold uppercase text-[#b8860b]">{t("bill.cheque_pending")}</span>
          )}
        </div>
      }
    >
      <ConfirmModal
        open={Boolean(pendingDelete)}
        title={pendingDelete?.kind === "payment" ? t("bill.remove_payment") : t("bill.remove_line")}
        message={
          pendingDelete?.kind === "payment"
            ? t("bill.remove_payment_msg", { method: pendingDelete.method.toUpperCase(), amount: money(pendingDelete.amount) })
            : t("bill.remove_item_msg", { label: pendingDelete?.label ?? t("bill.this_line") })
        }
        confirmLabel={pendingDelete?.kind === "payment" ? t("bill.remove_payment") : t("bill.remove_item")}
        tone="danger"
        busy={deleting}
        onCancel={() => {
          if (!deleting) setPendingDelete(null);
        }}
        onConfirm={confirmDelete}
      />
      <ConfirmModal
        open={pendingClose}
        title={t("bill.close_kind", { kind: t(`terms.${profile.billingSingular}`).toLowerCase() })}
        message={t("bill.close_msg", { kind: t(`terms.${profile.billingSingular}`).toLowerCase() })}
        confirmLabel={t("bill.close_kind", { kind: t(`terms.${profile.billingSingular}`).toLowerCase() })}
        tone="default"
        busy={closing}
        onCancel={() => {
          if (!closing) setPendingClose(false);
        }}
        onConfirm={confirmClose}
      />
      <ConfirmModal
        open={pendingOweIn}
        title={t("bill.owe_title")}
        message={t("bill.owe_msg", { kind: t(`terms.${profile.billingSingular}`).toLowerCase() })}
        confirmLabel={t("bill.owe_confirm")}
        tone="teal"
        busy={markingOweIn}
        onCancel={() => {
          if (!markingOweIn) setPendingOweIn(false);
        }}
        onConfirm={confirmOweIn}
      >
        <label className="mt-4 block text-xs font-bold uppercase">
          {t("bill.due_date")}
          <input
            type="date"
            min={new Date().toISOString().slice(0, 10)}
            value={oweInDate}
            onChange={(event) => setOweInDate(event.target.value)}
            className={`${inputClass} mt-2`}
          />
        </label>
      </ConfirmModal>
      {refundOpen && (
        <div className="no-print fixed inset-0 z-50 grid place-items-center bg-black/55 p-4">
          <form
            onSubmit={submitRefund}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto bg-[#f3f0e8] p-5"
          >
            <h2 className="font-display text-2xl font-semibold uppercase">{t("bill.refund_bill")}</h2>
            <p className="mt-1 text-sm text-[#6f746e]">
              {t("bill.refund_hint")}
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-bold uppercase">
                {t("bill.refund_date")}
                <input
                  type="date"
                  required
                  value={refundDate}
                  onChange={(event) => setRefundDate(event.target.value)}
                  className={`${inputClass} mt-2`}
                />
              </label>
              <label className="block text-xs font-bold uppercase">
                {t("common.method")}
                <select
                  value={refundMethod}
                  onChange={(event) => setRefundMethod(event.target.value)}
                  className={`${inputClass} mt-2`}
                >
                  <option value="cash">{t("method.cash")}</option>
                  <option value="card">{t("method.card")}</option>
                  <option value="bank_transfer">{t("method.bank_transfer")}</option>
                  <option value="other">{t("method.other")}</option>
                </select>
              </label>
            </div>
            <label className="mt-3 block text-xs font-bold uppercase">
              {t("common.reason")}
              <textarea
                required
                rows={3}
                value={refundReason}
                onChange={(event) => setRefundReason(event.target.value)}
                className={`${inputClass} mt-2`}
                placeholder={t("bill.refund_reason_placeholder")}
              />
            </label>
            <div className="mt-4 space-y-3">
              {refundLines.map((line) => (
                <div key={line.bill_item_id} className="border border-[#d7d3c8] bg-white p-3 text-sm">
                  <label className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={line.selected}
                      onChange={(event) => {
                        const checked = event.target.checked;
                        setRefundLines((rows) => rows.map((row) => (
                          row.bill_item_id === line.bill_item_id ? { ...row, selected: checked } : row
                        )));
                      }}
                      className="mt-1 size-4 accent-[#167c73]"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="font-semibold">{line.description}</span>
                      <span className="mt-0.5 block text-[11px] uppercase text-[#6f746e]">
                        {t("bill.up_to", { type: billItemLabel(line.type, profile, t), qty: line.maxQty, price: money(line.unitPrice) })}
                      </span>
                    </span>
                  </label>
                  {line.selected && (
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <label className="block text-[11px] font-bold uppercase">
                        {t("common.quantity")}
                        <input
                          type="number"
                          min={line.canRestock ? 1 : 0.01}
                          max={line.maxQty}
                          step={line.canRestock ? 1 : 0.01}
                          value={line.quantity}
                          onChange={(event) => {
                            const value = event.target.value;
                            setRefundLines((rows) => rows.map((row) => (
                              row.bill_item_id === line.bill_item_id ? { ...row, quantity: value } : row
                            )));
                          }}
                          className={`${inputClass} mt-1`}
                        />
                      </label>
                      {line.canRestock ? (
                        <div>
                          <p className="text-[11px] font-bold uppercase">{t("common.stock")}</p>
                          <div className="mt-1 flex flex-wrap gap-2">
                            {([
                              ["restock", t("bill.return_stock")],
                              ["write_off", t("bill.write_off")],
                            ] as const).map(([value, label]) => (
                              <button
                                key={value}
                                type="button"
                                onClick={() => setRefundLines((rows) => rows.map((row) => (
                                  row.bill_item_id === line.bill_item_id ? { ...row, disposition: value } : row
                                )))}
                                className={`h-8 border px-2.5 text-[11px] font-semibold ${
                                  line.disposition === value
                                    ? "border-[#20221f] bg-[#20221f] text-white"
                                    : "border-[#c9c5b9] bg-white"
                                }`}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <p className="self-end text-[11px] text-[#6f746e]">{t("bill.money_only")}</p>
                      )}
                    </div>
                  )}
                </div>
              ))}
              {refundLines.length === 0 && (
                <p className="text-sm text-[#6f746e]">{t("bill.nothing_refund")}</p>
              )}
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#d7d3c8] pt-4">
              <p className="text-sm font-semibold">{t("bill.refund_total", { amount: money(refundTotal) })}</p>
              <div className="flex gap-2">
                <button type="button" disabled={refunding} onClick={() => setRefundOpen(false)} className="inline-flex h-8 items-center justify-center border border-[#cbc7bc] bg-white px-2.5 text-[11px] font-semibold text-[#20221f] disabled:opacity-50">
                  {t("common.cancel")}
                </button>
                <button type="submit" disabled={refunding || refundTotal <= 0} className={buttonClass}>
                  {refunding ? t("bill.refunding") : t("bill.confirm_refund")}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
      {warrantyItem && (
        <div className="no-print fixed inset-0 z-50 grid place-items-center bg-black/55 p-4">
          <form
            onSubmit={saveWarranty}
            className="w-full max-w-md bg-[#f3f0e8] p-5"
          >
            <h2 className="font-display text-2xl font-semibold uppercase">{t("warranty.title")}</h2>
            <p className="mt-1 text-sm text-[#6f746e]">{warrantyItem.description}</p>
            <div className="mt-4">
              <WarrantyFields
                key={warrantyItem.id}
                purchaseDate={bill?.admission_date}
                months={warrantyItem.warranty_months}
                startsOn={warrantyItem.warranty_starts_on}
                until={warrantyItem.warranty_until}
              />
            </div>
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={() => setWarrantyItem(null)} className="inline-flex h-8 flex-1 items-center justify-center border border-[#cbc7bc] bg-white px-2.5 text-[11px] font-semibold text-[#20221f]">{t("common.cancel")}</button>
              <button disabled={savingWarranty} className={`${buttonClass} flex-1`}>{savingWarranty ? t("common.saving") : t("warranty.save")}</button>
            </div>
          </form>
        </div>
      )}
      <BillingBranchBanner />
      {!isClosed && (
        <div className="no-print mb-4 grid grid-cols-2 xl:hidden">
          <button
            type="button"
            onClick={() => setFloorPane("work")}
            className={`h-11 text-sm font-semibold ${floorPane === "work" ? "bg-[#20221f] text-white" : "border border-[#d7d3c8] bg-white"}`}
          >
            {t("bill.bill_items")}
          </button>
          <button
            type="button"
            onClick={() => {
              setFloorPane("pay");
              setMode(isOweIn ? "payment" : "item");
            }}
            className={`inline-flex h-11 items-center justify-center gap-1 text-sm font-semibold ${floorPane === "pay" && (isOweIn || mode === "item") ? "bg-[#20221f] text-white" : "border border-[#d7d3c8] bg-white"}`}
          >
            {isOweIn ? t("bill.payment") : (
              <>
                <Plus size={16} />
                {t("bill.add_item")}
              </>
            )}
          </button>
        </div>
      )}
      <div className={`bill-print-sheet min-w-0 max-w-full ${isGarage ? "garage-bill-print" : ""} ${!isClosed && Number(bill.balance_due) > 0 ? "pb-12 xl:pb-0" : ""}`}>
      <BillWatermark src={printWithLogo ? logoUrl : null} printOnly />

      <div className="grid min-w-0 items-start gap-3 xl:grid-cols-[1.55fr_0.75fr] print:block print:space-y-2">
        <div className={`min-w-0 space-y-3 print:space-y-2 ${!isClosed && floorPane !== "work" ? "hidden" : "block"} xl:block print:block`}>
          <Panel className={`bill-letterhead p-2.5 sm:p-3 ${headerEditing ? "overflow-visible" : "overflow-hidden"}`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="bill-letterhead-brand flex min-w-0 items-start gap-2.5">
                {logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={logoUrl}
                    alt={tenant?.business_name ?? t("bill.business_logo")}
                    className="bill-logo h-10 w-10 shrink-0 object-contain border border-[#d7d3c8] bg-white p-0.5"
                  />
                ) : (
                  <div className="bill-logo-placeholder grid h-10 w-10 shrink-0 place-items-center border border-dashed border-[#c9c5b9] bg-[#fbfaf6] text-center text-[8px] font-bold uppercase text-[#6f746e]">
                    {t("bill.no_logo")}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="break-words font-display text-base font-semibold uppercase leading-tight sm:text-lg">
                    {tenant?.business_name ?? t("bill.business")}
                  </p>
                  {isMultiBranch() && bill.branch?.name && (
                    <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#167c73]">{bill.branch.name}</p>
                  )}
                  <p className="mt-0.5 text-xs font-semibold text-[#20221f]">{bill.bill_number}</p>
                  {bill.is_free && (
                    <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wide text-[#167c73]">{t("bill.free")}</p>
                  )}
                  {bill.is_comeback && (
                    <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wide text-[#b84837]">{t("bill.comeback_badge")}</p>
                  )}
                  <p className="bill-print-date text-[10px] font-semibold text-[#20221f] print:text-[9px]">
                    {bill.job_kind === "parts_sale" ? (
                      t("print.date", {
                        date: bill.created_at
                          ? new Date(bill.created_at).toLocaleString(locale === "si" ? "si-LK" : "en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
                          : formatDate(bill.admission_date),
                      })
                    ) : (
                      <>
                        <span className="hidden print:inline">
                          {t("print.date", { date: formatDate(bill.admission_date) })}
                        </span>
                        <label className="no-print inline-flex items-center gap-2 font-normal normal-case">
                          <span className="text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">{t("admit.job_date")}</span>
                          <input
                            type="date"
                            value={jobDateDraft}
                            disabled={savingJobDate}
                            onChange={(event) => {
                              const next = event.target.value;
                              setJobDateDraft(next);
                              if (next) void saveJobDate(next);
                            }}
                            className="h-7 border border-[#c9c5b9] bg-white px-1.5 text-[11px] font-semibold text-[#20221f] outline-none focus:border-[#167c73] disabled:opacity-60"
                          />
                        </label>
                      </>
                    )}
                  </p>
                  <div className="mt-0.5 space-y-0 text-[10px] leading-snug text-[#6f746e] print:text-[9px]">
                    {(bill.branch?.address || tenant?.address) && <p><span className="text-[#6f746e]">{t("common.address")}:</span> {bill.branch?.address || tenant?.address}</p>}
                    {tenant?.tin && <p><span className="text-[#6f746e]">{t("common.tin")}:</span> {tenant.tin}</p>}
                    {contactPhones.map((phone) => (
                      <p key={phone} className="bill-contact-line"><span className="text-[#6f746e]">{t("common.mobile")}:</span> {phone}</p>
                    ))}
                    {contactEmail && <p className="bill-contact-line"><span className="text-[#6f746e]">{t("common.email")}:</span> {contactEmail}</p>}
                  </div>
                </div>
              </div>
              <div className="flex w-full flex-col items-start text-left text-[9px] uppercase text-[#6f746e] sm:w-auto sm:shrink-0 sm:items-end sm:text-right">
                <p className="font-bold text-[#167c73]">
                  {hidePrintMoney ? t("bill.repair_note") : t("bill.tax_invoice", { kind: t(`terms.${profile.billingSingular}`).toLowerCase() })}
                  {showJobKind && !hidePrintMoney ? <span className="bill-print-kind">{` · ${jobKindLabel}`}</span> : ""}
                </p>
                <p className="mt-0.5 normal-case">{new Date().toLocaleString(locale === "si" ? "si-LK" : "en-LK")}</p>
                <BillStatusSeal stamp={stamp} paymentDate={paymentDate} />
              </div>
            </div>
          </Panel>

          <Panel className={isGarageInstant ? "bill-instant-meta" : undefined}>
            <form onSubmit={saveHeader}>
              <div className="flex items-stretch">
                <div className={`bill-meta grid min-w-0 flex-1 gap-x-3 gap-y-2 p-2.5 sm:grid-cols-2 sm:p-3 lg:grid-cols-4 ${headerEditing ? "hidden print:grid" : ""}`}>
                  <div className="bill-customer min-w-0">
                    <p className="text-[9px] font-bold uppercase tracking-wide text-[#6f746e]">{t("common.customer")}</p>
                    <p className="mt-0.5 text-[13px] font-semibold leading-tight">{bill.customer?.name ?? t("common.walk_in")}</p>
                    {bill.customer?.phone && (
                      <p className="text-[11px] leading-tight text-[#6f746e]">{bill.customer.phone}</p>
                    )}
                    {bill.customer?.address && (
                      <p className="mt-0.5 text-[10px] leading-tight text-[#6f746e]">{bill.customer.address}</p>
                    )}
                    <WholesaleBillMeta salesRef={bill.sales_ref} quotationDate={bill.quotation_date} deliveryDate={bill.delivery_date} />
                    {bill.vehicle && (bill.driver_name || bill.driver_phone) && (
                      <p className="mt-1 text-[11px] leading-tight">
                        <span className="text-[9px] font-bold uppercase tracking-wide text-[#6f746e]">{t("bill.driver")} </span>
                        {[bill.driver_name, bill.driver_phone].filter(Boolean).join(" · ")}
                      </p>
                    )}
                  </div>
                  {bill.vehicle ? (
                    <>
                      <div className="min-w-0">
                        <p className="text-[9px] font-bold uppercase tracking-wide text-[#6f746e]">{isSite ? t("admit.site") : isAppliance ? t("admit.appliance") : profile.type === "device_repair" ? t("admit.device") : t("common.vehicle")}</p>
                        <p className="mt-0.5 text-[13px] font-semibold leading-tight tracking-wide">{isSite ? bill.vehicle.number_plate : isAppliance ? applianceTypeLabel(bill.vehicle.appliance_type, bill.vehicle.appliance_type_name) : bill.vehicle.number_plate}</p>
                        <p className="text-[11px] leading-tight text-[#6f746e]">
                          {isSite
                            ? (bill.vehicle.site_type === "commercial" ? t("admit.commercial") : t("admit.home"))
                            : isAppliance
                            ? bill.vehicle.number_plate
                            : ([bill.vehicle.make, bill.vehicle.model, bill.vehicle.year].filter((part) => part != null && String(part).trim() !== "").join(" ") || "—")}
                        </p>
                        {isAppliance && (
                          <p className="text-[11px] leading-tight text-[#6f746e]">
                            {[bill.vehicle.make, bill.vehicle.model].filter((part) => part != null && String(part).trim() !== "").join(" ") || "—"}
                          </p>
                        )}
                      </div>
                      {isSite ? (
                        <div className="min-w-0">
                          <p className="text-[9px] font-bold uppercase tracking-wide text-[#6f746e]">{t("admit.recorder_brand")}</p>
                          <p className="mt-0.5 text-[12px] font-semibold leading-tight">{[bill.vehicle.make, bill.vehicle.model].filter((part) => part != null && String(part).trim() !== "").join(" ") || "—"}</p>
                          {bill.vehicle.fault_description && <p className="text-[11px] leading-tight text-[#6f746e]">{bill.vehicle.fault_description}</p>}
                        </div>
                      ) : isAppliance ? (
                        <div className="min-w-0">
                          <p className="text-[9px] font-bold uppercase tracking-wide text-[#6f746e]">{t("admit.service_place")}</p>
                          <p className="mt-0.5 text-[12px] font-semibold leading-tight">{bill.service_place === "on_site" ? t("admit.on_site") : t("admit.workshop")}</p>
                          {bill.vehicle.fault_description && <p className="text-[11px] leading-tight text-[#6f746e]">{bill.vehicle.fault_description}</p>}
                        </div>
                      ) : (
                      <div className="min-w-0">
                        <p className="text-[9px] font-bold uppercase tracking-wide text-[#6f746e]">{t("bill.chassis")}</p>
                        <p className="mt-0.5 break-all text-[11px] leading-tight">{bill.vehicle.chassis_number || "—"}</p>
                      </div>
                      )}
                      {!isAppliance && !isSite && (
                      <div className="min-w-0">
                        <p className="text-[9px] font-bold uppercase tracking-wide text-[#6f746e]">{t("bill.mileage")}</p>
                        <p className="mt-0.5 text-[12px] font-semibold leading-tight">
                          {bill.mileage != null && bill.mileage !== "" ? t("common.km", { count: Number(bill.mileage).toLocaleString() }) : "—"}
                          {showsServiceFields && (bill.next_service_mileage != null && bill.next_service_mileage !== ""
                            ? ` · ${t("bill.next_service")} ${Number(bill.next_service_mileage).toLocaleString()} km`
                            : "")}
                          {showsServiceFields && bill.next_service_due_on ? ` · ${formatDate(bill.next_service_due_on)}` : ""}
                        </p>
                      </div>
                      )}
                    </>
                  ) : (
                    <div className="bill-instant-kind sm:col-span-2">
                      <p className="text-[9px] font-bold uppercase tracking-wide text-[#6f746e]">
                        {isStore ? (bill.job_kind === "repair" ? t("bill.repair") : t("bill.sale")) : bill.job_kind === "parts_sale" ? t("bill.instant_bill") : t("common.type")}
                      </p>
                      <p className="mt-0.5 text-[13px] font-semibold leading-tight">
                        {isStore
                          ? (bill.notes || (bill.job_kind === "repair" ? t("bill.repair_job") : t("bill.counter_sale")))
                          : (bill.job_kind === "parts_sale" ? (isCctv ? t("bill.instant_bill") : t("bill.no_vehicle")) : t(`terms.${profile.label}`))}
                      </p>
                    </div>
                  )}
                  {(bill.warranty_until || Number(bill.warranty_months) > 0) && (
                    <div className="min-w-0">
                      <p className="text-[9px] font-bold uppercase tracking-wide text-[#6f746e]">{t("common.warranty")}</p>
                      <p className="mt-0.5 text-[12px] font-semibold leading-tight">
                        {warrantyLabel(bill.warranty_months, bill.warranty_until, bill.warranty_starts_on, t)}
                      </p>
                    </div>
                  )}
                </div>
                {headerEditing && bill.vehicle && (
                  <div className="no-print grid min-w-0 flex-1 grid-cols-2 gap-x-3 gap-y-3 p-3 lg:grid-cols-4">
                    <p className="col-span-2 text-[10px] font-bold uppercase tracking-wide text-[#20221f] lg:col-span-4">{t("common.customer")}</p>
                    <div ref={customerNameBoxRef} className="relative min-w-0">
                      <HeaderField label={t("admit.customer_name")}>
                        <input
                          value={customerNameDraft}
                          onChange={(event) => {
                            setCustomerNameDraft(event.target.value);
                            setSelectedCustomerId(null);
                            setSelectedCustomerName("");
                            setShowCustomerSuggestions(true);
                          }}
                          onFocus={() => {
                            if (customerMatches.length > 0) setShowCustomerSuggestions(true);
                          }}
                          autoComplete="off"
                          className={headerInputClass}
                        />
                      </HeaderField>
                      {lookingUpCustomer && (
                        <p className="mt-1 text-[10px] font-normal normal-case text-[#6f746e]">{t("admit.looking_up")}</p>
                      )}
                      {showCustomerSuggestions && customerMatches.length > 0 && (
                        <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-56 overflow-y-auto border border-[#d7d3c8] bg-white shadow-lg">
                          {customerMatches.map((match) => (
                            <button
                              key={match.id}
                              type="button"
                              onClick={() => chooseCustomer(match)}
                              className="block w-full border-b border-[#e2ded4] px-2.5 py-2 text-left last:border-b-0 hover:bg-[#f7f5ef]"
                            >
                              <p className="text-[12px] font-semibold normal-case text-[#20221f]">{match.name}</p>
                              <p className="text-[11px] font-normal normal-case text-[#6f746e]">
                                {match.phone || "—"}
                                {match.vehicles_count != null ? ` · ${t(match.vehicles_count === 1 ? "admit.vehicles_one" : "admit.vehicles_many", { count: match.vehicles_count })}` : ""}
                              </p>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <HeaderField label={t("admit.customer_phone")}>
                      <input
                        type="tel"
                        value={customerPhoneDraft}
                        onChange={(event) => {
                          setCustomerPhoneDraft(event.target.value);
                          setCustomerContactDirty(true);
                        }}
                        className={headerInputClass}
                      />
                    </HeaderField>
                    <HeaderField label={isSite ? t("admit.site_address") : t("admit.customer_address")} className="col-span-2">
                      <input
                        value={customerAddressDraft}
                        onChange={(event) => {
                          setCustomerAddressDraft(event.target.value);
                          setCustomerContactDirty(true);
                        }}
                        className={headerInputClass}
                      />
                    </HeaderField>
                    {!isSite && <p className="col-span-2 mt-1 text-[10px] font-bold uppercase tracking-wide text-[#20221f] lg:col-span-4">{t("bill.driver")}</p>}
                    {!isSite && (
                    <>
                    <HeaderField label={t("admit.driver_name")}>
                      <input value={driverNameDraft} onChange={(event) => setDriverNameDraft(event.target.value)} className={headerInputClass} />
                    </HeaderField>
                    <HeaderField label={t("admit.driver_phone")}>
                      <input type="tel" value={driverPhoneDraft} onChange={(event) => setDriverPhoneDraft(event.target.value)} className={headerInputClass} />
                    </HeaderField>
                    </>
                    )}
                    <p className="col-span-2 mt-1 text-[10px] font-bold uppercase tracking-wide text-[#20221f] lg:col-span-4">{isSite ? t("admit.site") : isAppliance ? t("admit.appliance") : profile.type === "device_repair" ? t("admit.device") : t("common.vehicle")}</p>
                    {isSite && (
                      <HeaderField label={t("admit.site_type")}>
                        <select value={siteTypeDraft} onChange={(event) => setSiteTypeDraft(event.target.value)} className={headerInputClass}>
                          <option value="home">{t("admit.home")}</option>
                          <option value="commercial">{t("admit.commercial")}</option>
                        </select>
                      </HeaderField>
                    )}
                    {isAppliance && (
                      <HeaderField label={t("admit.appliance_type")}>
                        <select value={applianceTypeDraft} onChange={(event) => setApplianceTypeDraft(event.target.value)} className={headerInputClass}>
                          {(applianceTypes.length > 0 ? applianceTypes : Object.keys(APPLIANCE_TYPE_LABELS).map((key) => ({ key, name: APPLIANCE_TYPE_LABELS[key] }))).map((row) => (
                            <option key={row.key} value={row.key}>
                              {APPLIANCE_TYPE_LABELS[row.key] ? t(`admit.appliance_${row.key}`) : row.name}
                            </option>
                          ))}
                        </select>
                      </HeaderField>
                    )}
                    <HeaderField label={isSite ? t("admit.site_name") : isAppliance ? t("admit.serial") : profile.type === "device_repair" ? t("admit.device") : t("admit.number_plate")}>
                      <input value={plateDraft} onChange={(event) => setPlateDraft(event.target.value.toUpperCase())} className={`${headerInputClass} font-semibold uppercase tracking-wide`} />
                    </HeaderField>
                    {!isAppliance && !isSite && (
                      <HeaderField label={t("bill.chassis")}>
                        <input value={chassisDraft} onChange={(event) => setChassisDraft(event.target.value.toUpperCase())} className={`${headerInputClass} uppercase`} />
                      </HeaderField>
                    )}
                    <HeaderField label={isSite ? t("admit.recorder_brand") : isAppliance || profile.type === "device_repair" ? t("admit.brand") : t("admit.make")}>
                      <input value={makeDraft} onChange={(event) => setMakeDraft(event.target.value)} className={headerInputClass} />
                    </HeaderField>
                    <HeaderField label={isSite ? t("admit.recorder_model") : t("admit.model")}>
                      <input value={modelDraft} onChange={(event) => setModelDraft(event.target.value)} className={headerInputClass} />
                    </HeaderField>
                    {!isAppliance && !isSite && (
                      <HeaderField label={profile.type === "device_repair" ? t("admit.year_device") : t("admit.year")}>
                        <input type="number" min="1900" max={new Date().getFullYear() + 1} value={yearDraft} onChange={(event) => setYearDraft(event.target.value)} className={headerInputClass} />
                      </HeaderField>
                    )}
                    {!isAppliance && !isSite && (
                      <HeaderField label={t("bill.current_km")}>
                        <input type="number" min="0" step="1" value={mileageDraft} onChange={(event) => setMileageDraft(event.target.value)} className={`${headerInputClass} tabular-nums`} />
                      </HeaderField>
                    )}
                    {(isAppliance || isSite) && (
                      <HeaderField label={isSite ? t("admit.site_notes") : t("admit.fault")}>
                        <input value={faultDraft} onChange={(event) => setFaultDraft(event.target.value)} className={headerInputClass} />
                      </HeaderField>
                    )}
                    {isAppliance && (
                      <HeaderField label={t("admit.service_place")}>
                        <select value={servicePlaceDraft} onChange={(event) => setServicePlaceDraft(event.target.value)} className={headerInputClass}>
                          <option value="workshop">{t("admit.workshop")}</option>
                          <option value="on_site">{t("admit.on_site")}</option>
                        </select>
                      </HeaderField>
                    )}
                    {showsServiceFields && !isAppliance && !isSite && (
                      <HeaderField label={t("bill.next_km")}>
                        <input type="number" min="0" step="1" value={nextServiceMileageDraft} onChange={(event) => setNextServiceMileageDraft(event.target.value)} className={`${headerInputClass} tabular-nums`} />
                      </HeaderField>
                    )}
                    {showsServiceFields && !isAppliance && !isSite && canReminders && (
                      <HeaderField label={t("bill.next_due")}>
                        <input type="date" value={nextServiceDueDraft} onChange={(event) => setNextServiceDueDraft(event.target.value)} className={headerInputClass} />
                      </HeaderField>
                    )}
                  </div>
                )}
                {bill.vehicle && !isClosed && (
                  <div className="no-print flex shrink-0 flex-col justify-start gap-1 border-l border-[#e8e4da] px-2 pt-3">
                    {headerEditing ? (
                      <>
                        <button type="button" onClick={() => void saveHeader()} disabled={savingHeader} className={`${headerSideButton} border-[#20221f] bg-[#20221f] text-white disabled:opacity-50`}>
                          {savingHeader ? "..." : t("common.save")}
                        </button>
                        <button type="button" onClick={cancelHeaderEdit} disabled={savingHeader} className={`${headerSideButton} border-[#c9c5b9] bg-white`}>
                          {t("common.cancel")}
                        </button>
                      </>
                    ) : (
                      <button type="button" onClick={beginHeaderEdit} className={`${headerSideButton} border-[#20221f] bg-white`}>
                        {t("common.edit")}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </form>
          </Panel>

          {bill.is_free && bill.free_reason && (
            <div className="border border-[#1b365d]/25 bg-[#1b365d]/10 px-3 py-2 text-sm text-[#1b365d]">
              <p className="text-[10px] font-bold uppercase tracking-wide">{t("bill.free_reason")}</p>
              <p className="mt-1 whitespace-pre-wrap">{bill.free_reason}</p>
            </div>
          )}

          {smsNotice && (
            <div className="no-print border border-[#167c73]/20 bg-[#167c73]/10 px-3 py-2 text-xs text-[#167c73]">
              {smsNotice}
            </div>
          )}

          {error && <div className="no-print"><ErrorMessage message={error} /></div>}
          {isClosed && (
            <div className="no-print flex flex-wrap items-center gap-2 border border-[#20221f]/15 bg-[#20221f]/5 px-3 py-2 text-xs text-[#20221f]">
              <Lock size={14} />
              {t("bill.closed_banner", { kind: t(`terms.${profile.billingSingular}`).toLowerCase() })}
              {amountRefunded > 0 ? ` ${t("bill.refunded_amount", { amount: money(amountRefunded) })}` : ""}
              {" "}{t("bill.closed_actions")}
            </div>
          )}
          {isOweIn && (
            <div className="no-print flex items-center gap-2 border border-[#2b6cb0]/20 bg-[#2b6cb0]/8 px-3 py-2 text-xs text-[#2b6cb0]">
              <Lock size={14} />
              {bill.owe_in_due_date
                ? t("bill.owe_until", { kind: t(`terms.${profile.billingSingular}`).toLowerCase(), date: formatDate(bill.owe_in_due_date) })
                : `${t("bill.owe_banner", { kind: t(`terms.${profile.billingSingular}`).toLowerCase() })} ${t("bill.owe_items_locked")}`}
            </div>
          )}

          <Panel>
            <div className="bill-section-head border-b border-[#d7d3c8] px-3 py-2">
              <h2 className="font-display text-base font-semibold uppercase sm:text-lg">{isCombinedJob ? t("admit.both") : t("bill.bill_items")}</h2>
            </div>
            <div className="bill-items-scroll print:overflow-visible">
              <table className="bill-items-table w-full min-w-[36rem] text-left text-xs print:min-w-0">
                <colgroup>
                  <col className="bill-col-desc w-[36%]" />
                  <col className="bill-col-type w-[14%]" />
                  <col className="bill-col-qty w-[10%]" />
                  <col className="bill-col-rate w-[14%]" />
                  {canLineVat && <col className="bill-col-vat w-[10%]" />}
                  {canLineDiscount && <col className="bill-col-discount w-[14%]" />}
                  {canLineExtra && <col className="bill-col-extra no-print w-[12%]" />}
                  <col className="bill-col-total w-[14%]" />
                  {!isLocked && <col className="no-print w-10" />}
                </colgroup>
                <thead className="bg-[#eeece5] text-[9px] uppercase text-[#6f746e]">
                  <tr>
                    <th className="bill-col-desc px-3 py-2">{t("common.description")}</th>
                    <th className="bill-col-type px-2 py-2">{t("common.type")}</th>
                    <th className="bill-col-qty px-2 py-2 text-right">{t("common.qty")}</th>
                    <th className="bill-col-rate px-2 py-2 text-right">{t("bill.rate")}</th>
                    {canLineVat && <th className="bill-col-vat px-2 py-2 text-right">{t("bill.line_vat")}</th>}
                    {canLineDiscount && <th className="bill-col-discount px-2 py-2 text-right">{t("bill.line_discount")}</th>}
                    {canLineExtra && <th className="bill-col-extra no-print px-2 py-2 text-right">{t("bill.line_extra")}</th>}
                    <th className="bill-col-total px-3 py-2 text-right">{t("common.total")}</th>
                    {!isLocked && <th className="no-print px-2 py-2" />}
                  </tr>
                </thead>
                <tbody>
                  {isCombinedJob && (["service", "repair"] as const).map((section) => {
                    const lines = chargeItems.filter((item) => lineSection(item, bill.job_kind) === section);
                    const subtotal = lines.reduce((sum, item) => sum + (item.is_free || item.shop_use ? 0 : Number(item.line_total)), 0);
                    return (
                      <Fragment key={section}>
                        <tr className="border-t border-[#d7d3c8] bg-[#f7f5ef]">
                          <td colSpan={itemColumnCount + (isLocked ? 0 : 1)} className="px-3 py-2 text-[10px] font-bold uppercase">
                            {section === "service" ? t("bills.service") : t("bills.repair")}
                            <span className={`float-right tabular-nums ${hidePrintMoney ? "print:hidden" : ""}`}>{money(subtotal)}</span>
                          </td>
                        </tr>
                        {lines.map((item) => (
                          <ChargeItemRow
                            key={item.id}
                            item={item}
                            profile={profile}
                            isLocked={isLocked}
                            savingLaborHours={savingLaborHours}
                            onSaveHours={saveLaborHours}
                            onSavePrice={canEditServicePrice ? saveLinePrice : undefined}
                            onRemove={remove}
                            laborAsQty={isGarageInstant}
                            canWarranty={canWarranty}
                            onEditWarranty={setWarrantyItem}
                            hideAmountsOnPrint={hidePrintMoney}
                            technicians={lineTechnicians}
                            onAssignTechnician={canAssignLine && !isLocked ? assignTechnician : undefined}
                            showTechnicianName={canShowTechnicians}
                            showLineVat={canLineVat}
                            vatEditable={!isClosed}
                            onSaveVat={saveLineVat}
                            showLineDiscount={canLineDiscount}
                            onSaveDiscount={saveLineDiscount}
                            showLineExtra={canLineExtra}
                            onSaveExtra={saveLineExtra}
                            showFree={canFreeService}
                            savingFree={savingFreeId === item.id}
                            onToggleFree={toggleLineFree}
                            showShopUse={isPaintShop && bill?.job_kind !== "parts_sale"}
                            savingShopUse={savingShopUseId === item.id}
                            onToggleShopUse={toggleLineShopUse}
                          />
                        ))}
                      </Fragment>
                    );
                  })}
                  {!isCombinedJob && chargeGroups.map((row) => {
                    if (row.kind === "group") {
                      const open = Boolean(expandedPanels[row.groupId]);
                      return (
                        <Fragment key={row.groupId}>
                          <tr className="border-t border-[#e2ded4] align-top">
                            <td className="bill-col-desc px-3 py-2 break-words">
                              <button
                                type="button"
                                onClick={() => setExpandedPanels((current) => ({ ...current, [row.groupId]: !open }))}
                                className="no-print mr-1 inline-flex align-middle text-[#6f746e]"
                                aria-expanded={open}
                                aria-label={open ? t("bill.hide_details", { name: row.name }) : t("bill.show_details", { name: row.name })}
                              >
                                <ChevronDown size={14} className={`transition ${open ? "" : "-rotate-90"}`} />
                              </button>
                              <span className="font-semibold">{row.name}</span>
                              {row.shopCost > 0 && (
                                <p className="no-print mt-0.5 text-[10px] font-semibold uppercase text-[#6f746e]">
                                  {t("bill.shop_material_cost")}: {money(row.shopCost)}
                                </p>
                              )}
                            </td>
                            <td className="bill-col-type px-2 py-2 whitespace-nowrap text-[#6f746e]">{t("bill.panel")}</td>
                            <td className="bill-col-qty px-2 py-2 whitespace-nowrap text-right tabular-nums">—</td>
                            <td className="bill-col-rate px-2 py-2 whitespace-nowrap text-right tabular-nums">—</td>
                            {canLineVat && <td className="bill-col-vat px-2 py-2 text-right tabular-nums">—</td>}
                            {canLineDiscount && <td className="bill-col-discount px-2 py-2 text-right tabular-nums">—</td>}
                            {canLineExtra && <td className="bill-col-extra no-print px-2 py-2 text-right tabular-nums">—</td>}
                            <td className="bill-col-total px-3 py-2 whitespace-nowrap text-right tabular-nums">
                              <span className={hidePrintMoney ? "print:hidden" : ""}>{money(row.total)}</span>
                              {hidePrintMoney && <span className="hidden print:inline">—</span>}
                            </td>
                            {!isLocked && (
                              <td className="no-print px-2 py-2">
                                <button onClick={() => remove(row.items[0].id)} className="text-[#b84837]" title={t("bill.remove_panel")}>
                                  <Trash2 size={14} />
                                </button>
                              </td>
                            )}
                          </tr>
                          {row.items.map((item) => (
                            <ChargeItemRow
                              key={item.id}
                              item={item}
                              profile={profile}
                              isLocked={isLocked}
                              savingLaborHours={savingLaborHours}
                              onSaveHours={saveLaborHours}
                              onSavePrice={canEditServicePrice ? saveLinePrice : undefined}
                              onRemove={remove}
                              laborAsQty={isGarageInstant}
                              canWarranty={canWarranty}
                              onEditWarranty={setWarrantyItem}
                              hideOnPrint
                              hideAmountsOnPrint={hidePrintMoney}
                              nested
                              visible={open}
                              technicians={lineTechnicians}
                              onAssignTechnician={canAssignLine && !isLocked ? assignTechnician : undefined}
                              showTechnicianName={canShowTechnicians}
                              showLineVat={canLineVat}
                              vatEditable={!isClosed}
                              onSaveVat={saveLineVat}
                              showLineDiscount={canLineDiscount}
                              onSaveDiscount={saveLineDiscount}
                              showLineExtra={canLineExtra}
                              onSaveExtra={saveLineExtra}
                              showFree={canFreeService}
                              savingFree={savingFreeId === item.id}
                              onToggleFree={toggleLineFree}
                              showShopUse={isPaintShop && bill?.job_kind !== "parts_sale"}
                              savingShopUse={savingShopUseId === item.id}
                              onToggleShopUse={toggleLineShopUse}
                            />
                          ))}
                        </Fragment>
                      );
                    }
                    return (
                      <ChargeItemRow
                        key={row.item.id}
                        item={row.item}
                        profile={profile}
                        isLocked={isLocked}
                        savingLaborHours={savingLaborHours}
                        onSaveHours={saveLaborHours}
                        onSavePrice={canEditServicePrice ? saveLinePrice : undefined}
                        onRemove={remove}
                        laborAsQty={isGarageInstant}
                        canWarranty={canWarranty}
                        onEditWarranty={setWarrantyItem}
                        hideOnPrint={Boolean(row.item.shop_use)}
                        hideAmountsOnPrint={hidePrintMoney}
                        technicians={lineTechnicians}
                        onAssignTechnician={canAssignLine && !isLocked ? assignTechnician : undefined}
                        showTechnicianName={canShowTechnicians}
                        showLineVat={canLineVat}
                        vatEditable={!isClosed}
                        onSaveVat={saveLineVat}
                        showLineDiscount={canLineDiscount}
                        onSaveDiscount={saveLineDiscount}
                        showLineExtra={canLineExtra}
                        onSaveExtra={saveLineExtra}
                        showFree={canFreeService}
                        savingFree={savingFreeId === row.item.id}
                        onToggleFree={toggleLineFree}
                        showShopUse={isPaintShop && bill?.job_kind !== "parts_sale"}
                        savingShopUse={savingShopUseId === row.item.id}
                        onToggleShopUse={toggleLineShopUse}
                      />
                    );
                  })}
                </tbody>
                {discountItems.length > 0 && (
                  <tbody>
                    <tr className="bill-discount-row border-t-2 border-[#167c73]/35 bg-[#e7f4f2]">
                      <td colSpan={itemColumnCount} className="px-3 py-1.5 text-[9px] font-bold uppercase tracking-wide text-[#167c73]">
                        {t("common.discount")}
                      </td>
                      {!isLocked && <td className="no-print" />}
                    </tr>
                    {discountItems.map((item) => (
                      <tr key={item.id} className="bill-discount-row border-t border-[#167c73]/20 bg-[#e7f4f2] align-top text-[#167c73]">
                        <td className="bill-col-desc px-3 py-2 font-semibold break-words">{item.description}</td>
                        <td className="bill-col-type px-2 py-2 whitespace-nowrap">
                          {billItemLabel(item.type, profile, t)}
                        </td>
                        <td className="bill-col-qty px-2 py-2 whitespace-nowrap text-right tabular-nums">
                          {Number(item.quantity) > 1 ? Number(item.quantity) : "—"}
                        </td>
                        <td className="bill-col-rate px-2 py-2 whitespace-nowrap text-right tabular-nums">
                          <span className={hidePrintMoney ? "print:hidden" : ""}>{money(item.unit_price)}</span>
                          {hidePrintMoney && <span className="hidden print:inline">—</span>}
                        </td>
                        {canLineVat && <td className="bill-col-vat" />}
                        {canLineDiscount && <td className="bill-col-discount" />}
                        {canLineExtra && <td className="bill-col-extra no-print" />}
                        <td className="bill-col-total px-3 py-2 whitespace-nowrap text-right font-semibold tabular-nums">
                          <span className={hidePrintMoney ? "print:hidden" : ""}>-{money(item.line_total)}</span>
                          {hidePrintMoney && <span className="hidden print:inline">—</span>}
                          {isOweIn && (
                            <button type="button" onClick={() => remove(item.id)} className="no-print ml-2 align-middle text-[#b84837]" title={t("bill.remove_item")}>
                              <Trash2 size={14} />
                            </button>
                          )}
                        </td>
                        {!isLocked && (
                          <td className="no-print px-2 py-2">
                            <button onClick={() => remove(item.id)} className="text-[#b84837]" title={t("bill.remove_item")}>
                              <Trash2 size={14} />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                )}
              </table>
              {billItems.length === 0 && <p className="p-5 text-center text-xs text-[#6f746e]">{t("bill.no_charges")}</p>}
            </div>
          </Panel>

          {bill.payments.length > 0 && (
            <Panel>
              <div className="bill-section-head border-b border-[#d7d3c8] px-5 py-4">
                <h2 className="font-display text-2xl font-semibold uppercase">{t("bill.payments")}</h2>
              </div>
              <div className="divide-y divide-[#e2ded4]">
                {bill.payments.map((payment) => (
                  <div key={payment.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                    <div className="min-w-0 flex-1">
                      <span className="uppercase text-[#6f746e]">{t(`method.${payment.method}`)}</span>
                      {payment.method === "cheque" && (
                        <p className="mt-0.5 text-[11px] text-[#6f746e]">
                          {payment.cheque_number ? `#${payment.cheque_number}` : t("method.cheque")}
                          {payment.cheque_date ? ` · ${formatDate(payment.cheque_date)}` : ""}
                          {payment.cheque_status ? ` · ${t(`status.${payment.cheque_status}`)}` : ""}
                          {payment.reference ? ` · ${payment.reference}` : ""}
                        </p>
                      )}
                    </div>
                    <strong className="tabular-nums">{money(payment.amount)}</strong>
                    {!isClosed && payment.method === "cheque" && payment.cheque_status === "pending" && (
                      <>
                        <button
                          type="button"
                          disabled={clearingPaymentId === payment.id}
                          onClick={() => void clearCheque(payment.id)}
                          className="no-print text-[11px] font-bold uppercase text-[#167c73]"
                        >
                          {t("common.clear")}
                        </button>
                        <button
                          type="button"
                          disabled={clearingPaymentId === payment.id}
                          onClick={() => void bounceCheque(payment.id)}
                          className="no-print text-[11px] font-bold uppercase text-[#b84837]"
                        >
                          {t("bill.bounce")}
                        </button>
                      </>
                    )}
                    {!isLocked && (
                      <button
                        type="button"
                        onClick={() => removePayment(payment.id)}
                        className="no-print text-[#b84837]"
                        title={t("bill.remove_payment")}
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </Panel>
          )}

          {(bill.refunds?.length ?? 0) > 0 && (
            <Panel className="no-print">
              <div className="bill-section-head border-b border-[#d7d3c8] px-5 py-4">
                <h2 className="font-display text-2xl font-semibold uppercase">{t("bill.refunds")}</h2>
              </div>
              <div className="divide-y divide-[#e2ded4]">
                {(bill.refunds ?? []).map((refund) => (
                  <div key={refund.id} className="space-y-2 px-5 py-3 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[#b84837]">{money(refund.amount)}</span>
                      <span className="uppercase text-[#6f746e]">{t(`method.${refund.method}`)}</span>
                      <span className="text-[#6f746e]">{formatDate(refund.refunded_at)}</span>
                    </div>
                    <p className="text-[#4f544e]">{refund.reason}</p>
                    <ul className="space-y-1 text-[12px] text-[#6f746e]">
                      {(refund.items ?? []).map((item) => (
                        <li key={item.id}>
                          {item.bill_item?.description ?? t("bill.item_n", { id: item.bill_item_id })}
                          {" · "}
                          {t("bill.qty_short", { qty: item.quantity })}
                          {" · "}
                          {money(item.amount)}
                          {item.disposition === "restock"
                            ? ` · ${t("bill.returned_stock")}`
                            : item.disposition === "write_off"
                              ? ` · ${t("bill.written_off")}`
                              : ""}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </Panel>
          )}
          {canWarranty && (usesVehicleJobs(profile.type) || isSite) && !isGarageInstant && !isCctvInstant && (
            <Panel className="no-print">
              <div className="border-b border-[#d7d3c8] px-5 py-3">
                <h2 className="font-display text-xl font-semibold uppercase">{t("warranty.job_title")}</h2>
                <p className="text-[11px] text-[#6f746e]">{t("warranty.job_hint")}</p>
              </div>
              <form onSubmit={saveJobWarranty} className="space-y-3 p-5">
                <WarrantyFields
                  key={`${bill.id}-${bill.warranty_months ?? ""}-${bill.warranty_until ?? ""}`}
                  purchaseDate={bill.admission_date}
                  months={bill.warranty_months}
                  startsOn={bill.warranty_starts_on}
                  until={bill.warranty_until}
                  hint={t("warranty.job_fields_hint")}
                />
                {!isLocked && (
                  <button type="submit" disabled={savingJobWarranty} className={buttonClass}>
                    {savingJobWarranty ? t("common.saving") : t("warranty.save")}
                  </button>
                )}
              </form>
            </Panel>
          )}

          {!isGarageInstant && (
          <Panel className="staff-only no-print">
            <div className="border-b border-[#d7d3c8] px-5 py-3">
              <h2 className="font-display text-xl font-semibold uppercase">{t("bill.staff_only")}</h2>
              <p className="text-[11px] text-[#6f746e]">
                {isClosed
                  ? t("bill.locked_notes")
                  : isGarage
                    ? t("bill.staff_garage")
                    : t("bill.staff_hidden")}
              </p>
            </div>
            <div className="grid gap-5 p-5 lg:grid-cols-2">
              <form onSubmit={saveInternalNotes} className="space-y-2">
                <label className="block text-[11px] font-bold uppercase">
                  {isGarage ? t("bill.additional_note") : t("bill.internal_note")}
                  <textarea
                    value={internalNotes}
                    onChange={(event) => setInternalNotes(event.target.value)}
                    rows={4}
                    disabled={isClosed}
                    className={`${inputClass} mt-2 disabled:opacity-60`}
                    placeholder={isGarage
                      ? t("bill.note_print_placeholder")
                      : t("bill.note_staff_placeholder")}
                  />
                </label>
                {isGarage && (
                  <div>
                    <p className="text-[10px] font-bold uppercase text-[#6f746e]">{t("bill.note_background")}</p>
                    <div className="mt-2 flex items-center gap-1.5">
                      {(["blue", "red"] as const).map((color) => (
                        <button
                          key={color}
                          type="button"
                          disabled={isClosed}
                          onClick={() => setNoteColor(color)}
                          aria-label={color === "red" ? t("common.maroon") : t("common.navy")}
                          aria-pressed={noteColor === color}
                          className={`size-7 border disabled:opacity-50 ${
                            color === "red" ? "bg-[#7a1c2e]" : "bg-[#1b365d]"
                          } ${noteColor === color ? "border-[#20221f] ring-2 ring-[#20221f] ring-offset-1" : "border-transparent"}`}
                        />
                      ))}
                    </div>
                  </div>
                )}
                {!isClosed && (
                  <button type="submit" disabled={savingNotes} className={buttonClass}>
                    {savingNotes ? t("common.saving") : t("bill.save_note")}
                  </button>
                )}
              </form>
              {canAssignEmployees && (
                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase">{t("bill.assigned_employees")} <span className="font-normal text-[#6f746e]">{t("common.optional")}</span></p>
                  <EmployeePicker
                    employees={employeeOptions}
                    selectedIds={employeeIds}
                    onChange={(ids) => { void saveEmployees(ids); }}
                    disabled={savingEmployees || isClosed}
                  />
                  {savingEmployees && <p className="text-[11px] text-[#6f746e]">{t("common.saving")}</p>}
                  {canCommission && (bill.employees ?? []).length > 0 && (
                    laborExcessCommission ? (
                      <div className="space-y-2 border border-[#d7d3c8] bg-[#fbfaf6] p-2">
                        <p className="text-[11px] leading-relaxed text-[#6f746e]">
                          Counts toward the month once this job is paid. Repair labor counts in full. Service labor counts at {commissionRules.service_share_percent}%. Commission is {commissionRules.excess_percent}% of the amount above salary.
                        </p>
                        <ul className="space-y-2">
                          {(bill.employees ?? []).map((employee) => {
                            const ownLines = (bill.items ?? []).filter((item) => item.employee_id === employee.id && COMMISSION_LINE_TYPES.has(item.type));
                            const counted = ownLines.reduce((sum, item) => {
                              const share = commissionSharePercent(item, bill.job_kind, commissionRules);
                              return sum + Math.round(Number(item.line_total) * share) / 100;
                            }, 0);
                            return (
                              <li key={employee.id} className="text-xs">
                                <strong>{employee.name}</strong>
                                <span className="ml-2 text-[#6f746e]">Counts {money(counted)}</span>
                                {ownLines.length > 0 && (
                                  <span className="mt-0.5 block text-[11px] text-[#6f746e]">{ownLines.map((item) => item.description).join(", ")}</span>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ) : (
                    <ul className="space-y-2 border border-[#d7d3c8] bg-[#fbfaf6] p-2">
                      {(bill.employees ?? []).map((employee) => {
                        const ownLines = (bill.items ?? []).filter((item) => item.employee_id === employee.id && ["labor", "service_addon", "service", "charge"].includes(item.type));
                        const deducted = Boolean(employee.pivot?.commission_deducted_at);
                        const percent = Number(employee.commission_percent || 0);
                        const amount = deducted
                          ? Number(employee.pivot?.commission_amount || 0)
                          : ownLines.reduce((sum, item) => sum + Math.round(Number(item.line_total) * percent) / 100, 0);
                        return (
                          <li key={employee.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span>
                              <strong>{employee.name}</strong>
                              <span className="ml-2 text-[#6f746e]">{percent}% · {money(amount)}</span>
                              {ownLines.length > 0 && (
                                <span className="mt-0.5 block text-[11px] text-[#6f746e]">{ownLines.map((item) => item.description).join(", ")}</span>
                              )}
                            </span>
                            {deducted ? (
                              <span className="font-bold uppercase text-[#167c73]">Deducted</span>
                            ) : (
                              <button
                                type="button"
                                disabled={isClosed || amount <= 0}
                                onClick={() => {
                                  setError("");
                                  api<Bill>(`/bills/${id}/commissions/${employee.id}`, { method: "POST" })
                                    .then((updated) => setBill(updated))
                                    .catch((caught) => setError(caught instanceof Error ? caught.message : "Could not deduct commission."));
                                }}
                                className="h-7 border border-[#20221f] px-2 text-[10px] font-bold uppercase disabled:opacity-50"
                              >
                                Deduct
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                    )
                  )}
                </div>
              )}
              {canJobBoard && !isClosed && bill.job_kind !== "parts_sale" && (
                <label className="block text-[11px] font-bold uppercase">
                  {t("job_board.floor_status")}
                  <select
                    value={bill.floor_status || "waiting"}
                    disabled={savingFloor}
                    onChange={(event) => {
                      const floor_status = event.target.value;
                      setSavingFloor(true);
                      api<Bill>(`/bills/${id}/floor-status`, { method: "PUT", body: JSON.stringify({ floor_status }) })
                        .then((updated) => setBill(updated))
                        .catch((caught) => setError(caught instanceof Error ? caught.message : t("job_board.move_failed")))
                        .finally(() => setSavingFloor(false));
                    }}
                    className={`${inputClass} mt-2 font-normal normal-case`}
                  >
                    {["waiting", "diagnosis", "waiting_parts", "in_progress", "qc", "ready"].map((status) => (
                      <option key={status} value={status}>{t(`job_board.${status}`)}</option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          </Panel>
          )}

          {canJobProgress && (isGarage || isPaint || isAc) && bill.job_kind !== "parts_sale" && (
            <JobProgress
              billId={bill.id}
              readOnly={isClosed}
              customerName={bill.customer?.name}
              customerPhone={bill.customer?.phone}
              vehicleNumber={bill.vehicle?.number_plate}
              shopName={tenant?.business_name}
              workRevision={bill.items.map((item) => `${item.id}:${item.type}:${item.description}:${item.panel_name ?? ""}`).join("|")}
            />
          )}
          {canAdmitPhotos && isGarage && bill.job_kind !== "parts_sale" && (
            <JobPhotos billId={bill.id} readOnly={isClosed} kind="admit" max={5} />
          )}
          {canJobPhotos && (isGarage || isAc) && bill.job_kind !== "parts_sale" && (
            <JobPhotos billId={bill.id} readOnly={isClosed} />
          )}
          {canJobVideos && (isGarage || isAc) && bill.job_kind !== "parts_sale" && (
            <JobVideos billId={bill.id} readOnly={isClosed} />
          )}

        </div>

        <div className={`space-y-3 print:mt-2 ${!isClosed && floorPane !== "pay" ? "hidden" : "block"} xl:block print:block`}>
          {!isClosed && (
          <Panel className="no-print xl:sticky xl:top-3">
            {!isOweIn && (
            <>
            <div className="hidden grid-cols-2 border-b border-[#d7d3c8] xl:grid">
              <button onClick={() => setMode("item")} className={`h-8 text-[11px] font-semibold ${mode === "item" ? "bg-[#20221f] text-white" : ""}`}>
                <Plus className="inline" size={16} /> {t("bill.add_item")}
              </button>
              <button onClick={() => setMode("payment")} className={`h-8 text-[11px] font-semibold ${mode === "payment" ? "bg-[#167c73] text-white" : ""}`}>
                <CreditCard className="inline" size={16} /> {t("bill.payment")}
              </button>
            </div>
            {mode === "payment" && (
              <div className="flex h-11 items-center justify-center gap-2 bg-[#167c73] text-sm font-semibold text-white xl:hidden">
                <CreditCard size={16} />
                {t("bill.payment")}
              </div>
            )}
            </>
            )}
            {isOweIn && (
              <div className="grid grid-cols-2 border-b border-[#d7d3c8]">
                <button type="button" onClick={() => setMode("item")} className={`inline-flex h-8 items-center justify-center gap-1 text-[11px] font-semibold ${mode === "item" ? "bg-[#20221f] text-white" : ""}`}>
                  <Percent size={14} /> {t("common.discount")}
                </button>
                <button type="button" onClick={() => setMode("payment")} className={`inline-flex h-8 items-center justify-center gap-1 text-[11px] font-semibold ${mode === "payment" ? "bg-[#167c73] text-white" : ""}`}>
                  <CreditCard size={14} /> {t("bill.record_payment")}
                </button>
              </div>
            )}
            {isOweIn && mode === "item" ? (
              <form onSubmit={addOweInDiscount} className="space-y-3 p-5">
                {(isGarage || isPaint || isAc) && (
                  <label className="block text-xs font-bold uppercase">
                    {t("bill.discount_type")}
                    <select
                      value={selectedDiscountTypeId}
                      onChange={(event) => setSelectedDiscountTypeId(event.target.value)}
                      className={`${inputClass} mt-2`}
                    >
                      <option value="">{t("bill.custom_discount")}</option>
                      {discountTypes.map((row) => (
                        <option key={row.id} value={row.id}>
                          {row.name}
                          {row.mode === "percent" ? ` · ${Number(row.value)}%` : ` · ${money(row.value)}`}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {selectedDiscountType ? (
                  <p className="text-sm text-[#167c73]">
                    {selectedDiscountType.mode === "percent"
                      ? t("bill.discount_percent_preview", {
                          name: selectedDiscountType.name,
                          percent: Number(selectedDiscountType.value),
                        })
                      : t("bill.discount_amount_preview", {
                          name: selectedDiscountType.name,
                          amount: money(selectedDiscountType.value),
                        })}
                  </p>
                ) : (
                  <>
                    <label className="block text-xs font-bold uppercase">
                      {t("common.description")}
                      <input name="description" required className={`${inputClass} mt-2`} placeholder={t("bill.discount_placeholder")} />
                    </label>
                    <label className="block text-xs font-bold uppercase">
                      {t("common.amount")}
                      <input name="unit_price" type="number" min="0.01" step="0.01" required className={`${inputClass} mt-2`} />
                    </label>
                  </>
                )}
                <button disabled={addingOweDiscount} className={`${buttonClass} w-full`}>
                  <Plus size={17} />{addingOweDiscount ? t("bill.adding") : t("bill.add_to_bill")}
                </button>
              </form>
            ) : mode === "item" ? (
              serviceWorkspace && serviceAddMode === "services" ? (
                <div className="flex max-h-[min(78vh,46rem)] flex-col">
                  <div className="space-y-3 overflow-y-auto p-4">
                    {isCombinedJob && <CombinedSectionPicker section={combinedSection} onChange={setCombinedSection} />}
                    <ServiceAddModeToggle
                      mode={serviceAddMode}
                      onChange={switchServiceAddMode}
                      paint={isPaint}
                      hideDiscount={isCombinedJob}
                    />
                    {!isPaint && !isAc && vehicleClasses.length > 0 && (
                      <label className="block text-xs font-bold uppercase">
                        {t("bill.vehicle_type")}
                        <select
                          value={serviceClassId}
                          disabled={isLocked}
                          onChange={(event) => void selectServiceClass(event.target.value)}
                          className={`${inputClass} mt-1.5`}
                        >
                          {!serviceClassId && (
                            <option value="">{t("bill.pick_vehicle_type")}</option>
                          )}
                          {vehicleClasses.map((row) => (
                            <option key={row.id} value={row.id}>{row.name}</option>
                          ))}
                        </select>
                      </label>
                    )}
                    <label className="flex cursor-pointer items-center gap-2 border border-[#d7d3c8] bg-[#fbfaf6] px-2.5 py-2">
                      <input
                        type="checkbox"
                        checked={serviceCustom}
                        onChange={(event) => setServiceCustom(event.target.checked)}
                        className="size-4 accent-[#167c73]"
                      />
                      <span className="text-[10px] font-bold uppercase">{t("bill.custom_item")}</span>
                    </label>
                    <label className="block text-xs font-bold uppercase">
                      {t("common.quantity")}
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={addonQty}
                        onChange={(event) => setAddonQty(event.target.value)}
                        className={`${inputClass} mt-2`}
                      />
                    </label>
                    {serviceCustom ? (
                      <form onSubmit={addCustomService} className="space-y-3">
                        <p className="text-xs text-[#6f746e]">{t("bill.custom_service_hint")}</p>
                        <label className="block text-xs font-bold uppercase">
                          {t("common.description")}
                          <input
                            value={customServiceName}
                            onChange={(event) => setCustomServiceName(event.target.value)}
                            className={`${inputClass} mt-2`}
                            placeholder={t("bill.custom_item_placeholder")}
                            autoComplete="off"
                          />
                        </label>
                        <label className="block text-xs font-bold uppercase">
                          {t("common.amount")}
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={customServicePrice}
                            onChange={(event) => setCustomServicePrice(event.target.value)}
                            className={`${inputClass} mt-2`}
                            placeholder="0.00"
                          />
                        </label>
                        <button
                          type="submit"
                          disabled={addingCustomService || addingItem || isLocked}
                          className={`${buttonClass} w-full`}
                        >
                          {addingCustomService ? t("bill.adding") : t("bill.add_to_bill")}
                        </button>
                      </form>
                    ) : (
                      <>
                        <p className="text-xs font-bold uppercase">{isPaint ? t("bill.packages") : isAc ? t("bill.ac_services") : t("bill.services")}</p>
                        <div className="grid grid-cols-2 gap-1.5">
                          {offeredAddons.map((addon) => {
                            const busy = addingAddonId === addon.id;
                            const shownPrice = isPaint || isAc ? Number(addon.price) : addonTypePrice(addon);
                            return (
                              <button
                                key={addon.id}
                                type="button"
                                disabled={Boolean(addingAddonId) || addingItem || addingCustomService || needsServiceClass}
                                onClick={() => addAddon(addon)}
                                className={`min-h-16 border px-2 py-2 text-left ${
                                  addon.is_full_service
                                    ? "border-[#167c73] bg-[#167c73] text-white hover:bg-[#12665f]"
                                    : "border-[#d7d3c8] bg-[#fbfaf6] hover:border-[#20221f]"
                                } disabled:opacity-50`}
                              >
                                <span className="block text-[10px] font-bold uppercase leading-tight">{addon.name}</span>
                                {(busy || shownPrice !== null) && (
                                  <span className={`mt-1 block text-xs tabular-nums ${addon.is_full_service ? "text-white/80" : "text-[#6f746e]"}`}>
                                    {busy ? t("bill.adding") : money(shownPrice ?? 0)}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                        {offeredAddons.length === 0 ? (
                          <p className="text-sm text-[#6f746e]">{isPaint ? t("bill.no_packages") : isAc ? t("bill.no_ac_services") : t("bill.no_services")}</p>
                        ) : needsServiceClass ? (
                          <p className="text-xs text-[#b84837]">{t("bill.pick_vehicle_type")}</p>
                        ) : isAc ? (
                          <p className="text-xs text-[#6f746e]">{t("bill.ac_service_price_hint")}</p>
                        ) : !isPaint ? (
                          <p className="text-xs text-[#6f746e]">{t("bill.service_price_hint")}</p>
                        ) : null}
                      </>
                    )}
                  </div>
                </div>
              ) : (
              <form key={formKey} onSubmit={addItem} className="flex max-h-[min(78vh,46rem)] flex-col">
                <div className="space-y-3 overflow-y-auto p-4">
                {isCombinedJob && <CombinedSectionPicker section={combinedSection} onChange={setCombinedSection} />}
                {serviceWorkspace && (
                  <ServiceAddModeToggle
                    mode={serviceAddMode}
                    onChange={switchServiceAddMode}
                    paint={isPaint}
                    hideDiscount={isCombinedJob}
                  />
                )}
                {!serviceWorkspace && (
                <div>
                  <p className="mb-2 text-xs font-bold uppercase">{t("common.type")}</p>
                  <div className="flex gap-1">
                    {pickerTypes.map((option) => {
                      const selected = activeType === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => {
                            setType(option.value);
                            setSelectedPartId("");
                            setPartQuery("");
                            setOutsidePart(false);
                            setCustomerPart(false);
                            setSelectedDiscountTypeId("");
                            setLineDiscountPercent("");
                          }}
                          className={`h-7 min-w-0 flex-1 border px-1 text-center text-[9px] font-bold uppercase leading-none ${
                            selected
                              ? "border-[#20221f] bg-[#20221f] text-white"
                              : "border-[#d7d3c8] bg-[#fbfaf6] text-[#20221f] hover:border-[#20221f]"
                          }`}
                        >
                          {isGarageInstant && option.value === "labor"
                            ? t("bill.custom_item")
                            : isPaintShop && option.value === "part" && bill?.job_kind !== "parts_sale"
                              ? t("terms.Inventory")
                              : t(`terms.${option.label}`)}
                        </button>
                      );
                    })}
                  </div>
                  <input type="hidden" name="type" value={activeType} />
                </div>
                )}
                {serviceWorkspace && <input type="hidden" name="type" value={serviceAddMode === "discount" ? "discount" : "part"} />}

                {isStockType ? (
                  <>
                    {(!isStore || bill?.job_kind === "repair") && !isGarageInstant ? (
                    <div className="grid gap-1.5 sm:grid-cols-2">
                      <label className="flex cursor-pointer items-center gap-2 border border-[#d7d3c8] bg-[#fbfaf6] px-2.5 py-2">
                        <input
                          type="checkbox"
                          checked={outsidePart}
                          onChange={(event) => {
                            const checked = event.target.checked;
                            setOutsidePart(checked);
                            if (checked) {
                              setCustomerPart(false);
                              setSelectedPartId("");
                              setPartQuery("");
                            }
                          }}
                          className="size-4 accent-[#167c73]"
                        />
                        <span className="text-[10px] font-bold uppercase">{t("bill.bought_outside")}</span>
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 border border-[#d7d3c8] bg-[#fbfaf6] px-2.5 py-2">
                        <input
                          type="checkbox"
                          checked={customerPart}
                          onChange={(event) => {
                            const checked = event.target.checked;
                            setCustomerPart(checked);
                            if (checked) {
                              setOutsidePart(false);
                              setSelectedPartId("");
                              setPartQuery("");
                            }
                          }}
                          className="size-4 accent-[#167c73]"
                        />
                        <span className="text-[10px] font-bold uppercase">{t("bill.customer_supplied")}</span>
                      </label>
                    </div>
                    ) : null}

                    {useStockSearch ? (
                      <div key="stock-search" className="space-y-3">
                        <label className="block text-xs font-bold uppercase">
                          {t("bill.search_scan")}
                          <span className="relative mt-2 block">
                            <input
                              value={partQuery}
                              onChange={(event) => {
                                const value = event.target.value;
                                setPartQuery(value);
                                const exact = findPartByCode(value);
                                if (exact) {
                                  setSelectedPartId(String(exact.id));
                                  setError("");
                                } else {
                                  setSelectedPartId("");
                                }
                              }}
                              onKeyDown={(event) => {
                                if (event.key !== "Enter") return;
                                event.preventDefault();
                                void selectPartByScan(partQuery);
                              }}
                              className={`${inputClass} ${partQuery ? "pr-9" : ""}`}
                              placeholder={t("bill.scan_placeholder")}
                              autoComplete="off"
                            />
                            {partQuery && (
                              <button
                                type="button"
                                onClick={() => {
                                  setPartQuery("");
                                  setSelectedPartId("");
                                }}
                                className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center text-[#6f746e] hover:text-[#20221f]"
                                aria-label={t("common.clear")}
                              >
                                <X size={16} />
                              </button>
                            )}
                          </span>
                        </label>
                        {partQuery.trim() && (
                          <div className="max-h-44 overflow-y-auto border border-[#d7d3c8] bg-white">
                            {filteredParts.length === 0 ? (
                              <p className="p-3 text-sm text-[#6f746e]">{t("bill.no_matching_stock")}</p>
                            ) : (
                              filteredParts.map((part) => (
                                <button
                                  type="button"
                                  key={part.id}
                                  onClick={() => {
                                    setSelectedPartId(String(part.id));
                                    setError("");
                                  }}
                                  className={`flex w-full items-center justify-between border-b border-[#eeeae1] px-3 py-2 text-left text-sm ${selectedPartId === String(part.id) ? "bg-[#167c73]/10" : "hover:bg-[#f7f5ef]"}`}
                                >
                                  <span>
                                    <span className="font-semibold">{part.name}</span>
                                    {part.barcode && (
                                      <span className="mt-0.5 block text-[10px] text-[#6f746e]">{t("common.barcode", { code: part.barcode })}</span>
                                    )}
                                  </span>
                                  <span className="text-xs text-[#6f746e]">{formatStockQty(part.stock_qty, part.stock_unit, isPaint)} · {partPriceLabel(part)}</span>
                                </button>
                              ))
                            )}
                          </div>
                        )}
                        {selectedPart && (
                          <p className="text-xs text-[#167c73]">
                            {t("common.selected", { name: selectedPart.name })}
                            {selectedPart.barcode ? ` · ${selectedPart.barcode}` : ""}
                          </p>
                        )}
                        {isPaintShop && bill?.job_kind !== "parts_sale" && !customerPart && (
                          <label className="flex items-center gap-2 text-xs font-bold uppercase text-[#6f746e]" title={t("bill.shop_use_title")}>
                            <input
                              type="checkbox"
                              checked={standaloneShopUse}
                              onChange={(event) => setStandaloneShopUse(event.target.checked)}
                              className="size-3.5 accent-[#167c73]"
                            />
                            {t("bill.shop_use")}
                          </label>
                        )}
                      </div>
                    ) : outsidePart ? (
                      <div key="outside-part" className="space-y-3">
                        <label className="block text-xs font-bold uppercase">
                          {t("bill.part_description")}
                          <input name="description" required className={`${inputClass} mt-2`} placeholder={t("bill.outside_placeholder")} />
                        </label>
                        <div className="grid grid-cols-2 gap-3">
                          <label className="block text-xs font-bold uppercase">
                            {t("bill.selling_price")}
                            <input name="unit_price" type="number" min="0" step="0.01" required className={`${inputClass} mt-2`} />
                          </label>
                          <label className="block text-xs font-bold uppercase">
                            {t("bill.purchase_cost")}
                            <input name="purchase_unit_cost" type="number" min="0" step="0.01" required className={`${inputClass} mt-2`} />
                          </label>
                        </div>
                        <p className="text-[11px] text-[#6f746e]">
                          {t("bill.purchase_hint")}
                        </p>
                      </div>
                    ) : (
                      <div key="customer-part">
                        <label className="block text-xs font-bold uppercase">
                          {t("bill.part_description")}
                          <input name="description" required className={`${inputClass} mt-2`} placeholder={t("bill.customer_part_placeholder")} />
                        </label>
                      </div>
                    )}
                  </>
                ) : isPanelComposer ? (
                  <>
                    <p className="text-[11px] text-[#6f746e]">
                      {t("bill.panel_hint")}{" "}
                      <Link href="/parts?unit=ml" className="font-bold uppercase text-[#20221f]">{t("bill.add_colour")}</Link>
                    </p>
                    <label className="block text-xs font-bold uppercase">
                      Panel
                      <select
                        value={panelCustom ? "__custom__" : panelName}
                        onChange={(event) => {
                          const value = event.target.value;
                          if (value === "__custom__") {
                            setPanelCustom(true);
                            setPanelName("");
                          } else {
                            setPanelCustom(false);
                            setPanelName(value);
                          }
                        }}
                        required={!panelCustom}
                        className={`${inputClass} mt-2`}
                      >
                        <option value="">{t("bill.select_panel")}</option>
                        {PAINT_PANEL_NAMES.map((name) => (
                          <option key={name} value={name}>{t(`panels.${name}`)}</option>
                        ))}
                        <option value="__custom__">{t("bill.other_panel")}</option>
                      </select>
                    </label>
                    {panelCustom && (
                      <label className="block text-xs font-bold uppercase">
                        {t("bill.panel_name")}
                        <input
                          name="panel_name"
                          required
                          className={`${inputClass} mt-2`}
                          placeholder={t("bill.panel_placeholder")}
                        />
                      </label>
                    )}
                    <div className="space-y-2 border-t border-[#e2ded4] pt-3">
                      <p className="text-xs font-bold uppercase">{t("bill.labor")}</p>
                      <LaborCatalogPicker
                        categories={laborCategories}
                        selectedId=""
                        placeholder={t("bill.search_labor_paint")}
                        onSelect={(item) => {
                          if (item) addComposerLabor(item);
                        }}
                      />
                      {composerLabor.map((row) => (
                        <div key={row.key} className="border border-[#d7d3c8] bg-[#fbfaf6] p-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <p className="min-w-0 text-sm font-semibold">{row.name}</p>
                            <button
                              type="button"
                              onClick={() => setComposerLabor((current) => current.filter((entry) => entry.key !== row.key))}
                              className="text-[#b84837]"
                              aria-label={t("picker.remove_name", { name: row.name })}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                          <div className="mt-2 grid grid-cols-[1fr_auto] items-end gap-2">
                            <label className="text-[10px] font-bold uppercase">
                              {t("common.hours")}
                              <input
                                type="number"
                                min="0.01"
                                step="0.01"
                                required
                                value={row.hours}
                                onChange={(event) => setComposerLabor((current) => current.map((entry) => entry.key === row.key ? { ...entry, hours: event.target.value } : entry))}
                                className={`${inputClass} mt-1`}
                              />
                            </label>
                            <p className="pb-2 text-right text-sm font-semibold tabular-nums">
                              {money(Number(row.hours || 0) * row.rate)}
                            </p>
                          </div>
                          <p className="mt-1 text-[10px] text-[#6f746e]">{t("common.per_hour", { amount: money(row.rate) })}</p>
                        </div>
                      ))}
                    </div>
                    <div className="space-y-2 border-t border-[#e2ded4] pt-3">
                      <p className="text-xs font-bold uppercase">{t("bill.materials")}</p>
                      <p className="text-[11px] text-[#6f746e]">{t("bill.materials_hint")}</p>
                      {composerMaterials.map((row) => (
                        <div key={row.key} className="border border-[#d7d3c8] bg-[#fbfaf6] p-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <p className="min-w-0 text-sm font-semibold">{row.name}</p>
                            <button
                              type="button"
                              onClick={() => setComposerMaterials((current) => current.filter((entry) => entry.key !== row.key))}
                              className="text-[#b84837]"
                              aria-label={t("picker.remove_name", { name: row.name })}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                          <div className="mt-2 grid grid-cols-[1fr_auto] items-end gap-2">
                            <label className="text-[10px] font-bold uppercase">
                              {t("common.ml")}
                              <input
                                type="number"
                                min="1"
                                step="1"
                                required
                                value={row.qty}
                                onChange={(event) => setComposerMaterials((current) => current.map((entry) => entry.key === row.key ? { ...entry, qty: event.target.value } : entry))}
                                className={`${inputClass} mt-1`}
                                placeholder={t("bill.ml_placeholder")}
                              />
                            </label>
                            <p className="pb-2 text-right text-sm font-semibold tabular-nums">
                              {row.shopUse ? money(Number(row.qty || 0) * row.cost) : money(Number(row.qty || 0) * row.unitPrice)}
                            </p>
                          </div>
                          <label className="mt-2 flex items-center gap-2 text-[10px] font-bold uppercase text-[#6f746e]">
                            <input
                              type="checkbox"
                              checked={row.shopUse}
                              onChange={(event) => setComposerMaterials((current) => current.map((entry) => entry.key === row.key ? { ...entry, shopUse: event.target.checked } : entry))}
                              className="size-3 accent-[#167c73]"
                            />
                            {row.shopUse ? t("bill.shop_use") : t("bill.charge_customer")}
                          </label>
                          <p className="mt-1 text-[10px] text-[#6f746e]">{t("bill.ml_in_stock", { qty: row.stock, price: money(row.unitPrice) })}</p>
                        </div>
                      ))}
                      <label className="block text-xs font-bold uppercase">
                        {t("bill.add_material")}
                        <input
                          value={mixQuery}
                          onChange={(event) => setMixQuery(event.target.value)}
                          className={`${inputClass} mt-2`}
                          placeholder={t("bill.search_materials")}
                          autoComplete="off"
                        />
                      </label>
                      {(mixQuery.trim() || composerMaterials.length === 0) && mixMatches.length > 0 && (
                        <div className="max-h-40 overflow-y-auto border border-[#d7d3c8] bg-white">
                          {mixMatches.map((part) => (
                            <button
                              type="button"
                              key={part.id}
                              onClick={() => addComposerMaterial(part)}
                              className="flex w-full items-center justify-between border-b border-[#eeeae1] px-3 py-2 text-left text-sm hover:bg-[#f7f5ef]"
                            >
                              <span className="font-semibold">{part.name}</span>
                              <span className="text-xs text-[#6f746e]">{part.stock_qty} {t("common.ml")} · {partPriceLabel(part)}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="border-t border-[#e2ded4] pt-2 text-sm">
                      <div className="flex justify-between text-[#6f746e]">
                        <span>{t("bill.labor")}</span>
                        <span className="tabular-nums">{money(composerLaborAmount)}</span>
                      </div>
                      <div className="flex justify-between text-[#6f746e]">
                        <span>{t("bill.materials")}</span>
                        <span className="tabular-nums">{money(composerMaterialAmount)}</span>
                      </div>
                      {composerShopCost > 0 && (
                        <div className="flex justify-between text-[#6f746e]">
                          <span>{t("bill.shop_material_cost")}</span>
                          <span className="tabular-nums">{money(composerShopCost)}</span>
                        </div>
                      )}
                      <div className="mt-1 flex justify-between font-semibold text-[#167c73]">
                        <span>{t("bill.customer_total")}</span>
                        <span className="tabular-nums">{money(panelTotal)}</span>
                      </div>
                    </div>
                  </>
                ) : isLaborType ? (
                  <>
                    <LaborCatalogPicker
                      categories={laborCategories}
                      selectedId={selectedLaborId}
                      placeholder={isPaint ? t("bill.search_labor_blend") : t("bill.search_labor")}
                      onSelect={(item) => {
                        setSelectedLaborId(item ? String(item.id) : "");
                        if (item) setLaborHours(String(Number(item.standard_hours)));
                      }}
                    />
                    {selectedLabor ? (
                      <>
                        <label className="block text-xs font-bold uppercase">
                          {t("common.hours")}
                          <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={laborHours}
                            onChange={(event) => setLaborHours(event.target.value)}
                            required
                            className={`${inputClass} mt-2`}
                          />
                        </label>
                        <p className="text-sm text-[#167c73]">
                          {t("bill.amount_label", { amount: money(laborAmount) })}
                          <span className="ml-2 text-xs text-[#6f746e]">
                            {t("common.per_hour", { amount: money(selectedLabor.hourly_rate) })}
                          </span>
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="text-[11px] text-[#6f746e]">
                          {t("bill.custom_labor")}
                        </p>
                        <label className="block text-xs font-bold uppercase">
                          {t("common.description")}
                          <input name="description" required className={`${inputClass} mt-2`} placeholder={isPaint ? t("bill.labor_placeholder_paint") : t("bill.labor_placeholder")} />
                        </label>
                        <div className="grid grid-cols-2 gap-3">
                          <label className="block text-xs font-bold uppercase">
                            {t("bill.hourly_rate")}
                            <input name="unit_price" type="number" min="0" step="0.01" required className={`${inputClass} mt-2`} />
                          </label>
                          <label className="block text-xs font-bold uppercase">
                            {t("common.hours")}
                            <input
                              type="number"
                              min="0.01"
                              step="0.01"
                              value={laborHours}
                              onChange={(event) => setLaborHours(event.target.value)}
                              required
                              className={`${inputClass} mt-2`}
                            />
                          </label>
                        </div>
                      </>
                    )}
                  </>
                ) : isDiscountType ? (
                  <>
                    {(isGarage || isPaint || isAc) && (
                      <label className="block text-xs font-bold uppercase">
                        {t("bill.discount_type")}
                        <select
                          value={selectedDiscountTypeId}
                          onChange={(event) => setSelectedDiscountTypeId(event.target.value)}
                          className={`${inputClass} mt-2`}
                        >
                          <option value="">{t("bill.custom_discount")}</option>
                          {discountTypes.map((row) => (
                            <option key={row.id} value={row.id}>
                              {row.name}
                              {row.mode === "percent"
                                ? ` · ${Number(row.value)}%`
                                : ` · ${money(row.value)}`}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {selectedDiscountType ? (
                      <p className="text-sm text-[#167c73]">
                        {selectedDiscountType.mode === "percent"
                          ? t("bill.discount_percent_preview", {
                              name: selectedDiscountType.name,
                              percent: Number(selectedDiscountType.value),
                            })
                          : t("bill.discount_amount_preview", {
                              name: selectedDiscountType.name,
                              amount: money(selectedDiscountType.value),
                            })}
                      </p>
                    ) : (
                      <>
                        <label className="block text-xs font-bold uppercase">
                          {t("common.description")}
                          <input name="description" required className={`${inputClass} mt-2`} placeholder={t("bill.discount_placeholder")} />
                        </label>
                        <label className="block text-xs font-bold uppercase">
                          {t("common.amount")}
                          <input name="unit_price" type="number" min="0" step="0.01" required className={`${inputClass} mt-2`} />
                        </label>
                      </>
                    )}
                  </>
                ) : (
                  <>
                    <label className="block text-xs font-bold uppercase">
                      {isStore && activeType === "labor"
                        ? t("bill.repair_work")
                        : isGarageInstant && activeType === "labor"
                          ? t("bill.custom_item")
                          : t("common.description")}
                      <input
                        name="description"
                        required
                        className={`${inputClass} mt-2`}
                        placeholder={
                          isStore && activeType === "labor"
                            ? t("bill.screen_placeholder")
                            : isGarageInstant && activeType === "labor"
                              ? t("bill.custom_item_placeholder")
                              : undefined
                        }
                      />
                    </label>
                    {showCost && (
                      <label className="block text-xs font-bold uppercase">
                        {(isStore && activeType === "labor") || (isGarageInstant && activeType === "labor")
                          ? t("common.amount")
                          : t("common.cost")}
                        <input name="unit_price" type="number" min="0" step="0.01" required className={`${inputClass} mt-2`} />
                      </label>
                    )}
                    {showQuantity && !(isStore && activeType === "labor") && (
                      <label className="block text-xs font-bold uppercase">
                        {t("common.quantity")}
                        <input
                          name="quantity"
                          type="number"
                          min="1"
                          step={selectedType?.allowQty && !isStockType ? "0.01" : "1"}
                          value={itemQty}
                          onChange={(event) => setItemQty(event.target.value)}
                          required
                          className={`${inputClass} mt-2`}
                        />
                      </label>
                    )}
                  </>
                )}

                {isStockType && showQuantity && (selectedPartId || outsidePart || customerPart) && !(canSerial && selectedPart?.serialized && !outsidePart && !customerPart) && (
                  <div key={`qty-${outsidePart ? "outside" : customerPart ? "customer" : "stock"}`} className={`grid gap-2 ${(selectedPartId || outsidePart) && !customerPart ? "grid-cols-[1fr_5.5rem]" : ""}`}>
                    <label className="block text-xs font-bold uppercase">
                      {selectedPart
                        ? `${t("common.quantity")} (${stockUnitLabel(selectedPart.stock_unit, isPaint)})`
                        : isPaint ? t("bill.qty_ml") : t("common.quantity")}
                      <input
                        name="quantity"
                        type="number"
                        min={(selectedPart ? stockAllowsDecimal(selectedPart.stock_unit, isPaint) : isPaint) ? "0.001" : "1"}
                        step={(selectedPart ? stockAllowsDecimal(selectedPart.stock_unit, isPaint) : isPaint) ? "0.001" : "1"}
                        value={itemQty}
                        onChange={(event) => setItemQty(event.target.value)}
                        required
                        className={`${inputClass} mt-1.5`}
                      />
                    </label>
                    {(selectedPartId || outsidePart) && !customerPart && (
                      <label className="block text-xs font-bold uppercase">
                        {t("bill.percent_off")}
                        <input
                          name="discount_percent"
                          type="number"
                          min="0"
                          max="100"
                          step="0.01"
                          value={lineDiscountPercent}
                          onChange={(event) => setLineDiscountPercent(event.target.value)}
                          className={`${inputClass} mt-1.5`}
                          placeholder="0"
                        />
                      </label>
                    )}
                  </div>
                )}
                {stockNetPreview != null && (
                  <p className="text-xs text-[#167c73]">
                    {t("bill.line_net", { amount: money(stockNetPreview), percent: linePctPreview })}
                  </p>
                )}
                {isStockType && canSerial && selectedPart?.serialized && !outsidePart && !customerPart && (
                  <>
                    <label className="block text-xs font-bold uppercase">
                      {t("serials.enter_imeis")}
                      <textarea
                        value={itemSerials}
                        onChange={(event) => setItemSerials(event.target.value)}
                        rows={3}
                        required
                        className={`${inputClass} mt-2`}
                        placeholder="356938035643809"
                      />
                    </label>
                    <label className="block text-xs font-bold uppercase">
                      {t("bill.percent_off")}
                      <input
                        name="discount_percent"
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        value={lineDiscountPercent}
                        onChange={(event) => setLineDiscountPercent(event.target.value)}
                        className={`${inputClass} mt-1.5`}
                        placeholder="0"
                      />
                    </label>
                  </>
                )}
                {canWarranty && !isGarageInstant && !isPanelComposer && activeType !== "discount" && (
                  <WarrantyFields
                    purchaseDate={bill?.admission_date}
                    hint={usesVehicleJobs(profile.type) || isSite
                      ? t("warranty.line_hint_job")
                      : t("warranty.line_hint_sale")}
                  />
                )}
                </div>

                <div className="shrink-0 border-t border-[#d7d3c8] bg-white p-4">
                  <button disabled={addingItem || addingPanel} className={`${buttonClass} w-full`}>
                    <Plus size={17} />{addingItem || addingPanel ? t("bill.adding") : isPanelComposer ? t("bill.add_panel") : t("bill.add_to_bill")}
                  </button>
                </div>
              </form>
              )
            ) : (
              <form onSubmit={addPayment} className="space-y-4 p-5">
                <label className="block text-xs font-bold uppercase">
                  {t("common.amount")}
                  <input name="amount" type="number" min="0.01" step="0.01" required className={`${inputClass} mt-2`} />
                </label>
                <label className="block text-xs font-bold uppercase">
                  {t("common.method")}
                  <select
                    name="method"
                    value={paymentMethod}
                    onChange={(event) => setPaymentMethod(event.target.value)}
                    className={`${inputClass} mt-2`}
                  >
                    <option value="cash">{t("method.cash")}</option>
                    <option value="card">{t("method.card")}</option>
                    <option value="bank_transfer">{t("method.bank_transfer")}</option>
                    <option value="cheque">{t("method.cheque")}</option>
                    <option value="other">{t("method.other")}</option>
                  </select>
                </label>
                {paymentMethod === "cheque" ? (
                  <>
                    <label className="block text-xs font-bold uppercase">
                      {t("bill.cheque_date")}
                      <input
                        name="cheque_date"
                        type="date"
                        required
                        defaultValue={new Date().toISOString().slice(0, 10)}
                        className={`${inputClass} mt-2`}
                      />
                    </label>
                    <label className="block text-xs font-bold uppercase">
                      {t("bill.cheque_number")}
                      <input name="cheque_number" required className={`${inputClass} mt-2`} placeholder={t("bill.cheque_no")} />
                    </label>
                    <label className="block text-xs font-bold uppercase">
                      {t("bill.details_bank")}
                      <input name="reference" className={`${inputClass} mt-2`} placeholder={t("bill.bank_note")} />
                    </label>
                    <p className="text-[11px] text-[#6f746e]">
                      {t("bill.cheque_hint")}
                    </p>
                  </>
                ) : (
                  <>
                    {isOweIn && (
                      <label className="block text-xs font-bold uppercase">
                        {t("bill.paid_on")}
                        <input
                          name="paid_at"
                          type="date"
                          required
                          max={new Date().toISOString().slice(0, 10)}
                          defaultValue={new Date().toISOString().slice(0, 10)}
                          className={`${inputClass} mt-2`}
                        />
                        <span className="mt-1 block text-[11px] font-medium normal-case text-[#6f746e]">{t("bill.paid_on_hint")}</span>
                      </label>
                    )}
                    <label className="block text-xs font-bold uppercase">
                      {t("bill.reference")}
                      <input name="reference" className={`${inputClass} mt-2`} />
                    </label>
                  </>
                )}
                <button disabled={recordingPayment} className={`${buttonClass} w-full bg-[#167c73]`}>
                  <CreditCard size={17} />{recordingPayment ? t("common.saving") : t("bill.record_pay")}
                </button>
              </form>
            )}
          </Panel>
          )}

          <Panel className="bill-summary p-3 sm:p-4">
            <p className="text-[10px] font-bold uppercase text-[#6f746e]">{t("bill.summary")}</p>
            {hidePrintMoney && (
              <p className="mt-3 hidden text-sm text-[#6f746e] print:block">{t("bill.work_list")}</p>
            )}
            <div className={`mt-5 space-y-3 text-sm ${hidePrintMoney ? "print:hidden" : ""}`}>
              <div className="flex justify-between gap-6"><span>{t("bill.charges")}</span><strong className="tabular-nums">{money(bill.subtotal)}</strong></div>
              {bill.is_free && (
                <div className="flex justify-between gap-6 text-[#167c73]">
                  <span>{t("bill.free_service")}</span>
                  <strong className="uppercase">{t("bill.free")}</strong>
                </div>
              )}
              {bill.is_comeback && (
                <div className="flex justify-between gap-6 text-[#b84837]">
                  <span>{t("bill.comeback_repair")}</span>
                  <strong className="uppercase">{t("bill.comeback_expense")}</strong>
                </div>
              )}
              <div className={`flex justify-between gap-6 ${Number(bill.total_deductions) > 0 ? "rounded-sm bg-[#e7f4f2] px-2 py-1.5 text-[#167c73]" : ""}`}>
                <span>{t("bill.deductions")}</span>
                <strong className="tabular-nums">- {money(bill.total_deductions)}</strong>
              </div>
              {Number(bill.vat_amount) > 0 && (
                <div className="flex justify-between gap-6"><span>{t("bill.vat")} {bill.vat_rate ? `(${bill.vat_rate}%)` : ""}</span><strong className="tabular-nums">{money(bill.vat_amount ?? 0)}</strong></div>
              )}
              {Number(bill.sscl_amount) > 0 && (
                <div className="flex justify-between gap-6"><span>{t("bill.sscl")} {bill.sscl_rate ? `(${bill.sscl_rate}%)` : ""}</span><strong className="tabular-nums">{money(bill.sscl_amount ?? 0)}</strong></div>
              )}
              <div className="flex justify-between gap-6 border-t border-[#e2ded4] pt-3 text-base font-semibold">
                <span>{t("common.total")}</span>
                <strong className="tabular-nums">{money(billNetTotal(bill))}</strong>
              </div>
              <div className="flex justify-between gap-6"><span>{t("common.paid")}</span><strong className="tabular-nums">- {money(bill.amount_paid)}</strong></div>
              <div className="flex justify-between gap-6 border-t border-[#e2ded4] pt-3">
                <span>{t("common.due")}</span>
                <strong className={`tabular-nums ${Number(bill.balance_due) > 0 ? "text-[#b84837]" : ""}`}>
                  {money(bill.balance_due)}
                </strong>
              </div>
              <div className="flex justify-between gap-6 border-t-2 border-[#20221f] pt-4 text-sm uppercase">
                <span>{t("common.balance")}</span>
                <strong className={`tabular-nums ${Number(bill.customer_balance ?? 0) > 0 ? "text-[#167c73]" : ""}`}>
                  {money(bill.customer_balance ?? 0)}
                </strong>
              </div>
            </div>
          </Panel>
          {isGarage && internalNotes.trim() && (
            <div className={`bill-additional-note px-5 py-4 text-sm ${noteColor === "red" ? "bg-[#7a1c2e]/20 text-[#7a1c2e]" : "bg-[#1b365d]/20 text-[#1b365d]"}`}>
              <p className="text-[10px] font-bold uppercase tracking-wide opacity-80">{t("bill.additional_note")}</p>
              <p className="mt-2 whitespace-pre-wrap">{internalNotes}</p>
            </div>
          )}
        </div>
      </div>
      {profile.type === "wholesale" && bill.job_kind === "parts_sale" && (
        <WholesaleDeliveryDate billId={bill.id} deliveryDate={bill.delivery_date} onDone={() => { load(); }} />
      )}
      <WholesaleOutstandingTable rows={bill.customer_outstanding} />
      <BillPrintClose
        tenant={tenant}
        showSignatures={features.includes("bill_signatures") && Boolean(tenant?.show_bill_signatures)}
        showAdvancePayment={features.includes("advance_payment") && Boolean(tenant?.show_advance_payment)}
        showBank={features.includes("bank_details") && Boolean(tenant?.show_bank_details)}
        total={billNetTotal(bill)}
      />
      </div>
      {bill.status === "quotation" && currentUser()?.role === "business_owner" && (
        <WholesaleApprovePanel billId={bill.id} onDone={() => { load(); }} />
      )}
      {isRejected && (
        <WholesaleRejectedPanel
          billId={bill.id}
          comment={bill.rejection_comment}
          canResubmit={currentUser()?.role === "sales_ref" && currentUser()?.id === bill.sales_ref?.id}
          onDone={() => { load(); }}
        />
      )}
      {profile.type === "wholesale" && !isQuotation && bill.job_kind === "parts_sale" && (
        <WholesaleReturnPanel
          billId={bill.id}
          items={bill.items}
          returned={bill.returned_quantities}
          invoices={bill.return_invoices}
          onDone={() => { load(); }}
        />
      )}
      {!isClosed && !isQuotation && Number(bill.balance_due) > 0 && (
        <div className="no-print sticky bottom-3 z-20 mt-2 xl:hidden">
          <button type="button" onClick={() => { setFloorPane("pay"); setMode("payment"); }} className={`${buttonClass} h-12 w-full text-sm`}>
            Pay {money(bill.balance_due)}
          </button>
        </div>
      )}
    </AppShell>
  );
}

function customerPrintRate(item: { quantity: string; unit_price: string; line_extra?: string | number | null; is_free?: boolean }) {
  const extra = Number(item.line_extra || 0);
  const quantity = Number(item.quantity) || 0;
  const unit = Number(item.unit_price);
  if (item.is_free || extra <= 0 || quantity <= 0) return unit;
  return (unit * quantity + extra) / quantity;
}

function ChargeItemRow({
  item,
  profile,
  isLocked,
  savingLaborHours,
  onSaveHours,
  onSavePrice,
  onRemove,
  technicians = [],
  onAssignTechnician,
  showTechnicianName = false,
  showLineVat = false,
  vatEditable = false,
  onSaveVat,
  showLineDiscount = false,
  onSaveDiscount,
  showLineExtra = false,
  onSaveExtra,
  showFree = false,
  savingFree = false,
  onToggleFree,
  showShopUse = false,
  savingShopUse = false,
  onToggleShopUse,
  laborAsQty = false,
  canWarranty = false,
  onEditWarranty,
  hideOnPrint = false,
  hideAmountsOnPrint = false,
  nested = false,
  visible = true,
}: {
  item: {
    id: number;
    type: string;
    description: string;
    included_services?: string[] | null;
    quantity: string;
    unit_price: string;
    line_total: string;
    line_discount?: string | number | null;
    line_extra?: string | number | null;
    line_vat?: string | number | null;
    is_free?: boolean;
    shop_use?: boolean;
    purchase_unit_cost?: string | number | null;
    below_cost?: boolean;
    employee_id?: number | null;
    technician_name?: string | null;
    commission_amount?: string | number | null;
    discount_percent?: string | number | null;
    part?: { stock_unit?: string | null } | null;
    warranty_months?: number | null;
    warranty_starts_on?: string | null;
    warranty_until?: string | null;
  };
  profile: ReturnType<typeof profileFor>;
  isLocked: boolean;
  savingLaborHours: number | null;
  onSaveHours: (itemId: number, hours: string) => void;
  onSavePrice?: (itemId: number, price: string) => void;
  onRemove: (itemId: number) => void;
  technicians?: Array<{ id: number; name: string; locked?: boolean }>;
  onAssignTechnician?: (itemId: number, employeeId: number | null) => void;
  showTechnicianName?: boolean;
  showLineVat?: boolean;
  vatEditable?: boolean;
  onSaveVat?: (itemId: number, percent: string) => void;
  showLineDiscount?: boolean;
  onSaveDiscount?: (itemId: number, discount: string) => void;
  showLineExtra?: boolean;
  onSaveExtra?: (itemId: number, extra: string) => void;
  showFree?: boolean;
  savingFree?: boolean;
  onToggleFree?: (itemId: number, free: boolean) => void;
  showShopUse?: boolean;
  savingShopUse?: boolean;
  onToggleShopUse?: (itemId: number, shopUse: boolean) => void;
  laborAsQty?: boolean;
  canWarranty?: boolean;
  onEditWarranty?: (item: {
    id: number;
    type: string;
    description: string;
    included_services?: string[] | null;
    quantity: string;
    unit_price: string;
    line_total: string;
    discount_percent?: string | number | null;
    warranty_months?: number | null;
    warranty_starts_on?: string | null;
    warranty_until?: string | null;
  }) => void;
  hideOnPrint?: boolean;
  hideAmountsOnPrint?: boolean;
  nested?: boolean;
  visible?: boolean;
}) {
  const t = useT();
  const fromCustomer = item.type === "customer_part";
  const isLaborLine = item.type === "labor" && !laborAsQty;
  const isPartLine = item.type === "part" || fromCustomer;
  const shopUse = Boolean(item.shop_use);
  const shopCost = Number(item.purchase_unit_cost || 0) * Number(item.quantity || 0);
  const showQty = isPartLine || item.type === "service_addon" || (item.type === "labor" && laborAsQty) || Number(item.quantity) > 1;
  const priceEditable = Boolean(onSavePrice) && !isLocked && !nested && item.type === "service_addon";
  const hidden = nested && !visible;
  const linePct = Number(item.discount_percent ?? 0);

  return (
    <tr className={`border-t border-[#e2ded4] align-top ${hideOnPrint || shopUse ? "no-print" : ""} ${hidden ? "hidden" : ""} ${item.below_cost ? "bg-[#b84837]/15 print:bg-transparent" : ""}`}>
      <td className={`bill-col-desc px-3 py-2 break-words ${nested ? "pl-7" : ""}`}>
        {showShopUse && item.type === "part" && (
          <label className={`no-print mb-1 flex items-center gap-1 text-[10px] font-bold uppercase ${shopUse ? "text-[#167c73]" : "text-[#6f746e]"} ${isLocked || savingShopUse ? "cursor-not-allowed opacity-70" : "cursor-pointer"}`} title={t("bill.shop_use_title")}>
            <input
              type="checkbox"
              checked={shopUse}
              disabled={isLocked || savingShopUse || !onToggleShopUse}
              onChange={(event) => onToggleShopUse?.(item.id, event.target.checked)}
              className="size-3 accent-[#167c73]"
              aria-label={t("bill.shop_use")}
            />
            {t("bill.shop_use")}
          </label>
        )}
        <BillItemDescription item={item} />
        {showTechnicianName && item.technician_name && ["labor", "service_addon", "service", "charge"].includes(item.type) && (
          <p className="mt-0.5 text-[10px] font-semibold uppercase text-[#20221f]">{item.technician_name}</p>
        )}
        {onAssignTechnician && ["labor", "service_addon", "service", "charge"].includes(item.type) && (
          <label className="no-print mt-1 block text-[10px] font-bold uppercase text-[#6f746e]">
            {t("bill.line_technician")}
            <select
              value={item.employee_id ?? ""}
              disabled={isLocked || technicians.some((person) => person.id === item.employee_id && person.locked)}
              onChange={(event) => onAssignTechnician(item.id, event.target.value ? Number(event.target.value) : null)}
              className="mt-1 block h-7 w-full max-w-48 border border-[#c9c5b9] bg-white px-1.5 text-[12px] font-semibold normal-case text-[#20221f]"
            >
              <option value="">—</option>
              {technicians.map((person) => (
                <option key={person.id} value={person.id} disabled={person.locked && person.id !== item.employee_id}>
                  {person.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {linePct > 0 && (
          <p className="mt-0.5 text-[10px] font-semibold text-[#167c73]">{t("bill.line_pct_off", { percent: linePct })}</p>
        )}
      </td>
      <td className="bill-col-type px-2 py-2 whitespace-nowrap text-[#6f746e]">
        {billItemLabel(item.type, profile, t)}
      </td>
      <td className="bill-col-qty px-2 py-2 whitespace-nowrap text-right tabular-nums">
        {isLaborLine ? (
          <>
            {!isLocked ? (
              <span className="no-print inline-flex items-center justify-end gap-1">
                <input
                  key={`${item.id}-${item.quantity}`}
                  type="number"
                  min="0.01"
                  step="0.01"
                  defaultValue={Number(item.quantity)}
                  disabled={savingLaborHours === item.id}
                  onBlur={(event) => {
                    if (event.target.value !== String(Number(item.quantity))) {
                      void onSaveHours(item.id, event.target.value);
                    }
                  }}
                  className="h-7 w-[4.25rem] border border-[#c9c5b9] bg-white px-1.5 text-right text-[12px] tabular-nums"
                  aria-label={t("bill.labor_hours")}
                />
                <span className="text-[10px] text-[#6f746e]">{t("common.h")}</span>
              </span>
            ) : (
              <span className="no-print">{Number(item.quantity)} {t("common.h")}</span>
            )}
            <span className="hidden print:inline">—</span>
          </>
        ) : showQty ? (
          <>
            {Number(item.quantity)}
            {item.part?.stock_unit && item.part.stock_unit !== "qty" ? ` ${stockUnitLabel(item.part.stock_unit, profile.type === "paint")}` : ""}
          </>
        ) : "—"}
      </td>
      <td className="bill-col-rate px-2 py-2 whitespace-nowrap text-right">
        {fromCustomer ? (
          <span className="font-semibold text-[#167c73]">—</span>
        ) : isLaborLine ? (
          <>
            <span className="no-print tabular-nums">{t("common.per_hour", { amount: money(item.unit_price) })}</span>
            <span className="hidden print:inline">—</span>
          </>
        ) : priceEditable ? (
          <>
            <input
              key={`${item.id}-${item.unit_price}`}
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              defaultValue={Number(item.unit_price)}
              disabled={savingLaborHours === item.id}
              onBlur={(event) => {
                if (event.target.value !== String(Number(item.unit_price))) {
                  onSavePrice?.(item.id, event.target.value);
                }
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") event.currentTarget.blur();
              }}
              className={`no-print h-7 w-24 border bg-white px-1.5 text-right text-[12px] tabular-nums ${
                Number(item.unit_price) === 0 ? "border-[#b84837]" : "border-[#c9c5b9]"
              }`}
              aria-label={t("common.amount")}
            />
            <span className={`hidden tabular-nums ${hideAmountsOnPrint ? "" : "print:inline"}`}>{money(customerPrintRate(item))}</span>
            {hideAmountsOnPrint && <span className="hidden print:inline">—</span>}
          </>
        ) : (
          <>
            <span className={`tabular-nums no-print ${hideAmountsOnPrint ? "print:hidden" : ""}`}>{money(item.unit_price)}</span>
            <span className={`hidden tabular-nums ${hideAmountsOnPrint ? "" : "print:inline"}`}>{money(customerPrintRate(item))}</span>
            {hideAmountsOnPrint && <span className="hidden print:inline">—</span>}
          </>
        )}
      </td>
      {showLineVat && (
        <td className="bill-col-vat px-2 py-2 whitespace-nowrap text-right">
          {fromCustomer || item.type === "discount" ? (
            <span>—</span>
          ) : vatEditable && onSaveVat ? (
            <>
              <input
                key={`${item.id}-vat-${item.line_vat ?? 0}`}
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                defaultValue={Number(item.line_vat || 0)}
                disabled={savingLaborHours === item.id}
                onBlur={(event) => {
                  if (event.target.value !== String(Number(item.line_vat || 0))) {
                    onSaveVat(item.id, event.target.value);
                  }
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.currentTarget.blur();
                }}
                className="no-print h-7 w-20 border border-[#c9c5b9] bg-white px-1.5 text-right text-[12px] tabular-nums"
                aria-label={t("bill.line_vat")}
              />
              <span className={`hidden tabular-nums ${hideAmountsOnPrint ? "" : "print:inline"}`}>{money(item.line_vat || 0)}</span>
              {hideAmountsOnPrint && <span className="hidden print:inline">—</span>}
            </>
          ) : (
            <>
              <span className={`tabular-nums ${hideAmountsOnPrint ? "print:hidden" : ""}`}>{money(item.line_vat || 0)}</span>
              {hideAmountsOnPrint && <span className="hidden print:inline">—</span>}
            </>
          )}
        </td>
      )}
      {showLineDiscount && (
        <td className="bill-col-discount px-2 py-2 whitespace-nowrap text-right">
          {fromCustomer || item.type === "discount" ? (
            <span>—</span>
          ) : !isLocked && onSaveDiscount ? (
            <>
              <input
                key={`${item.id}-${item.line_discount ?? 0}`}
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                defaultValue={Number(item.line_discount || 0)}
                disabled={savingLaborHours === item.id}
                onBlur={(event) => {
                  if (event.target.value !== String(Number(item.line_discount || 0))) {
                    onSaveDiscount(item.id, event.target.value);
                  }
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.currentTarget.blur();
                }}
                className="no-print h-7 w-20 border border-[#c9c5b9] bg-white px-1.5 text-right text-[12px] tabular-nums"
                aria-label={t("bill.line_discount")}
              />
              <span className={`hidden tabular-nums ${hideAmountsOnPrint ? "" : "print:inline"}`}>{money(item.line_discount || 0)}</span>
              {hideAmountsOnPrint && <span className="hidden print:inline">—</span>}
            </>
          ) : (
            <>
              <span className={`tabular-nums ${hideAmountsOnPrint ? "print:hidden" : ""}`}>{money(item.line_discount || 0)}</span>
              {hideAmountsOnPrint && <span className="hidden print:inline">—</span>}
            </>
          )}
        </td>
      )}
      {showLineExtra && (
        <td className="bill-col-extra no-print px-2 py-2 whitespace-nowrap text-right">
          {fromCustomer || item.type === "discount" ? (
            <span>—</span>
          ) : !isLocked && onSaveExtra ? (
            <input
              key={`${item.id}-extra-${item.line_extra ?? 0}`}
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              defaultValue={Number(item.line_extra || 0)}
              disabled={savingLaborHours === item.id}
              onBlur={(event) => {
                if (event.target.value !== String(Number(item.line_extra || 0))) {
                  onSaveExtra(item.id, event.target.value);
                }
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") event.currentTarget.blur();
              }}
              className="h-7 w-20 border border-[#c9c5b9] bg-white px-1.5 text-right text-[12px] tabular-nums"
              aria-label={t("bill.line_extra")}
            />
          ) : (
            <span className="tabular-nums">{money(item.line_extra || 0)}</span>
          )}
        </td>
      )}
      <td className="bill-col-total px-3 py-2 whitespace-nowrap text-right">
        {fromCustomer ? (
          <span className="inline-block max-w-full text-[11px] font-semibold leading-snug text-[#167c73]">
            {t("bill.received_customer")}
          </span>
        ) : (
          <>
            {showFree && !nested && item.type !== "discount" && (
              <label className={`no-print mb-1 flex items-center justify-end gap-1 text-[10px] font-bold uppercase ${item.is_free ? "text-[#167c73]" : "text-[#6f746e]"} ${isLocked || savingFree ? "cursor-not-allowed opacity-70" : "cursor-pointer"}`}>
                <input
                  type="checkbox"
                  checked={Boolean(item.is_free)}
                  disabled={isLocked || savingFree || !onToggleFree}
                  onChange={(event) => onToggleFree?.(item.id, event.target.checked)}
                  className="size-3 accent-[#167c73]"
                  aria-label={t("bill.line_free")}
                />
                {t("bill.line_free")}
              </label>
            )}
            {shopUse ? (
              <span className="text-[11px] font-bold uppercase text-[#167c73]">{t("bill.shop_use_cost", { amount: money(shopCost) })}</span>
            ) : item.is_free ? (
              <span className="text-[11px] font-bold uppercase text-[#167c73]">{t("bill.free")}</span>
            ) : (
              <>
                <span className={`tabular-nums ${hideAmountsOnPrint ? "print:hidden" : ""}`}>{money(item.line_total)}</span>
                {hideAmountsOnPrint && <span className="hidden print:inline">—</span>}
              </>
            )}
          </>
        )}
      </td>
      {!isLocked && (
        <td className="no-print px-2 py-2">
          {nested ? null : (
            <div className="flex items-center justify-end gap-1">
              {canWarranty && item.type !== "discount" && (
                <button type="button" onClick={() => onEditWarranty?.(item)} className="text-[#167c73]" title={item.warranty_until ? t("warranty.edit") : t("warranty.add")}>
                  <ShieldCheck size={14} />
                </button>
              )}
              <button type="button" onClick={() => onRemove(item.id)} className="text-[#b84837]" title={t("bill.remove_item")}>
                <Trash2 size={14} />
              </button>
            </div>
          )}
        </td>
      )}
    </tr>
  );
}

function BillItemDescription({ item }: { item: { description: string; included_services?: string[] | null; warranty_months?: number | null; warranty_starts_on?: string | null; warranty_until?: string | null } }) {
  const t = useT();
  const { title } = billLinePresentation(item);
  const warranty = warrantyLabel(item.warranty_months, item.warranty_until, item.warranty_starts_on, t);
  return (
    <>
      <p className="text-[13px] font-semibold leading-snug">{title}</p>
      {warranty && <p className="mt-0.5 text-[10px] font-semibold uppercase text-[#167c73] print:text-[#20221f]">{warranty}</p>}
    </>
  );
}

function CombinedSectionPicker({
  section,
  onChange,
}: {
  section: "service" | "repair" | "discount";
  onChange: (section: "service" | "repair" | "discount") => void;
}) {
  const t = useT();
  const options = [
    ["service", t("bills.service")],
    ["repair", t("bills.repair")],
    ["discount", t("common.discount")],
  ] as const;
  return (
    <div>
      <p className="mb-2 text-xs font-bold uppercase">{t("admit.both")}</p>
      <div className="flex gap-1">
        {options.map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => onChange(value)}
            className={`h-8 min-w-0 flex-1 border px-1 text-center text-[10px] font-bold uppercase ${
              section === value ? "border-[#20221f] bg-[#20221f] text-white" : "border-[#d7d3c8] bg-white"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

function ServiceAddModeToggle({
  mode,
  onChange,
  paint = false,
  hideDiscount = false,
}: {
  mode: "services" | "inventory" | "discount";
  onChange: (mode: "services" | "inventory" | "discount") => void;
  paint?: boolean;
  hideDiscount?: boolean;
}) {
  const t = useT();
  const options: Array<["services" | "inventory" | "discount", string]> = [
    ["services", paint ? t("bill.packages") : t("bill.services")],
    ...(paint ? [] : [["inventory", t("bill.inventory")] as ["inventory", string]]),
    ...(hideDiscount ? [] : [["discount", t("common.discount")] as ["discount", string]]),
  ];

  return (
    <div>
      <p className="mb-2 text-xs font-bold uppercase">{t("bill.add")}</p>
      <div className="flex gap-1">
        {options.map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => onChange(value)}
            className={`h-7 min-w-0 flex-1 border px-1 text-center text-[9px] font-bold uppercase leading-none ${
              mode === value
                ? "border-[#20221f] bg-[#20221f] text-white"
                : "border-[#d7d3c8] bg-[#fbfaf6] hover:border-[#20221f]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
