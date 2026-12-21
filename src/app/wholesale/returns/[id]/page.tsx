"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { ErrorMessage, PageState, buttonClass } from "@/components/ui";
import { api, formatDate, money } from "@/lib/api";

type ReturnInvoice = {
  id: number;
  return_number: string;
  kind: string;
  notes?: string | null;
  total: string | number;
  returned_at?: string | null;
  customer?: { name: string; phone?: string | null; address?: string | null } | null;
  bill?: {
    id: number;
    bill_number: string;
    admission_date?: string | null;
    quotation_date?: string | null;
    delivery_date?: string | null;
    sales_ref?: { name: string; phone?: string | null } | null;
  } | null;
  items?: Array<{
    id: number;
    quantity: string | number;
    unit_price: string | number;
    line_total: string | number;
    bill_item?: { description?: string | null } | null;
  }>;
  tenant?: { business_name?: string | null; contact_phone?: string | null; contact_email?: string | null; address?: string | null } | null;
};

export default function WholesaleReturnInvoicePage() {
  const params = useParams<{ id: string }>();
  const [invoice, setInvoice] = useState<ReturnInvoice | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<ReturnInvoice>(`/wholesale/returns/${params.id}`)
      .then(setInvoice)
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Could not load the return invoice."));
  }, [params.id]);

  const damaged = invoice?.kind === "damaged";

  return (
    <AppShell title="Return invoice" eyebrow="Wholesale">
      {error && <div className="mb-5"><ErrorMessage message={error} /></div>}
      {!invoice && !error ? <PageState message="Loading return invoice..." /> : invoice && (
        <div className="mx-auto max-w-3xl bg-white p-6 print:p-0">
          <div className="no-print mb-4 flex flex-wrap gap-2">
            <button type="button" onClick={() => window.print()} className={buttonClass}>Print return invoice</button>
            {invoice.bill && <Link href={`/bills/${invoice.bill.id}`} className="h-8 border border-[#20221f] px-3 text-xs font-bold uppercase leading-8">Back to bill</Link>}
          </div>
          <p className="text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">Return invoice</p>
          <h1 className="font-display text-3xl font-semibold uppercase">{invoice.return_number}</h1>
          <p className="mt-1 text-sm">{invoice.tenant?.business_name}</p>
          {invoice.tenant?.address && <p className="text-sm text-[#6f746e]">{invoice.tenant.address}</p>}
          <p className="text-sm text-[#6f746e]">
            {[invoice.tenant?.contact_phone, invoice.tenant?.contact_email].filter(Boolean).join(" · ")}
          </p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 text-sm">
            <div>
              <p className="text-[10px] font-bold uppercase text-[#6f746e]">Customer</p>
              <p className="font-semibold">{invoice.customer?.name}</p>
              <p>{invoice.customer?.phone}</p>
              <p>{invoice.customer?.address}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase text-[#6f746e]">Original bill</p>
              <p className="font-semibold">{invoice.bill?.bill_number}</p>
              {invoice.bill?.quotation_date && <p>Quotation date {formatDate(invoice.bill.quotation_date)}</p>}
              {invoice.bill?.delivery_date && <p>Delivery date {formatDate(invoice.bill.delivery_date)}</p>}
              {invoice.returned_at && <p>Return date {formatDate(invoice.returned_at)}</p>}
              {invoice.bill?.sales_ref && (
                <p>Sales ref {invoice.bill.sales_ref.name}{invoice.bill.sales_ref.phone ? ` · ${invoice.bill.sales_ref.phone}` : ""}</p>
              )}
            </div>
          </div>
          <p className="mt-4 text-sm font-semibold">
            {damaged ? "Damaged goods. These items are not added back to stock." : "Unsold goods. These items are added back to stock."}
          </p>
          {invoice.notes && <p className="mt-1 text-sm text-[#6f746e]">{invoice.notes}</p>}
          <table className="mt-4 w-full text-left text-sm">
            <thead className="border-b border-[#20221f] text-[10px] uppercase text-[#6f746e]">
              <tr>
                <th className="py-2">Item</th>
                <th>Qty</th>
                <th>Price</th>
                <th className="text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {(invoice.items ?? []).map((item) => (
                <tr key={item.id} className="border-b border-[#e2ded4]">
                  <td className="py-2">{item.bill_item?.description}</td>
                  <td>{Number(item.quantity)}</td>
                  <td>{money(item.unit_price)}</td>
                  <td className="text-right">{money(item.line_total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-4 text-right text-lg font-semibold">Total {money(invoice.total)}</p>
        </div>
      )}
    </AppShell>
  );
}
