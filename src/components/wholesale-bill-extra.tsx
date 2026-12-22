"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { api, formatDate, money } from "@/lib/api";
import { buttonClass, ErrorMessage, inputClass } from "@/components/ui";

export type OutstandingRow = {
  id: number;
  bill_number: string;
  date?: string | null;
  due_date?: string | null;
  amount?: string | number;
  paid?: string | number;
  returned?: string | number;
  balance_due?: string | number;
};

export type ReturnInvoice = {
  id: number;
  return_number: string;
  kind: string;
  total: string | number;
  returned_at?: string | null;
  notes?: string | null;
  items?: Array<{ id: number; quantity: string | number; line_total: string | number; bill_item?: { description?: string } | null }>;
};

export function WholesaleDeliveryDate({
  billId,
  deliveryDate,
  onDone,
}: {
  billId: number;
  deliveryDate?: string | null;
  onDone: () => void;
}) {
  const [value, setValue] = useState(deliveryDate ? String(deliveryDate).slice(0, 10) : "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setValue(deliveryDate ? String(deliveryDate).slice(0, 10) : "");
  }, [deliveryDate]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!value) {
      setError("Choose the delivery date.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await api(`/wholesale/bills/${billId}/delivery-date`, {
        method: "PUT",
        body: JSON.stringify({ delivery_date: value }),
      });
      onDone();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save the delivery date.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="no-print mb-4 border border-[#d7d3c8] bg-[#fbfaf6] p-4">
      <p className="text-xs font-bold uppercase text-[#167c73]">Delivery date</p>
      <p className="mt-1 text-sm text-[#6f746e]">Set this after the sale is created. Wholesale deliveries usually go out the next day. Outstanding days count from this date.</p>
      {error && <div className="mt-3"><ErrorMessage message={error} /></div>}
      <div className="mt-3 flex flex-wrap items-end gap-2">
        <input type="date" value={value} onChange={(event) => setValue(event.target.value)} className={inputClass} />
        <button disabled={saving} className={buttonClass}>{saving ? "Saving..." : "Save delivery date"}</button>
      </div>
    </form>
  );
}

export function WholesaleBillMeta({
  salesRef,
  quotationDate,
  deliveryDate,
}: {
  salesRef?: { name: string; phone?: string | null } | null;
  quotationDate?: string | null;
  deliveryDate?: string | null;
}) {
  if (!salesRef && !quotationDate && !deliveryDate) return null;
  return (
    <div className="mt-2 space-y-0.5 text-[11px] leading-tight">
      {salesRef && (
        <p>
          <span className="text-[9px] font-bold uppercase tracking-wide text-[#6f746e]">Sales ref </span>
          {salesRef.name}{salesRef.phone ? ` · ${salesRef.phone}` : ""}
        </p>
      )}
      {quotationDate && <p>Quotation date {formatDate(quotationDate)}</p>}
      {deliveryDate && <p className="font-semibold">Delivery date {formatDate(deliveryDate)}</p>}
    </div>
  );
}

