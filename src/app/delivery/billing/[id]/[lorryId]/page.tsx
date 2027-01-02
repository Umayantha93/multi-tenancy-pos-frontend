"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { CreditCard, MessageCircle, MessageSquare, Percent, Printer, Trash2 } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { BillWatermark } from "@/components/bill-watermark";
import { DELIVERY_MONTHS, DeliveryBillLetterhead, DeliveryMonthSheetView, type DeliveryBillHeader, type DeliveryMonthSheetData } from "@/components/delivery-month-sheet";
import { ErrorMessage, PageState, Panel, SuccessMessage, buttonClass, inputClass } from "@/components/ui";
import { api, currentFeatures, currentUser, mediaUrl, money, type Tenant } from "@/lib/api";
import { billShareUrl, whatsappHref } from "@/lib/whatsapp";

type BillItem = {
  id: number;
  type: string;
  description: string;
  line_total: string | number;
};

type BillPayment = {
  id: number;
  amount: string | number;
  method: string;
  paid_at?: string | null;
  reference?: string | null;
};

type MonthBill = {
  id: number;
  bill_number: string;
  status: string;
  subtotal: string | number;
  total_deductions?: string | number;
  amount_paid: string | number;
  balance_due: string | number;
  share_token?: string | null;
  items?: BillItem[];
  payments?: BillPayment[];
};

type Sheet = DeliveryMonthSheetData & {
  lorry?: { id: number; plate: string; body?: string | null };
  header?: DeliveryBillHeader;
  bill?: MonthBill | null;
};

