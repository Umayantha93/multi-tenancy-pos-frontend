"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { ArrowRight, Plus, Search } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { ErrorMessage, ListPager, LIST_PAGE_SIZE, PageState, Panel, SuccessMessage, buttonClass, inputClass } from "@/components/ui";
import { api, formatDate, money } from "@/lib/api";
import { useBusinessProfile } from "@/lib/use-business-profile";
import { CustomerKycFields, kycFromForm } from "@/components/customer-kyc-fields";

type LastBill = {
  id: number;
  bill_number: string;
  admission_date: string;
  status: string;
  balance_due: string | number;
};

type Customer = {
  id: number;
  name: string;
  phone?: string | null;
  address?: string | null;
  area?: string | null;
  credit_limit?: number | string | null;
  payment_terms_days?: number | null;
  sms_opt_in?: boolean;
  vehicles_count: number;
  bills_count: number;
  outstanding_balance?: number | string;
  outstanding_days?: number;
  last_bill?: LastBill | null;
};

export default function CustomersPage() {
  const profile = useBusinessProfile();
  const company = profile.type === "delivery";
  const wholesale = profile.type === "wholesale";
  const noun = company ? "company" : "customer";
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [salesRefs, setSalesRefs] = useState<Array<{ id: number; name: string }>>([]);

  const load = useCallback((term: string, pageNum: number) => {
    setLoading(true);
    const params = new URLSearchParams({ per_page: String(LIST_PAGE_SIZE), page: String(Math.max(1, pageNum)) });
    if (term.trim()) params.set("search", term.trim());
    api<{ data: Customer[]; current_page: number; last_page: number }>(`/customers?${params}`)
      .then((result) => {
        setCustomers(result.data);
        setPage(result.current_page || 1);
        setLastPage(Math.max(1, result.last_page || 1));
      })
      .catch((caught) => setError(caught.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => load(search, 1), 250);
    return () => clearTimeout(timer);
  }, [search, load]);

  useEffect(() => {
    if (!wholesale) return;
    api<Array<{ id: number; name: string }>>("/wholesale/sales-refs").then(setSalesRefs).catch(() => setSalesRefs([]));
  }, [wholesale]);

  async function createCustomer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      await api("/customers", {
        method: "POST",
        body: JSON.stringify({
          name: form.get("name") || null,
          phone: form.get("phone") || null,
          address: form.get("address") || null,
          area: wholesale ? form.get("area") || null : undefined,
          credit_limit: wholesale && form.get("credit_limit") !== "" ? form.get("credit_limit") : null,
          payment_terms_days: wholesale && form.get("payment_terms_days") !== "" ? Number(form.get("payment_terms_days")) : undefined,
          code: wholesale ? form.get("code") || null : undefined,
          sales_ref_id: wholesale && form.get("sales_ref_id") ? Number(form.get("sales_ref_id")) : undefined,
          kyc: wholesale ? kycFromForm(form) : undefined,
          sms_opt_in: form.get("sms_opt_in") === "on",
        }),
      });
      setNotice("Customer added.");
      setAdding(false);
      formElement.reset();
      load(search, 1);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : `Could not add ${noun}.`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell
      title={company ? "Companies" : "Customers"}
      eyebrow="Directory"
      action={
        <button type="button" onClick={() => setAdding((value) => !value)} className={buttonClass}>
          <Plus size={14} /> {adding ? "Close" : company ? "Add company" : "Add customer"}
        </button>
      }
    >
      {error && <div className="mb-5"><ErrorMessage message={error} /></div>}
      {notice && <div className="mb-5"><SuccessMessage message={notice} /></div>}

      {adding && (
        <Panel className="mb-5 p-5">
          <h2 className="font-display text-2xl font-semibold uppercase">{company ? "New company" : "New customer"}</h2>
          <form onSubmit={createCustomer} className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-bold uppercase">Name<input name="name" required className={`${inputClass} mt-2`} /></label>
            <label className="text-xs font-bold uppercase">Phone<input name="phone" type="tel" required className={`${inputClass} mt-2`} /></label>
            <label className="text-xs font-bold uppercase sm:col-span-2">Address<input name="address" className={`${inputClass} mt-2`} /></label>
            {wholesale && (
              <>
                <label className="text-xs font-bold uppercase">Customer code<input name="code" className={`${inputClass} mt-2`} /></label>
                <label className="text-xs font-bold uppercase">Area<input name="area" className={`${inputClass} mt-2`} /></label>
                <label className="text-xs font-bold uppercase">Sales ref
                  <select name="sales_ref_id" className={`${inputClass} mt-2`} defaultValue="">
                    <option value="">Not assigned</option>
                    {salesRefs.map((ref) => <option key={ref.id} value={ref.id}>{ref.name}</option>)}
                  </select>
                </label>
                <label className="text-xs font-bold uppercase">Credit limit<input name="credit_limit" type="number" min="0" step="0.01" placeholder="No cap" className={`${inputClass} mt-2`} /></label>
                <label className="text-xs font-bold uppercase">Payment terms (days)<input name="payment_terms_days" type="number" min="0" max="365" defaultValue="30" className={`${inputClass} mt-2`} /></label>
                <CustomerKycFields />
              </>
            )}
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input type="checkbox" name="sms_opt_in" defaultChecked className="size-4 accent-[#167c73]" />
              SMS bills and reminders
            </label>
            <div className="sm:col-span-2">
              <button disabled={saving} className={buttonClass}>{saving ? "Saving..." : company ? "Save company" : "Save customer"}</button>
            </div>
          </form>
        </Panel>
      )}

      <div className="mb-5 max-w-xl">
        <label className="relative block">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6f746e]" size={16} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className={`${inputClass} pl-10`}
            placeholder={company ? "Phone number or company name" : "Phone number or customer name"}
          />
        </label>
      </div>

      {loading ? (
        <PageState message={company ? "Loading companies..." : "Loading customers..."} />
      ) : customers.length === 0 ? (
        <PageState message={company ? "No companies found." : "No customers found."} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {customers.map((customer) => {
            const outstanding = Number(customer.outstanding_balance ?? 0);
            const card = (
                <Panel className="h-full p-5 transition hover:border-[#167c73]">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="font-display text-2xl font-semibold uppercase">{customer.name}</h2>
                      <p className="mt-1 text-sm text-[#167c73]">{customer.phone || "No phone"}</p>
                      {customer.address && <p className="mt-2 text-xs text-[#6f746e]">{customer.address}</p>}
                      {wholesale && customer.area && <p className="mt-1 text-xs text-[#6f746e]">{customer.area}</p>}
                    </div>
                    <ArrowRight className="text-[#6f746e]" size={18} />
                  </div>
                  <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#d7d3c8] pt-4 text-xs">
                    <div>
                      <p className="text-[#6f746e]">Outstanding</p>
                      <strong className={outstanding > 0 ? "text-[#b84837]" : ""}>{money(outstanding)}</strong>
                      {outstanding > 0 && customer.outstanding_days != null && (
                        <p className="mt-0.5 text-[#6f746e]">{customer.outstanding_days} day{customer.outstanding_days === 1 ? "" : "s"}</p>
                      )}
                    </div>
                    <div>
                      <p className="text-[#6f746e]">{wholesale ? "Last sale" : "Last job"}</p>
                      <strong>{customer.last_bill ? customer.last_bill.bill_number : "—"}</strong>
                      {customer.last_bill && (
                        <p className="mt-0.5 text-[#6f746e]">{formatDate(customer.last_bill.admission_date)}</p>
                      )}
                    </div>
                    {wholesale && (
                      <div className="col-span-2 text-[#6f746e]">
                        {customer.payment_terms_days ?? 30} day terms
                        {customer.credit_limit != null && customer.credit_limit !== "" ? ` · limit ${money(customer.credit_limit)}` : " · no credit cap"}
                      </div>
                    )}
                  </div>
                </Panel>
            );
            if (!wholesale) {
              return <Link key={customer.id} href={`/customers/${customer.id}`}>{card}</Link>;
            }
            return (
              <div key={customer.id} className="flex h-full flex-col">
                <Link href={`/customers/${customer.id}`} className="block flex-1">{card}</Link>
                <Link href={`/pos?customer_id=${customer.id}`} className="-mt-px inline-flex h-9 items-center justify-center whitespace-nowrap border border-[#d7d3c8] bg-[#f5c842] px-3 text-[11px] font-semibold">
                  Sell on credit
                </Link>
              </div>
            );
          })}
        </div>
      )}
      {!loading && <ListPager page={page} lastPage={lastPage} onPage={(next) => load(search, next)} />}
    </AppShell>
  );
}