export function WholesaleOutstandingTable({ rows }: { rows?: OutstandingRow[] | null }) {
  if (!rows?.length) return null;
  const total = rows.reduce((sum, row) => sum + Number(row.balance_due ?? 0), 0);
  return (
    <div className="border-t border-[#e2ddd0] px-4 py-4 text-sm print:px-0">
      <p className="text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">Customer outstanding</p>
      <table className="mt-2 w-full text-left text-xs">
        <thead className="text-[9px] uppercase text-[#6f746e]">
          <tr>
            <th className="py-1">Bill</th>
            <th>Date</th>
            <th>Due</th>
            <th className="text-right">Balance</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-t border-[#e2ddd0]">
              <td className="py-1 font-semibold">{row.bill_number}</td>
              <td>{row.date ? formatDate(row.date) : "—"}</td>
              <td>{row.due_date ? formatDate(row.due_date) : "—"}</td>
              <td className="text-right tabular-nums">{money(row.balance_due ?? 0)}</td>
            </tr>
          ))}
          <tr className="border-t border-[#20221f] font-semibold">
            <td className="py-1" colSpan={3}>Total outstanding</td>
            <td className="text-right tabular-nums">{money(total)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export function WholesaleApprovePanel({
  billId,
  onDone,
}: {
  billId: number;
  onDone: () => void;
}) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [comment, setComment] = useState("");

  async function approve(settlement: "paid" | "owe_in") {
    setSaving(true);
    setError("");
    try {
      await api(`/wholesale/bills/${billId}/approve`, {
        method: "POST",
        body: JSON.stringify({ settlement, payment_method: "cash" }),
      });
      onDone();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not approve this quotation.");
    } finally {
      setSaving(false);
    }
  }

  async function reject() {
    if (!comment.trim()) {
      setError("Add a comment so the sales ref knows why this quotation was rejected.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await api(`/wholesale/bills/${billId}/reject`, {
        method: "POST",
        body: JSON.stringify({ comment: comment.trim() }),
      });
      onDone();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not reject this quotation.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="no-print mb-4 border border-[#f5c842] bg-[#f5c842]/15 p-4">
      <p className="text-xs font-bold uppercase text-[#735a00]">Waiting for company review</p>
      <p className="mt-1 text-sm">This sales ref bill stays a quotation until you approve it. It cannot be paid or put on credit before that.</p>
      {error && <div className="mt-3"><ErrorMessage message={error} /></div>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={saving} onClick={() => approve("paid")} className={buttonClass}>Approve as paid</button>
        <button type="button" disabled={saving} onClick={() => approve("owe_in")} className="h-8 border border-[#20221f] px-3 text-xs font-bold uppercase">Approve on credit</button>
      </div>
      <label className="mt-4 block text-xs font-bold uppercase text-[#735a00]">
        Reject comment for the sales ref
        <textarea
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          rows={3}
          className={`${inputClass} mt-2`}
          placeholder="Why this quotation needs to be fixed"
        />
      </label>
      <button type="button" disabled={saving} onClick={() => reject()} className="mt-3 h-8 border border-[#b84837] px-3 text-xs font-bold uppercase text-[#b84837]">Reject</button>
    </div>
  );
}

export function WholesaleRejectedPanel({
  billId,
  comment,
  canResubmit,
  onDone,
}: {
  billId: number;
  comment?: string | null;
  canResubmit: boolean;
  onDone: () => void;
}) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function resubmit() {
    setSaving(true);
    setError("");
    try {
      await api(`/wholesale/bills/${billId}/resubmit`, { method: "POST" });
      onDone();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not send this quotation back for review.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="no-print mb-4 border border-[#b84837]/40 bg-[#b84837]/8 p-4">
      <p className="text-xs font-bold uppercase text-[#b84837]">Rejected — sales ref needs to fix this</p>
      {comment ? (
        <p className="mt-2 whitespace-pre-wrap text-sm">{comment}</p>
      ) : (
        <p className="mt-2 text-sm">The company rejected this quotation. The sales ref can see the reason and send it back after fixing it.</p>
      )}
      {error && <div className="mt-3"><ErrorMessage message={error} /></div>}
      {canResubmit && (
        <button type="button" disabled={saving} onClick={() => resubmit()} className={`${buttonClass} mt-3`}>
          {saving ? "Sending..." : "Send back for review"}
        </button>
      )}
    </div>
  );
}

export function WholesaleReturnPanel({
  billId,
  items,
  returned,
  invoices,
  onDone,
}: {
  billId: number;
  items: Array<{ id: number; type: string; description: string; quantity: string | number }>;
  returned?: Record<string, string | number> | null;
  invoices?: ReturnInvoice[] | null;
  onDone: () => void;
}) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const lines = items.filter((item) => item.type === "part");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const payload = lines
      .map((item) => ({ bill_item_id: item.id, quantity: Number(form.get(`qty_${item.id}`) || 0) }))
      .filter((line) => line.quantity > 0);
    setSaving(true);
    setError("");
    try {
      await api(`/wholesale/bills/${billId}/returns`, {
        method: "POST",
        body: JSON.stringify({
          kind: form.get("kind"),
          notes: form.get("notes") || null,
          items: payload,
        }),
      });
      formElement.reset();
      onDone();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save the return invoice.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="no-print mt-4 border border-[#d7d3c8] bg-[#fbfaf6] p-4">
      <p className="text-xs font-bold uppercase text-[#167c73]">Return invoice</p>
      <p className="mt-1 text-sm text-[#6f746e]">Return damaged or unsold quantities. A complete order cannot be returned. Damaged goods do not go back into stock.</p>
      {invoices && invoices.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm">
          {invoices.map((invoice) => (
            <li key={invoice.id}>
              <Link href={`/wholesale/returns/${invoice.id}`} className="font-semibold underline">
                {invoice.return_number}
              </Link>
              {" · "}{invoice.kind === "damaged" ? "Damaged" : "Unsold"}{" · "}{money(invoice.total)}
              {invoice.returned_at ? ` · ${formatDate(invoice.returned_at)}` : ""}
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={submit} className="mt-3 space-y-3">
        <label className="block text-xs font-bold uppercase">
          Return type
          <select name="kind" className={`${inputClass} mt-1`} defaultValue="damaged">
            <option value="damaged">Damaged — do not add back to stock</option>
            <option value="unsold">Unsold — add back to stock</option>
          </select>
        </label>
        {lines.map((item) => {
          const already = Number(returned?.[item.id] ?? returned?.[String(item.id)] ?? 0);
          const left = Math.max(0, Number(item.quantity) - already);
          return (
            <label key={item.id} className="flex items-center justify-between gap-3 text-sm">
              <span>{item.description} · {left} left to return</span>
              <input name={`qty_${item.id}`} type="number" min="0" max={left} step="0.001" defaultValue="0" className={`${inputClass} w-24`} />
            </label>
          );
        })}
        <input name="notes" placeholder="Note" className={inputClass} />
        {error && <ErrorMessage message={error} />}
        <button disabled={saving} className={buttonClass}>{saving ? "Saving..." : "Save return invoice"}</button>
      </form>
    </div>
  );
}
