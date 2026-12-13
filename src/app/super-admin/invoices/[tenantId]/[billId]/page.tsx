"use client";

import Link from "next/link";
import { FormEvent, KeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Lock, RotateCcw, Trash2 } from "lucide-react";
import { PlatformShell } from "@/components/platform-shell";
import { ConfirmModal, ErrorMessage, PageState, Panel, SuccessMessage, buttonClass, inputClass } from "@/components/ui";
import { api, formatDate, money, Tenant } from "@/lib/api";
import { billItemLabel, profileFor, sortBillItems } from "@/lib/business-profiles";
import { billStatusClass } from "@/lib/bill-stamp";

type BillItem = {
  id: number;
  type: string;
  description: string;
  quantity: string;
  unit_price: string;
  line_total: string;
};
type Bill = {
  id: number;
  bill_number: string;
  status: string;
  notes?: string | null;
  internal_notes?: string | null;
  mileage?: number | string | null;
  next_service_mileage?: number | string | null;
  odometer?: number | null;
  subtotal: string;
  total_deductions: string;
  vat_rate?: string | number | null;
  sscl_rate?: string | number | null;
  vat_amount?: string | number | null;
  sscl_amount?: string | number | null;
  amount_paid: string;
  balance_due: string;
  customer_balance?: string;
  admission_date: string;
  customer: { id: number; name: string; phone: string | null; address?: string | null } | null;
  vehicle: { number_plate: string; make?: string; model?: string } | null;
  items: BillItem[];
  payments: Array<{ id: number; amount: string; method: string; paid_at: string; reference?: string | null }>;
};
type Part = { id: number; name: string; price: string; stock_qty: number; sku?: string | null; brand?: string };
type LineDraft = { description: string; quantity: string; unit_price: string };

function lineDraft(item: { description: string; quantity: string; unit_price: string }): LineDraft {
  return {
    description: item.description ?? "",
    quantity: String(Number(item.quantity)),
    unit_price: item.unit_price ?? "",
  };
}

function lineDirty(item: { description: string; quantity: string; unit_price: string }, draft: LineDraft) {
  return draft.description !== (item.description ?? "")
    || Number(draft.quantity) !== Number(item.quantity)
    || Number(draft.unit_price) !== Number(item.unit_price);
}

function linePayload(draft: LineDraft): { description: string; quantity: number; unit_price: number } | string {
  const quantity = Number(draft.quantity);
  const unitPrice = Number(draft.unit_price);
  if (draft.quantity.trim() === "" || !Number.isFinite(quantity) || quantity <= 0) return "Enter a quantity greater than 0.";
  if (draft.unit_price.trim() === "" || !Number.isFinite(unitPrice) || unitPrice < 0) return "Enter a valid rate.";
  return { description: draft.description, quantity, unit_price: unitPrice };
}

function statusClass(status: string) {
  return billStatusClass(status);
}

type PanelDraft = {
  name: string;
  phone: string;
  address: string;
  plate: string;
  make: string;
  model: string;
  mileage: string;
  nextService: string;
  date: string;
};

function panelFields(bill: Bill): PanelDraft {
  return {
    name: bill.customer?.name ?? "",
    phone: bill.customer?.phone ?? "",
    address: bill.customer?.address ?? "",
    plate: bill.vehicle?.number_plate ?? "",
    make: bill.vehicle?.make ?? "",
    model: bill.vehicle?.model ?? "",
    mileage: bill.mileage != null && bill.mileage !== "" ? String(bill.mileage) : "",
    nextService: bill.next_service_mileage != null && bill.next_service_mileage !== "" ? String(bill.next_service_mileage) : "",
    date: bill.admission_date?.slice(0, 10) ?? "",
  };
}

