"use client";

import { FormEvent, KeyboardEvent, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ScanBarcode, Trash2, X } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { ErrorMessage, PageState, Panel, QtyStepper, buttonClass, inputClass } from "@/components/ui";
import { api, currentFeatures, currentUser, money } from "@/lib/api";
import { usesStoreCounter } from "@/lib/business-profiles";
import { salePriceLayers } from "@/lib/stock-unit";
import { useBusinessProfile } from "@/lib/use-business-profile";
import { BillingBranchBanner } from "@/components/branch-chip";
import { useT } from "@/lib/locale";

type Part = { id: number; name: string; sku?: string | null; barcode?: string | null; brand?: string; price: string; pending_price?: string | null; pending_price_at_qty?: string | number | null; stock_qty: number; serialized?: boolean };
type Product = { id: number; name: string; sku: string | null; size: string | null; color: string | null; price: string; stock_qty: number };
type WarrantyCover = "" | "months" | "years" | "custom";
type CartLine = { id: number; name: string; detail: string; price: number; pendingPrice?: number | null; pendingAtQty?: number | null; stock: number; quantity: number; warrantyCover?: WarrantyCover; warrantyAmount?: number; warrantyUntil?: string; serialized?: boolean; serials?: string[]; agreed?: boolean };
type CreditCustomer = { id: number; name: string; phone?: string | null; credit_limit?: string | number | null; payment_terms_days?: number | null; outstanding_balance?: string | number; area?: string | null };

function lineLayers(line: CartLine) {
  if (line.serialized) return [{ quantity: line.quantity, unitPrice: line.price }];
  return salePriceLayers(line.quantity, line.price, line.stock, line.pendingPrice, line.pendingAtQty);
}

function lineAmount(line: CartLine): number {
  return lineLayers(line).reduce((sum, layer) => sum + layer.unitPrice * layer.quantity, 0);
}

function toCartLine(row: Part | Product, store: boolean, stockLabel = "Stock", serials?: string[]): CartLine {
  if (store) {
    const part = row as Part;
    return {
      id: part.id,
      name: part.name,
      detail: [part.barcode, part.sku, part.brand].filter(Boolean).join(" · ") || stockLabel,
      price: Number(part.price),
      pendingPrice: part.pending_price == null || part.pending_price === "" ? null : Number(part.pending_price),
      pendingAtQty: part.pending_price_at_qty == null || part.pending_price_at_qty === "" ? null : Number(part.pending_price_at_qty),
      stock: part.stock_qty,
      quantity: serials?.length || 1,
      warrantyCover: "",
      serialized: Boolean(part.serialized),
      serials,
    };
  }
  const product = row as Product;
  return {
    id: product.id,
    name: product.name,
    detail: [product.size, product.color].filter(Boolean).join(" · ") || product.sku || "Item",
    price: Number(product.price),
    stock: product.stock_qty,
    quantity: 1,
  };
}

export default function PosPage() {
  return (
    <Suspense fallback={<AppShell title="New sale"><PageState message="Loading sale..." /></AppShell>}>
      <PosPageInner />
    </Suspense>
  );
}