export default function DeliveryLorryBillPage() {
  const params = useParams<{ id: string; lorryId: string }>();
  const search = useSearchParams();
  const now = new Date();
  const [year, setYear] = useState(Number(search.get("year")) || now.getFullYear());
  const [month, setMonth] = useState(Number(search.get("month")) || now.getMonth() + 1);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [panel, setPanel] = useState<"discount" | "payment">("payment");
  const [printWithLogo, setPrintWithLogo] = useState(true);
  const [printThermal, setPrintThermal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [features, setFeatures] = useState<string[]>([]);
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const logoUrl = mediaUrl(sheet?.header?.logo_url || tenant?.logo_url || tenant?.logo);
  const canSendSms = features.includes("bill_sms");
  const canWhatsapp = features.includes("bill_whatsapp");
  const bill = sheet?.bill ?? null;
  const discounts = (bill?.items ?? []).filter((item) => item.type === "discount");
  const plate = sheet?.lorry?.plate ?? sheet?.vehicles[0]?.plate ?? "Lorry";

  async function load() {
    const next = await api<Sheet>(`/delivery/billing/${params.id}/lorries/${params.lorryId}?year=${year}&month=${month}`);
    if (!next.bill && next.totals.trips > 0) {
      await api(`/delivery/billing/${params.id}/lorries/${params.lorryId}`, {
        method: "POST",
        body: JSON.stringify({ year, month }),
      });
      setSheet(await api<Sheet>(`/delivery/billing/${params.id}/lorries/${params.lorryId}?year=${year}&month=${month}`));
      return;
    }
    setSheet(next);
  }

  useEffect(() => {
    setFeatures(currentFeatures());
    setTenant(currentUser()?.tenant ?? null);
    document.documentElement.classList.add("delivery-print");
    try {
      const stored = window.localStorage.getItem("bill-print-with-logo");
      if (stored === "0") setPrintWithLogo(false);
      if (stored === "1") setPrintWithLogo(true);
    } catch {
      /* ignore */
    }
    return () => document.documentElement.classList.remove("delivery-print");
  }, []);

  useEffect(() => {
    setSheet(null);
    setError("");
    setNotice("");
    load().catch((caught) => setError(caught instanceof Error ? caught.message : "Unable to open this lorry bill."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id, params.lorryId, year, month]);

  async function refreshBill() {
    setBusy(true);
    setError("");
    try {
      await api(`/delivery/billing/${params.id}/lorries/${params.lorryId}`, {
        method: "POST",
        body: JSON.stringify({ year, month }),
      });
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to refresh the lorry bill.");
    } finally {
      setBusy(false);
    }
  }

  async function addDiscount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!bill) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setError("");
    try {
      await api(`/bills/${bill.id}/items`, {
        method: "POST",
        body: JSON.stringify({
          type: "discount",
          quantity: 1,
          description: String(data.get("description") || "Discount"),
          unit_price: String(data.get("unit_price") || ""),
        }),
      });
      form.reset();
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to add the discount.");
    } finally {
      setBusy(false);
    }
  }

  async function removeDiscount(itemId: number) {
    if (!bill) return;
    setBusy(true);
    setError("");
    try {
      await api(`/bills/${bill.id}/items/${itemId}`, { method: "DELETE" });
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to remove the discount.");
    } finally {
      setBusy(false);
    }
  }

  async function addPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!bill) return;
    const form = event.currentTarget;
    setBusy(true);
    setError("");
    try {
      await api(`/bills/${bill.id}/payments`, {
        method: "POST",
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      form.reset();
      setPaymentMethod("cash");
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to record the payment.");
    } finally {
      setBusy(false);
    }
  }

  async function sendSms() {
    if (!bill) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await api<{ message: string }>(`/bills/${bill.id}/send-sms`, { method: "POST" });
      setNotice(result.message || "Bill link sent by SMS.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to send the SMS.");
    } finally {
      setBusy(false);
    }
  }

  function openWhatsApp() {
    if (!bill?.share_token || !sheet?.customer.phone) {
      setError("Add a company phone number before sharing on WhatsApp.");
      return;
    }
    const link = billShareUrl(bill.share_token);
    if (!link) return;
    const href = whatsappHref(sheet.customer.phone, `Bill ${bill.bill_number} from ${tenant?.business_name || "us"}: ${link}`);
    if (!href) {
      setError("Add a company phone number before sharing on WhatsApp.");
      return;
    }
    window.open(href, "_blank", "noopener,noreferrer");
  }

  function printBill() {
    document.documentElement.classList.add("delivery-print");
    document.documentElement.classList.toggle("thermal-print", printThermal);
    const cleanup = () => document.documentElement.classList.remove("thermal-print");
    window.addEventListener("afterprint", cleanup, { once: true });
    window.print();
  }

  return (
    <AppShell
      title={plate}
      eyebrow={sheet?.customer.name ?? DELIVERY_MONTHS[month - 1]}
      action={
        <div className="no-print flex flex-wrap items-center gap-2">
          {canSendSms && (
            <button type="button" onClick={() => sendSms()} disabled={!bill || busy} className="grid size-8 place-items-center border border-[#c9c5b9] disabled:opacity-40" title="Send SMS">
              <MessageSquare size={15} />
            </button>
          )}
          {canWhatsapp && (
            <button type="button" onClick={openWhatsApp} disabled={!bill?.share_token || !sheet?.customer.phone} className="grid size-8 place-items-center border border-[#c9c5b9] disabled:opacity-40" title="WhatsApp">
              <MessageCircle size={15} />
            </button>
          )}
          <label className="inline-flex h-8 cursor-pointer items-center gap-2 border border-[#c9c5b9] bg-white px-2.5 text-[11px] font-bold uppercase">
            <input type="checkbox" checked={printThermal} onChange={(event) => setPrintThermal(event.target.checked)} className="size-3.5 accent-[#167c73]" />
            80 mm
          </label>
          <label className="inline-flex h-8 cursor-pointer items-center gap-2 border border-[#c9c5b9] bg-white px-2.5 text-[11px] font-bold uppercase">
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
            Watermark
          </label>
          <button type="button" onClick={printBill} className="grid size-8 place-items-center border border-[#c9c5b9]" title="Print bill">
            <Printer size={15} />
          </button>
          {sheet && sheet.totals.trips > 0 && (
            <button type="button" disabled={busy} onClick={() => refreshBill()} className={buttonClass}>
              Refresh bill
            </button>
          )}
        </div>
      }
    >
      <div className="no-print mb-4 flex flex-wrap items-end gap-2">
        <select value={month} onChange={(event) => setMonth(Number(event.target.value))} className={inputClass}>
          {DELIVERY_MONTHS.map((name, index) => <option key={name} value={index + 1}>{name}</option>)}
        </select>
        <input type="number" value={year} onChange={(event) => setYear(Number(event.target.value))} className={`${inputClass} w-28`} />
        <Link href={`/delivery/billing/${params.id}?year=${year}&month=${month}`} className="ml-auto text-xs font-bold text-[#167c73]">Company lorries</Link>
      </div>
      {error && <div className="no-print mb-4"><ErrorMessage message={error} /></div>}
      {notice && <div className="no-print mb-4"><SuccessMessage message={notice} /></div>}
      {!sheet && !error ? <PageState message="Loading the lorry bill..." /> : sheet && (
        <div className="grid gap-4 print:block xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="bill-print-sheet relative overflow-hidden border border-[#d7d3c8] bg-white p-4">
            <BillWatermark src={printWithLogo ? logoUrl : null} />
            <div className="relative z-10 space-y-4">
              <DeliveryBillLetterhead
                logoUrl={logoUrl}
                header={sheet.header ?? {
                  business_name: tenant?.business_name,
                  proprietor: tenant?.owner_name,
                  address: tenant?.address,
                  phones: [tenant?.contact_phone, tenant?.owner_phone].filter(Boolean) as string[],
                  logo_url: tenant?.logo_url,
                  year,
                  month,
                  customer_name: sheet.customer.name,
                  supervisor: null,
                  drivers: sheet.vehicles[0]?.drivers ?? [],
                  vehicle_type: sheet.lorry?.body ?? sheet.vehicles[0]?.body,
                  vehicle_no: plate,
                  invoice_no: bill?.bill_number,
                }}
              />
              <DeliveryMonthSheetView sheet={sheet} showVehicleTitle={false} showMonthTotal={false} />
              {discounts.length > 0 && (
                <div className="border border-[#e2ded4] p-3 text-sm">
                  {discounts.map((item) => (
                    <p key={item.id} className="flex justify-between gap-3">
                      <span>{item.description || "Discount"}</span>
                      <span>- {money(item.line_total)}</span>
                    </p>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="no-print space-y-4">
            <Panel>
              <div className="grid grid-cols-2 border-b border-[#e2ded4]">
                <button type="button" onClick={() => setPanel("discount")} className={`h-10 text-xs font-bold uppercase ${panel === "discount" ? "bg-[#20221f] text-white" : ""}`}>
                  <Percent size={13} className="mr-1 inline" /> Discount
                </button>
                <button type="button" onClick={() => setPanel("payment")} className={`h-10 text-xs font-bold uppercase ${panel === "payment" ? "bg-[#20221f] text-white" : ""}`}>
                  <CreditCard size={13} className="mr-1 inline" /> Payment
                </button>
              </div>
              {!bill ? (
                <p className="p-4 text-sm text-[#6f746e]">Complete a trip this month to open the bill.</p>
              ) : panel === "discount" ? (
                <form onSubmit={addDiscount} className="space-y-3 p-4">
                  <label className="block text-xs font-bold uppercase">
                    Description
                    <input name="description" defaultValue="Discount" className={`${inputClass} mt-2`} />
                  </label>
                  <label className="block text-xs font-bold uppercase">
                    Amount
                    <input name="unit_price" type="number" min="0.01" step="0.01" required className={`${inputClass} mt-2`} />
                  </label>
                  <button disabled={busy} className={`${buttonClass} w-full`}>Add discount</button>
                  {discounts.map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-2 text-sm">
                      <span>{item.description} · {money(item.line_total)}</span>
                      <button type="button" onClick={() => removeDiscount(item.id)} className="text-[#b84837]" aria-label="Remove discount">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </form>
              ) : (
                <form onSubmit={addPayment} className="space-y-3 p-4">
                  <label className="block text-xs font-bold uppercase">
                    Amount
                    <input name="amount" type="number" min="0.01" step="0.01" required className={`${inputClass} mt-2`} />
                  </label>
                  <label className="block text-xs font-bold uppercase">
                    Method
                    <select name="method" value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)} className={`${inputClass} mt-2`}>
                      <option value="cash">Cash</option>
                      <option value="card">Card</option>
                      <option value="bank_transfer">Bank transfer</option>
                      <option value="cheque">Cheque</option>
                      <option value="other">Other</option>
                    </select>
                  </label>
                  {paymentMethod === "cheque" ? (
                    <>
                      <label className="block text-xs font-bold uppercase">
                        Cheque date
                        <input name="cheque_date" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} className={`${inputClass} mt-2`} />
                      </label>
                      <label className="block text-xs font-bold uppercase">
                        Cheque number
                        <input name="cheque_number" required className={`${inputClass} mt-2`} />
                      </label>
                    </>
                  ) : (
                    <label className="block text-xs font-bold uppercase">
                      Reference
                      <input name="reference" className={`${inputClass} mt-2`} />
                    </label>
                  )}
                  <button disabled={busy || Number(bill.balance_due) <= 0} className={`${buttonClass} w-full bg-[#167c73]`}>Record payment</button>
                  {(bill.payments ?? []).map((payment) => (
                    <p key={payment.id} className="text-sm">{money(payment.amount)} · {payment.method.replaceAll("_", " ")}</p>
                  ))}
                </form>
              )}
            </Panel>

            <Panel className="p-4">
              <p className="text-[10px] font-bold uppercase text-[#6f746e]">Bill summary</p>
              <div className="mt-3 space-y-2 text-sm">
                <p className="flex justify-between"><span>Charges</span><span>{money(bill?.subtotal ?? sheet.totals.amount)}</span></p>
                <p className="flex justify-between"><span>Deductions</span><span>{money(bill?.total_deductions ?? 0)}</span></p>
                <p className="flex justify-between font-semibold"><span>Total</span><span>{money(Number(bill?.subtotal ?? sheet.totals.amount) - Number(bill?.total_deductions ?? 0))}</span></p>
                <p className="flex justify-between"><span>Paid</span><span>{money(bill?.amount_paid ?? 0)}</span></p>
                <p className="flex justify-between font-semibold"><span>Due</span><span>{money(bill?.balance_due ?? sheet.totals.amount)}</span></p>
              </div>
            </Panel>
          </div>
        </div>
      )}
    </AppShell>
  );
}