export default function SuperAdminInvoiceDetailPage() {
  const { tenantId, billId } = useParams<{ tenantId: string; billId: string }>();
  const router = useRouter();
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [bill, setBill] = useState<Bill | null>(null);
  const [parts, setParts] = useState<Part[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState("");
  const [internalNotes, setInternalNotes] = useState("");
  const [mileage, setMileage] = useState("");
  const [nextServiceMileage, setNextServiceMileage] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [plate, setPlate] = useState("");
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [admissionDate, setAdmissionDate] = useState("");
  const panelBaseline = useRef<PanelDraft>(panelFields({
    customer: null,
    vehicle: null,
    mileage: "",
    next_service_mileage: "",
    admission_date: "",
  } as Bill));
  const [itemType, setItemType] = useState("labor");
  const [itemDescription, setItemDescription] = useState("");
  const [itemQty, setItemQty] = useState("1");
  const [itemPrice, setItemPrice] = useState("");
  const [selectedPartId, setSelectedPartId] = useState("");
  const [partQuery, setPartQuery] = useState("");
  const [confirm, setConfirm] = useState<"reopen" | "close" | "delete" | null>(null);
  const [drafts, setDrafts] = useState<Record<number, LineDraft>>({});
  const draftsRef = useRef(drafts);
  const billRef = useRef(bill);
  const saveQueue = useRef(Promise.resolve());
  billRef.current = bill;

  const profile = profileFor(tenant?.business_type);
  const itemTypes = profile.billItemTypes;
  const selectedType = itemTypes.find((option) => option.value === itemType) ?? itemTypes[0];
  const isStockType = selectedType?.kind === "stock";
  const billItems = useMemo(() => sortBillItems(bill?.items ?? []), [bill?.items]);

  const load = useCallback(() => {
    api<Bill>(`/super-admin/tenants/${tenantId}/bills/${billId}`)
      .then((result) => {
        setBill(result);
        setNotes(result.notes ?? "");
        setInternalNotes(result.internal_notes ?? "");
        fillPanel(result, true);
        const nextDrafts = Object.fromEntries(result.items.map((item) => [item.id, lineDraft(item)]));
        draftsRef.current = nextDrafts;
        setDrafts(nextDrafts);
      })
      .catch((caught) => setError(caught.message));
  }, [tenantId, billId]);

  useEffect(() => {
    api<Tenant>(`/super-admin/tenants/${tenantId}`)
      .then(setTenant)
      .catch(() => undefined);
    load();
  }, [load, tenantId]);

  useEffect(() => {
    if (!itemTypes.length) return;
    if (!itemTypes.some((option) => option.value === itemType)) {
      setItemType(itemTypes[0].value);
    }
  }, [itemTypes, itemType]);

  useEffect(() => {
    if (!isStockType) return;
    const timer = setTimeout(() => {
      const params = partQuery ? `?search=${encodeURIComponent(partQuery)}` : "";
      api<Part[]>(`/super-admin/tenants/${tenantId}/parts${params}`)
        .then(setParts)
        .catch(() => undefined);
    }, 200);
    return () => clearTimeout(timer);
  }, [isStockType, partQuery, tenantId]);

  function fillPanel(result: Bill, force: boolean) {
    const next = panelFields(result);
    const baseline = panelBaseline.current;
    const keep = (current: string, key: keyof PanelDraft) => (force || current === baseline[key] ? next[key] : current);
    setCustomerName((current) => keep(current, "name"));
    setCustomerPhone((current) => keep(current, "phone"));
    setCustomerAddress((current) => keep(current, "address"));
    setPlate((current) => keep(current, "plate"));
    setMake((current) => keep(current, "make"));
    setModel((current) => keep(current, "model"));
    setMileage((current) => keep(current, "mileage"));
    setNextServiceMileage((current) => keep(current, "nextService"));
    setAdmissionDate((current) => keep(current, "date"));
    panelBaseline.current = next;
  }

  function rememberBill(result: Bill) {
    setBill(result);
    billRef.current = result;
    setNotes(result.notes ?? "");
    setInternalNotes(result.internal_notes ?? "");
    fillPanel(result, false);
    const nextDrafts: Record<number, LineDraft> = {};
    for (const item of result.items) {
      const local = draftsRef.current[item.id];
      nextDrafts[item.id] = local && lineDirty(item, local) ? local : lineDraft(item);
    }
    draftsRef.current = nextDrafts;
    setDrafts(nextDrafts);
  }

  function updateDraft(itemId: number, patch: Partial<LineDraft>, base: LineDraft) {
    const next = { ...draftsRef.current, [itemId]: { ...(draftsRef.current[itemId] ?? base), ...patch } };
    draftsRef.current = next;
    setDrafts(next);
  }

  async function run(path: string, options: RequestInit, success: string, skipFlush = false): Promise<boolean> {
    if (!skipFlush) {
      const flushed = await flushDirtyLines();
      if (!flushed) return false;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await api<Bill | { message: string }>(path, options);
      if ("bill_number" in result) rememberBill(result);
      setNotice(success);
      setConfirm(null);
      if (!("bill_number" in result)) {
        router.replace(`/super-admin/invoices?tenant=${tenantId}`);
      }
      return true;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Request failed.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  function enqueue(task: () => Promise<boolean>) {
    const result = saveQueue.current.then(task, task);
    saveQueue.current = result.then(() => undefined, () => undefined);
    return result;
  }

  async function persistLine(itemId: number) {
    const draft = draftsRef.current[itemId];
    if (!draft) return true;
    const item = billRef.current?.items.find((row) => row.id === itemId);
    if (item && !lineDirty(item, draft)) return true;
    const payload = linePayload(draft);
    if (typeof payload === "string") {
      setError(payload);
      return false;
    }
    return run(
      `/super-admin/tenants/${tenantId}/bills/${billId}/items/${itemId}`,
      { method: "PUT", body: JSON.stringify(payload) },
      "Line updated.",
      true,
    );
  }

  async function flushDirtyLines() {
    const current = billRef.current;
    if (!current) return true;
    for (const item of current.items) {
      const draft = draftsRef.current[item.id];
      if (!draft || !lineDirty(item, draft)) continue;
      const saved = await enqueue(() => persistLine(item.id));
      if (!saved) return false;
    }
    return true;
  }

  async function savePanel(event: FormEvent) {
    event.preventDefault();
    const current = billRef.current;
    if (current?.vehicle && !plate.trim()) {
      setError("Enter the vehicle number.");
      return;
    }
    if (!admissionDate) {
      setError("Enter the date.");
      return;
    }
    const saved = await run(
      `/super-admin/tenants/${tenantId}/bills/${billId}`,
      { method: "PUT", body: JSON.stringify({
        customer_name: customerName.trim() || null,
        customer_phone: customerPhone.trim() || null,
        customer_address: customerAddress.trim() || null,
        ...(current?.vehicle ? {
          number_plate: plate.trim(),
          make: make.trim() || null,
          model: model.trim() || null,
        } : {}),
        mileage: mileage === "" ? null : Number(mileage),
        next_service_mileage: nextServiceMileage === "" ? null : Number(nextServiceMileage),
        admission_date: admissionDate,
      }) },
      "Invoice details saved.",
    );
    if (saved && billRef.current) fillPanel(billRef.current, true);
  }

  async function saveNotes(event: FormEvent) {
    event.preventDefault();
    await run(
      `/super-admin/tenants/${tenantId}/bills/${billId}`,
      { method: "PUT", body: JSON.stringify({
        notes,
        internal_notes: internalNotes,
      }) },
      "Bill details saved.",
    );
  }

  function saveItem(itemId: number) {
    return enqueue(() => persistLine(itemId));
  }

  async function addItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload: Record<string, string> = { type: itemType };
    if (isStockType && selectedPartId) {
      payload.part_id = selectedPartId;
      payload.quantity = itemQty || "1";
    } else {
      payload.description = itemDescription;
      payload.unit_price = itemPrice;
      payload.quantity = itemQty || "1";
    }
    await run(
      `/super-admin/tenants/${tenantId}/bills/${billId}/items`,
      { method: "POST", body: JSON.stringify(payload) },
      "Line added.",
    );
    setItemDescription("");
    setItemPrice("");
    setItemQty("1");
    setSelectedPartId("");
    setPartQuery("");
  }

  async function addPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    await run(
      `/super-admin/tenants/${tenantId}/bills/${billId}/payments`,
      { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(form))) },
      "Payment recorded.",
    );
    form.reset();
  }

  if (!bill) {
    return (
      <PlatformShell title="Invoice" eyebrow="Tenants invoices">
        {error ? <ErrorMessage message={error} /> : <PageState message="Opening invoice..." />}
      </PlatformShell>
    );
  }

  return (
    <PlatformShell
      title={bill.bill_number}
      eyebrow={`${tenant?.business_name ?? "Tenant"} · ${bill.status.replace("_", " ")}`}
      action={
        <div className="flex flex-wrap items-center gap-2">
          {bill.status === "closed" ? (
            <button
              type="button"
              onClick={() => setConfirm("reopen")}
              className="inline-flex h-8 items-center gap-2 border border-[#167c73] bg-white px-2.5 text-[11px] font-semibold text-[#167c73]"
            >
              <RotateCcw size={16} /> Reopen
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setConfirm("close")}
              className="inline-flex h-8 items-center gap-2 border border-[#20221f] bg-white px-2.5 text-[11px] font-semibold"
            >
              <Lock size={16} /> Close
            </button>
          )}
          <button
            type="button"
            onClick={() => setConfirm("delete")}
            className="inline-flex h-8 items-center gap-2 border border-[#b84837] bg-white px-2.5 text-[11px] font-semibold text-[#b84837]"
          >
            <Trash2 size={16} /> Delete
          </button>
        </div>
      }
    >
      <ConfirmModal
        open={confirm === "reopen"}
        title="Reopen bill"
        message="This bill will be reopened so the tenant can edit it again. Status will follow the current balance (open, partially paid, or paid)."
        confirmLabel="Reopen"
        tone="teal"
        busy={busy}
        onCancel={() => !busy && setConfirm(null)}
        onConfirm={() => run(`/super-admin/tenants/${tenantId}/bills/${billId}/reopen`, { method: "POST" }, "Bill reopened.")}
      />
      <ConfirmModal
        open={confirm === "close"}
        title="Close bill"
        message="Close this bill now? The tenant will not be able to edit it until you reopen it."
        confirmLabel="Close bill"
        busy={busy}
        onCancel={() => !busy && setConfirm(null)}
        onConfirm={() => run(`/super-admin/tenants/${tenantId}/bills/${billId}/close`, { method: "POST" }, "Bill closed.")}
      />
      <ConfirmModal
        open={confirm === "delete"}
        title="Delete bill"
        message={`Permanently delete ${bill.bill_number}? Stock used on this bill will be restored. This cannot be undone.`}
        confirmLabel="Delete bill"
        tone="danger"
        busy={busy}
        onCancel={() => !busy && setConfirm(null)}
        onConfirm={() => run(`/super-admin/tenants/${tenantId}/bills/${billId}`, { method: "DELETE" }, "Bill deleted.")}
      />

      <Link href={`/super-admin/invoices?tenant=${tenantId}`} className="mb-4 inline-flex items-center gap-2 text-sm text-[#6f746e] hover:text-[#167c73]">
        <ArrowLeft size={16} /> Back to invoices
      </Link>

      {error && <div className="mb-4"><ErrorMessage message={error} /></div>}
      {notice && <div className="mb-4"><SuccessMessage message={notice} /></div>}

      <div className="grid items-start gap-5 xl:grid-cols-[1.55fr_0.75fr]">
        <div className="space-y-5">
          <Panel className="p-5">
            <form onSubmit={savePanel} className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_180px]">
              <div className="space-y-2">
                <p className="text-[10px] font-bold uppercase text-[#6f746e]">Customer</p>
                <input value={customerName} onChange={(event) => setCustomerName(event.target.value)} placeholder="Customer name" aria-label="Customer name" className={inputClass} />
                <input value={customerPhone} onChange={(event) => setCustomerPhone(event.target.value)} placeholder="Phone" aria-label="Phone" className={inputClass} />
                <input value={customerAddress} onChange={(event) => setCustomerAddress(event.target.value)} placeholder="Address" aria-label="Address" className={inputClass} />
              </div>
              <div className="space-y-2">
                <p className="text-[10px] font-bold uppercase text-[#6f746e]">Vehicle</p>
                {bill.vehicle ? (
                  <>
                    <input value={plate} onChange={(event) => setPlate(event.target.value)} placeholder="Number" aria-label="Vehicle number" className={inputClass} />
                    <input value={make} onChange={(event) => setMake(event.target.value)} placeholder="Make" aria-label="Make" className={inputClass} />
                    <input value={model} onChange={(event) => setModel(event.target.value)} placeholder="Model" aria-label="Model" className={inputClass} />
                  </>
                ) : (
                  <p className="text-sm text-[#6f746e]">No vehicle on this invoice.</p>
                )}
                <input type="number" min="0" step="1" value={mileage} onChange={(event) => setMileage(event.target.value)} placeholder="Mileage (km)" aria-label="Mileage (km)" className={inputClass} />
                <input type="number" min="0" step="1" value={nextServiceMileage} onChange={(event) => setNextServiceMileage(event.target.value)} placeholder="Next service (km)" aria-label="Next service (km)" className={inputClass} />
              </div>
              <div className="space-y-2 lg:text-right">
                <span className={`inline-block px-2 py-1 text-[10px] font-bold uppercase ${statusClass(bill.status)}`}>
                  {bill.status.replace("_", " ")}
                </span>
                <input type="date" value={admissionDate} onChange={(event) => setAdmissionDate(event.target.value)} aria-label="Date" className={inputClass} />
              </div>
              <button className={`${buttonClass} lg:col-span-3`} disabled={busy}>Save details</button>
            </form>
          </Panel>

          <Panel>
            <div className="border-b border-[#d7d3c8] px-5 py-4">
              <h2 className="font-display text-2xl font-semibold uppercase">Bill items</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="bg-[#eeece5] text-[10px] uppercase text-[#6f746e]">
                  <tr>
                    <th className="px-4 py-3">Description</th>
                    <th>Type</th>
                    <th className="text-right">Qty</th>
                    <th className="text-right">Rate</th>
                    <th className="text-right">Total</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {billItems.map((item) => {
                    const draft = drafts[item.id] ?? lineDraft(item);
                    const saveOnEnter = (event: KeyboardEvent<HTMLInputElement>) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        void saveItem(item.id);
                      }
                    };
                    return (
                      <tr key={item.id} className="border-t border-[#e2ded4] align-top">
                        <td className="px-4 py-2">
                          <input
                            value={draft.description}
                            onChange={(event) => updateDraft(item.id, { description: event.target.value }, draft)}
                            onBlur={() => void saveItem(item.id)}
                            onKeyDown={saveOnEnter}
                            className={inputClass}
                          />
                        </td>
                        <td className="py-2 text-[#6f746e]">{billItemLabel(item.type, profile)}</td>
                        <td className="py-2">
                          <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={draft.quantity}
                            onChange={(event) => updateDraft(item.id, { quantity: event.target.value }, draft)}
                            onBlur={() => void saveItem(item.id)}
                            onKeyDown={saveOnEnter}
                            className={`${inputClass} w-20 text-right`}
                          />
                        </td>
                        <td className="py-2">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={draft.unit_price}
                            onChange={(event) => updateDraft(item.id, { unit_price: event.target.value }, draft)}
                            onBlur={() => void saveItem(item.id)}
                            onKeyDown={saveOnEnter}
                            className={`${inputClass} w-28 text-right`}
                            disabled={item.type === "customer_part"}
                          />
                        </td>
                        <td className="py-2 pr-2 text-right tabular-nums">{money(item.line_total)}</td>
                        <td className="py-2 pr-3">
                          <div className="flex justify-end gap-2">
                            <button type="button" onClick={() => saveItem(item.id)} className="text-xs font-bold uppercase text-[#167c73]">
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => run(`/super-admin/tenants/${tenantId}/bills/${billId}/items/${item.id}`, { method: "DELETE" }, "Line removed.")}
                              className="text-[#b84837]"
                              title="Remove line"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {billItems.length === 0 && <p className="p-8 text-center text-sm text-[#6f746e]">No line items.</p>}
            </div>
          </Panel>

          {bill.payments.length > 0 && (
            <Panel>
              <div className="border-b border-[#d7d3c8] px-5 py-4">
                <h2 className="font-display text-2xl font-semibold uppercase">Payments</h2>
              </div>
              <div className="divide-y divide-[#e2ded4]">
                {bill.payments.map((payment) => (
                  <div key={payment.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                    <span className="uppercase text-[#6f746e]">{payment.method.replace("_", " ")}</span>
                    <span className="text-xs text-[#6f746e]">{formatDate(payment.paid_at)}</span>
                    <strong className="ml-auto tabular-nums">{money(payment.amount)}</strong>
                    <button
                      type="button"
                      onClick={() => run(`/super-admin/tenants/${tenantId}/bills/${billId}/payments/${payment.id}`, { method: "DELETE" }, "Payment removed.")}
                      className="text-[#b84837]"
                      title="Remove payment"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            </Panel>
          )}
        </div>

        <div className="space-y-5">
          <Panel className="p-5">
            <p className="text-xs font-bold uppercase text-[#6f746e]">Add item</p>
            <form onSubmit={addItem} className="mt-4 space-y-3">
              <select value={itemType} onChange={(event) => { setItemType(event.target.value); setSelectedPartId(""); }} className={inputClass}>
                {itemTypes.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
              {isStockType ? (
                <>
                  <input value={partQuery} onChange={(event) => setPartQuery(event.target.value)} placeholder="Search stock" className={inputClass} />
                  <div className="max-h-40 overflow-y-auto border border-[#d7d3c8] bg-white">
                    {parts.map((part) => (
                      <button
                        key={part.id}
                        type="button"
                        onClick={() => { setSelectedPartId(String(part.id)); setPartQuery(part.name); }}
                        className={`flex w-full items-center justify-between px-3 py-2 text-left text-sm ${selectedPartId === String(part.id) ? "bg-[#167c73]/10" : "hover:bg-[#f7f5ef]"}`}
                      >
                        <span>{part.name}</span>
                        <span className="text-xs text-[#6f746e]">{part.stock_qty} in stock</span>
                      </button>
                    ))}
                  </div>
                  <input name="quantity" type="number" min="1" step="1" value={itemQty} onChange={(event) => setItemQty(event.target.value)} className={inputClass} />
                </>
              ) : (
                <>
                  <input value={itemDescription} onChange={(event) => setItemDescription(event.target.value)} placeholder="Description" required className={inputClass} />
                  <input type="number" min="0" step="0.01" value={itemPrice} onChange={(event) => setItemPrice(event.target.value)} placeholder="Amount" required className={inputClass} />
                </>
              )}
              <button className={`${buttonClass} w-full`} disabled={busy}>Add line</button>
            </form>
          </Panel>

          <Panel className="p-5">
            <p className="text-xs font-bold uppercase text-[#6f746e]">Add payment</p>
            <form onSubmit={addPayment} className="mt-4 space-y-3">
              <input name="amount" type="number" min="0.01" step="0.01" required placeholder="Amount" className={inputClass} />
              <select name="method" className={inputClass}>
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="bank_transfer">Bank transfer</option>
                <option value="other">Other</option>
              </select>
              <input name="reference" placeholder="Reference" className={inputClass} />
              <button className={`${buttonClass} w-full bg-[#167c73]`} disabled={busy}>Record payment</button>
            </form>
          </Panel>

          <Panel className="p-5">
            <form onSubmit={saveNotes} className="space-y-3">
              <label className="block text-xs font-bold uppercase text-[#6f746e]">
                Notes
                <textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={3} className={`${inputClass} mt-2`} />
              </label>
              <label className="block text-xs font-bold uppercase text-[#6f746e]">
                Internal note (staff only)
                <textarea value={internalNotes} onChange={(event) => setInternalNotes(event.target.value)} rows={3} className={`${inputClass} mt-2`} />
              </label>
              <button className={`${buttonClass} w-full`} disabled={busy}>Save notes</button>
            </form>
          </Panel>

          <Panel className="p-5">
            <p className="text-xs font-bold uppercase text-[#6f746e]">Summary</p>
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between"><span>Charges</span><strong className="tabular-nums">{money(bill.subtotal)}</strong></div>
              <div className="flex justify-between"><span>Deductions</span><strong className="tabular-nums">- {money(bill.total_deductions)}</strong></div>
              {Number(bill.vat_amount) > 0 && (
                <div className="flex justify-between"><span>VAT {bill.vat_rate ? `(${bill.vat_rate}%)` : ""}</span><strong className="tabular-nums">{money(bill.vat_amount ?? 0)}</strong></div>
              )}
              {Number(bill.sscl_amount) > 0 && (
                <div className="flex justify-between"><span>SSCL {bill.sscl_rate ? `(${bill.sscl_rate}%)` : ""}</span><strong className="tabular-nums">{money(bill.sscl_amount ?? 0)}</strong></div>
              )}
              <div className="flex justify-between"><span>Paid</span><strong className="tabular-nums">- {money(bill.amount_paid)}</strong></div>
              <div className="flex justify-between border-t border-[#e2ded4] pt-3">
                <span>Due</span>
                <strong className={`tabular-nums ${Number(bill.balance_due) > 0 ? "text-[#b84837]" : ""}`}>{money(bill.balance_due)}</strong>
              </div>
            </div>
          </Panel>
        </div>
      </div>
    </PlatformShell>
  );
}