function PosPageInner() {
  const router = useRouter();
  const profile = useBusinessProfile();
  const t = useT();
  const isStore = usesStoreCounter(profile.type);
  const isWholesale = profile.type === "wholesale";
  const presetCustomerId = useSearchParams().get("customer_id");
  const isOwner = currentUser()?.role === "business_owner";
  const [isSalesRef, setIsSalesRef] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);
  const [items, setItems] = useState<CartLine[]>([]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [discount, setDiscount] = useState("");
  const [payLater, setPayLater] = useState(false);
  const [onCredit, setOnCredit] = useState(false);
  const [overrideLimit, setOverrideLimit] = useState(false);
  const [buyer, setBuyer] = useState<CreditCustomer | null>(null);
  const [buyerQuery, setBuyerQuery] = useState("");
  const [buyerHits, setBuyerHits] = useState<CreditCustomer[]>([]);
  const [lastPrices, setLastPrices] = useState<Record<number, number>>({});
  const [tendered, setTendered] = useState("");
  const [quotationDate, setQuotationDate] = useState("");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [salesRefId, setSalesRefId] = useState("");
  const [salesRefs, setSalesRefs] = useState<Array<{ id: number; name: string; phone?: string | null }>>([]);
  const scanRef = useRef<HTMLInputElement>(null);
  const canWarranty = sessionReady && isStore && currentFeatures().includes("warranties");
  const canSerial = sessionReady && isStore && currentFeatures().includes("serial_inventory");

  useEffect(() => {
    if (currentUser()?.tenant?.business_type === "clothing") {
      router.replace("/clothing");
      return;
    }
    setSessionReady(true);
    setIsSalesRef(currentUser()?.role === "sales_ref");
    const today = new Date();
    const stamp = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    setQuotationDate(stamp);
    setDeliveryDate(stamp);
  }, [router]);

  useEffect(() => {
    if (!isWholesale || !presetCustomerId) return;
    api<CreditCustomer>(`/customers/${presetCustomerId}`)
      .then((customer) => {
        setBuyer(customer);
        if (currentUser()?.role !== "sales_ref") setOnCredit(true);
      })
      .catch(() => undefined);
  }, [isWholesale, presetCustomerId]);

  useEffect(() => {
    if (!isWholesale || isSalesRef) return;
    api<Array<{ id: number; name: string; phone?: string | null }>>("/wholesale/sales-refs")
      .then(setSalesRefs)
      .catch(() => setSalesRefs([]));
  }, [isWholesale, isSalesRef]);

  useEffect(() => {
    if (!isWholesale || buyer) return;
    const term = buyerQuery.trim();
    if (term.length < 2) {
      setBuyerHits([]);
      return;
    }
    const timer = setTimeout(() => {
      api<{ data: CreditCustomer[] }>(`/customers?search=${encodeURIComponent(term)}&per_page=8`)
        .then((result) => setBuyerHits(result.data))
        .catch(() => setBuyerHits([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [buyer, buyerQuery, isWholesale]);

  useEffect(() => {
    if (!isWholesale) return;
    setCart((lines) => lines.map((line) => {
      const last = lastPrices[line.id];
      if (last == null) return line;
      return { ...line, price: last, pendingPrice: null, pendingAtQty: null, agreed: true };
    }));
  }, [isWholesale, lastPrices]);

  useEffect(() => {
    if (!isWholesale || !buyer) {
      setLastPrices({});
      return;
    }
    api<{ data: Array<{ part_id: number; unit_price: string }> }>(`/customers/${buyer.id}/last-prices`)
      .then((result) => {
        const next: Record<number, number> = {};
        result.data.forEach((row) => {
          next[row.part_id] = Number(row.unit_price);
        });
        setLastPrices(next);
      })
      .catch(() => setLastPrices({}));
  }, [buyer, isWholesale]);

  useEffect(() => {
    if (!sessionReady) return;
    if (profile.type === "garage") {
      setLoading(false);
      return;
    }
    setLoading(true);
    const query = encodeURIComponent(search);
    const request = isStore
      ? api<{ data: Part[] }>(`/parts?search=${query}&per_page=40`)
      : api<{ data: Product[] }>(`/products?active_only=1&search=${query}&per_page=50`);

    request
      .then((result) => setItems(result.data.map((row) => toCartLine(row, isStore, t("common.stock")))))
      .catch((caught) => setError(caught instanceof Error ? caught.message : t("pos.catalog_failed")))
      .finally(() => setLoading(false));
  }, [search, isStore, profile.type, sessionReady]);

  const subtotal = useMemo(() => cart.reduce((sum, line) => sum + lineAmount(line), 0), [cart]);
  const discountAmount = Math.min(Math.max(0, Number(discount || 0)), subtotal);
  const total = Math.max(0, subtotal - discountAmount);
  const tenderedAmount = Number(tendered || 0);
  const changeDue = !payLater && !onCredit && tenderedAmount > total ? tenderedAmount - total : 0;
  const creditLimit = buyer?.credit_limit == null || buyer.credit_limit === "" ? null : Number(buyer.credit_limit);
  const outstanding = Number(buyer?.outstanding_balance ?? 0);
  const overLimit = Boolean(isWholesale && onCredit && creditLimit != null && outstanding + total > creditLimit + 0.001);
  const terms = buyer?.payment_terms_days ?? 30;

  function add(item: CartLine) {
    const last = isWholesale ? lastPrices[item.id] : undefined;
    if (last != null) {
      item = { ...item, price: last, pendingPrice: null, pendingAtQty: null, agreed: true };
    }
    if (item.serialized && (!item.serials || item.serials.length === 0)) {
      setError(t("serials.need_imei"));
      return;
    }
    if (!isWholesale && item.stock < 1) return;
    setCart((lines) => {
      if (item.serials?.length) {
        const existing = lines.find((line) => line.id === item.id);
        const incoming = item.serials.map((code) => code.toUpperCase());
        if (existing) {
          const have = new Set((existing.serials ?? []).map((code) => code.toUpperCase()));
          const extra = incoming.filter((code) => !have.has(code));
          if (extra.length === 0) return lines;
          const serials = [...(existing.serials ?? []), ...extra];
          return lines.map((line) => line.id === item.id ? { ...line, serials, quantity: serials.length } : line);
        }
        return [...lines, { ...item, serials: incoming, quantity: incoming.length }];
      }
      const existing = lines.find((line) => line.id === item.id);
      if (existing) {
        if (!isWholesale && existing.quantity >= item.stock) return lines;
        return lines.map((line) => line.id === item.id ? { ...line, quantity: line.quantity + 1 } : line);
      }
      return [...lines, { ...item, quantity: 1 }];
    });
    setError("");
  }

  function setPrice(id: number, price: number) {
    setCart((lines) => lines.map((line) => line.id === id ? { ...line, price, pendingPrice: null, pendingAtQty: null, agreed: true } : line));
  }

  function setQty(id: number, quantity: number, stock: number) {
    const next = isWholesale ? Math.max(1, quantity) : Math.max(1, Math.min(stock, quantity));
    setCart((lines) => lines.map((line) => line.id === id && !line.serials?.length ? { ...line, quantity: next } : line));
  }

  function setWarranty(id: number, patch: Partial<Pick<CartLine, "warrantyCover" | "warrantyAmount" | "warrantyUntil">>) {
    setCart((lines) => lines.map((line) => line.id === id ? { ...line, ...patch } : line));
  }

  async function scanExact(needle: string): Promise<CartLine | null> {
    if (!isStore || !needle) return null;
    if (canSerial) {
      try {
        const row = await api<{ serial: string; status: string; part: Part }>(`/serials/lookup?q=${encodeURIComponent(needle)}`);
        if (row.status !== "in_stock") {
          setError(t("serials.already_sold"));
          return null;
        }
        return toCartLine(row.part, true, t("common.stock"), [row.serial]);
      } catch {
        // Not an IMEI — fall through to barcode / SKU.
      }
    }
    try {
      const exact = await api<{ data: Part[] }>(`/parts?barcode=${encodeURIComponent(needle)}&per_page=1`);
      if (exact.data[0]) return toCartLine(exact.data[0], true, t("common.stock"));
      const sku = await api<{ data: Part[] }>(`/parts?search=${encodeURIComponent(needle)}&per_page=5`);
      const match = sku.data.find((part) =>
        part.barcode?.toLowerCase() === needle.toLowerCase()
        || part.sku?.toLowerCase() === needle.toLowerCase()
        || part.name.toLowerCase() === needle.toLowerCase()
      );
      return match ? toCartLine(match, true, t("common.stock")) : null;
    } catch {
      return null;
    }
  }

  async function onScanKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    const needle = search.trim();
    if (!needle) return;
    const scanned = await scanExact(needle);
    const fallback = items.find((item) =>
      item.detail.toLowerCase().split(" · ").includes(needle.toLowerCase()) || item.name.toLowerCase() === needle.toLowerCase()
    );
    add(scanned ?? fallback ?? items[0]);
    setSearch("");
    scanRef.current?.select();
  }

  async function checkout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (cart.length === 0) return;
    if (isWholesale && (onCredit || isSalesRef) && !buyer) {
      setError(isSalesRef ? "Choose a customer before saving a quotation." : "Choose a customer before selling on credit.");
      return;
    }
    if (canWarranty && cart.some((line) => line.warrantyCover === "custom" && !line.warrantyUntil)) {
      setError(t("warranty.choose_end"));
      return;
    }
    if (canWarranty && cart.some((line) => (line.warrantyCover === "months" || line.warrantyCover === "years") && !Number(line.warrantyAmount))) {
      setError(t("warranty.enter_length"));
      return;
    }
    if (canSerial && cart.some((line) => line.serialized && !line.serials?.length)) {
      setError(t("serials.need_imei"));
      return;
    }
    setSaving(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      if (isStore) {
        const sale = await api<{ bill: { id: number } }>("/part-sales", {
          method: "POST",
          body: JSON.stringify({
            customer_id: buyer?.id ?? null,
            customer_name: buyer?.name || form.get("customer_name") || null,
            customer_phone: buyer?.phone || form.get("customer_phone") || null,
            payment_method: form.get("payment_method") || "cash",
            payment_amount: isSalesRef || onCredit || payLater ? 0 : total,
            on_credit: isWholesale && onCredit && !isSalesRef,
            quotation_date: isWholesale ? quotationDate : undefined,
            delivery_date: isWholesale ? deliveryDate : undefined,
            sales_ref_id: isWholesale && salesRefId ? Number(salesRefId) : undefined,
            override_credit_limit: isWholesale && overrideLimit,
            discount: discountAmount || null,
            items: cart.map((line) => ({
              part_id: line.id,
              quantity: line.quantity,
              ...(line.agreed ? { unit_price: line.price } : {}),
              ...(line.serials?.length ? { serials: line.serials } : {}),
              ...(canWarranty && line.warrantyCover
                ? line.warrantyCover === "custom"
                  ? { warranty_until: line.warrantyUntil || null }
                  : { warranty_months: line.warrantyCover === "years" ? Number(line.warrantyAmount) * 12 : Number(line.warrantyAmount) }
                : {}),
            })),
          }),
        });
        router.push(`/bills/${sale.bill.id}`);
        return;
      }
      const sale = await api<{ bill: { id: number } }>("/retail-sales", {
        method: "POST",
        body: JSON.stringify({
          customer_name: form.get("customer_name") || null,
          customer_phone: form.get("customer_phone") || null,
          payment_method: form.get("payment_method") || "cash",
          payment_amount: total,
          items: cart.map((line) => ({ product_id: line.id, quantity: line.quantity })),
        }),
      });
      router.push(`/bills/${sale.bill.id}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("pos.sale_failed"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell title={t("pos.title")} eyebrow={isStore ? t("pos.eyebrow_store") : t("pos.eyebrow")}>
      <BillingBranchBanner />
      <div className="flex flex-col-reverse gap-5 xl:grid xl:grid-cols-[1.25fr_0.75fr]">
        <Panel className="p-4">
          <label className="relative block">
            <ScanBarcode className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6f746e]" size={16} />
            <input
              ref={scanRef}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={onScanKey}
              autoFocus
              className={`${inputClass} pl-10 ${search ? "pr-10" : ""}`}
              placeholder={isStore ? t("pos.scan_placeholder") : t("pos.search_placeholder")}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center text-[#6f746e] hover:text-[#20221f]"
                aria-label={t("common.clear")}
              >
                <X size={16} />
              </button>
            )}
          </label>
          {error && !saving && <div className="mt-3"><ErrorMessage message={error} /></div>}
          {loading ? <PageState message={t("pos.loading")} /> : (
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => add(item)}
                  disabled={!isWholesale && item.stock < 1}
                  className="border border-[#d7d3c8] bg-[#fbfaf6] p-3 text-left hover:border-[#167c73] disabled:opacity-40"
                >
                  <p className="font-semibold">{item.name}</p>
                  <p className="text-xs text-[#6f746e]">{item.detail}</p>
                  <div className="mt-2 flex justify-between gap-2 text-sm">
                    <strong className="tabular-nums">
                      {money(item.price)}
                      {item.pendingPrice != null && item.stock - Number(item.pendingAtQty ?? 0) > 0.0001 && (
                        <span className="mt-0.5 block text-[10px] font-semibold text-[#167c73]">then {money(item.pendingPrice)}</span>
                      )}
                      {isWholesale && lastPrices[item.id] != null && (
                        <span className="mt-0.5 block text-[10px] font-semibold text-[#167c73]">Last price {money(lastPrices[item.id])}</span>
                      )}
                    </strong>
                    <span className="text-[#6f746e]">{t("common.left", { count: item.stock })}</span>
                  </div>
                </button>
              ))}
              {items.length === 0 && <p className="col-span-2 p-6 text-center text-sm text-[#6f746e]">{t("pos.no_stock")}</p>}
            </div>
          )}
        </Panel>

        <Panel className="p-5 xl:sticky xl:top-4">
          <h2 className="font-display text-2xl font-semibold uppercase">{t("common.bill")}</h2>
          <div className="mt-4 max-h-[40vh] space-y-3 overflow-y-auto">
            {cart.map((line) => (
              <div key={line.id} className="border-b border-[#e2ded4] pb-2 text-sm">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <div className="min-w-0 flex-1 basis-40">
                    <p className="truncate font-semibold">{line.name}</p>
                    {lineLayers(line).map((layer, index) => (
                      <p key={index} className="tabular-nums text-[#6f746e]">{money(layer.unitPrice)} × {layer.quantity}</p>
                    ))}
                    {line.serials?.length ? <p className="mt-1 truncate text-[11px] text-[#6f746e]">{line.serials.join(" · ")}</p> : null}
                    {isWholesale && (
                      <label className="mt-1 flex items-center gap-2 text-[10px] font-bold uppercase text-[#6f746e]">
                        Price
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={line.price}
                          onChange={(event) => setPrice(line.id, Number(event.target.value))}
                          className="h-7 w-24 border border-[#c9c5b9] bg-white px-2 text-xs font-semibold normal-case tabular-nums"
                          aria-label={`Price for ${line.name}`}
                        />
                        {line.agreed && lastPrices[line.id] === line.price && <span className="font-semibold normal-case text-[#167c73]">Last price</span>}
                      </label>
                    )}
                  </div>
                  <div className="ml-auto flex shrink-0 items-center gap-2">
                    {!line.serials?.length && (
                      <QtyStepper value={line.quantity} max={isWholesale ? undefined : line.stock} onChange={(qty) => setQty(line.id, qty, line.stock)} />
                    )}
                    <strong className="shrink-0 whitespace-nowrap text-right text-sm tabular-nums">{money(lineAmount(line))}</strong>
                    <button type="button" className="grid size-7 shrink-0 place-items-center text-[#b84837]" onClick={() => setCart((rows) => rows.filter((row) => row.id !== line.id))} aria-label={t("common.remove")}><Trash2 size={14} /></button>
                  </div>
                </div>
                {canWarranty && (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <select
                      value={line.warrantyCover || ""}
                      onChange={(event) => setWarranty(line.id, { warrantyCover: event.target.value as WarrantyCover, warrantyAmount: line.warrantyAmount || 1 })}
                      className="h-8 border border-[#c9c5b9] bg-white px-2 text-[11px] font-semibold uppercase"
                    >
                      <option value="">{t("warranty.no_warranty")}</option>
                      <option value="months">{t("common.months")}</option>
                      <option value="years">{t("common.years")}</option>
                      <option value="custom">{t("warranty.custom_until")}</option>
                    </select>
                    {(line.warrantyCover === "months" || line.warrantyCover === "years") && (
                      <input
                        type="number"
                        min="1"
                        max={line.warrantyCover === "years" ? 10 : 120}
                        value={line.warrantyAmount || 1}
                        onChange={(event) => setWarranty(line.id, { warrantyAmount: Number(event.target.value) })}
                        className="h-8 w-16 border border-[#c9c5b9] bg-white px-2 text-[11px] tabular-nums"
                        aria-label={t("warranty.length_aria")}
                      />
                    )}
                    {line.warrantyCover === "custom" && (
                      <input
                        type="date"
                        value={line.warrantyUntil || ""}
                        onChange={(event) => setWarranty(line.id, { warrantyCover: "custom", warrantyUntil: event.target.value })}
                        className="h-8 border border-[#c9c5b9] bg-white px-2 text-[11px]"
                      />
                    )}
                  </div>
                )}
              </div>
            ))}
            {cart.length === 0 && <p className="text-sm text-[#6f746e]">{isStore ? t("pos.empty_store") : t("pos.empty")}</p>}
          </div>

          {isStore && (
            <label className="mt-4 block text-[10px] font-bold uppercase text-[#6f746e]">
              {t("common.discount")}
              <input
                type="number"
                min="0"
                step="0.01"
                value={discount}
                onChange={(event) => setDiscount(event.target.value)}
                className={`${inputClass} mt-1`}
                placeholder="0.00"
              />
            </label>
          )}

          <div className="mt-4 space-y-1 text-sm">
            {isStore && (
              <div className="flex justify-between text-[#6f746e]">
                <span>{t("common.subtotal")}</span>
                <span className="tabular-nums">{money(subtotal)}</span>
              </div>
            )}
            {isStore && discountAmount > 0 && (
              <div className="flex justify-between text-[#167c73]">
                <span>{t("common.discount")}</span>
                <span className="tabular-nums">-{money(discountAmount)}</span>
              </div>
            )}
            <div className="flex items-baseline justify-between gap-3 pt-1">
              <span className="text-[10px] font-bold uppercase text-[#6f746e]">{t("common.total")}</span>
              <p className="font-display text-3xl font-semibold tabular-nums">{money(total)}</p>
            </div>
          </div>

          <form onSubmit={checkout} className="mt-4 space-y-3">
            {isWholesale && buyer && (
              <div className="border border-[#d7d3c8] bg-[#fbfaf6] p-3 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{buyer.name}</p>
                    <p className="text-xs text-[#6f746e]">{buyer.phone || "No phone"}{buyer.area ? ` · ${buyer.area}` : ""}</p>
                    <p className="mt-1 text-xs">Owes {money(outstanding)}{creditLimit != null ? ` · limit ${money(creditLimit)}` : ""}</p>
                  </div>
                  <button type="button" className="text-[10px] font-bold uppercase text-[#167c73]" onClick={() => { setBuyer(null); setOnCredit(false); }}>Change</button>
                </div>
              </div>
            )}
            {isWholesale && !buyer && (
              <div>
                <input value={buyerQuery} onChange={(event) => setBuyerQuery(event.target.value)} placeholder="Find a credit customer" className={inputClass} />
                {buyerHits.length > 0 && (
                  <div className="mt-1 border border-[#d7d3c8] bg-white">
                    {buyerHits.map((hit) => (
                      <button
                        key={hit.id}
                        type="button"
                        className="block w-full px-3 py-2 text-left text-sm hover:bg-[#fbfaf6]"
                        onClick={() => { setBuyer(hit); setBuyerHits([]); setBuyerQuery(""); }}
                      >
                        <span className="font-semibold">{hit.name}</span>
                        <span className="ml-2 text-xs text-[#6f746e]">{hit.phone}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {!buyer && !isSalesRef && <input name="customer_name" placeholder={t("pos.customer_name")} className={inputClass} />}
            {!buyer && !isSalesRef && <input name="customer_phone" placeholder={t("pos.phone")} className={inputClass} />}
            {isWholesale && (
              <>
                <label className="block text-[10px] font-bold uppercase text-[#6f746e]">
                  Quotation date
                  <input type="date" value={quotationDate} onChange={(event) => setQuotationDate(event.target.value)} className={`${inputClass} mt-1`} />
                </label>
                <label className="block text-[10px] font-bold uppercase text-[#6f746e]">
                  Delivery date
                  <input type="date" value={deliveryDate} onChange={(event) => setDeliveryDate(event.target.value)} className={`${inputClass} mt-1`} />
                </label>
                {!isSalesRef && salesRefs.length > 0 && (
                  <label className="block text-[10px] font-bold uppercase text-[#6f746e]">
                    Sales ref
                    <select value={salesRefId} onChange={(event) => setSalesRefId(event.target.value)} className={`${inputClass} mt-1`}>
                      <option value="">None</option>
                      {salesRefs.map((ref) => <option key={ref.id} value={ref.id}>{ref.name}{ref.phone ? ` · ${ref.phone}` : ""}</option>)}
                    </select>
                  </label>
                )}
              </>
            )}
            {!isSalesRef && <select name="payment_method" className={inputClass} disabled={payLater || onCredit}>
              <option value="cash">{t("method.cash")}</option>
              <option value="card">{t("method.card")}</option>
              <option value="bank_transfer">{t("method.bank_transfer")}</option>
            </select>}
            {isStore && !payLater && !onCredit && !isSalesRef && (
              <label className="block text-[10px] font-bold uppercase text-[#6f746e]">
                {t("pos.cash_received")}
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={tendered}
                  onChange={(event) => setTendered(event.target.value)}
                  className={`${inputClass} mt-1`}
                  placeholder={total > 0 ? String(total) : "0.00"}
                />
              </label>
            )}
            {isStore && changeDue > 0 && (
              <div className="flex justify-between bg-[#167c73]/8 px-3 py-2 text-sm font-semibold text-[#167c73]">
                <span>{t("pos.change")}</span>
                <span className="tabular-nums">{money(changeDue)}</span>
              </div>
            )}
            {isStore && !isWholesale && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={payLater} onChange={(event) => setPayLater(event.target.checked)} className="size-4 accent-[#167c73]" />
                {t("pos.pay_later")}
              </label>
            )}
            {isWholesale && !isSalesRef && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={onCredit} onChange={(event) => setOnCredit(event.target.checked)} className="size-4 accent-[#167c73]" />
                Sell on credit{onCredit ? ` · due in ${terms} days` : ""}
              </label>
            )}
            {isSalesRef && (
              <p className="text-xs text-[#6f746e]">This bill stays a quotation until the company reviews and approves it.</p>
            )}
            {overLimit && (
              <p className="text-xs font-semibold text-[#b84837]">
                This sale goes over the credit limit{isOwner ? ". Tick override to sell anyway." : ". An owner has to override it."}
              </p>
            )}
            {isWholesale && onCredit && isOwner && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={overrideLimit} onChange={(event) => setOverrideLimit(event.target.checked)} className="size-4 accent-[#167c73]" />
                Owner override of the credit limit
              </label>
            )}
            {error && <ErrorMessage message={error} />}
            <button disabled={saving || cart.length === 0} className={`${buttonClass} h-12 w-full text-sm sm:h-8 sm:text-[11px]`}>
              {saving ? t("pos.processing") : isSalesRef ? "Save quotation" : onCredit ? "Sell on credit" : payLater ? t("pos.open_bill") : t("pos.complete_sale")}
            </button>
          </form>
        </Panel>
      </div>
    </AppShell>
  );
}
