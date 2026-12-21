"use client";

import { money, type Tenant } from "@/lib/api";
import { useT } from "@/lib/locale";

export function BillPrintClose({
  tenant,
  showSignatures,
  showAdvancePayment,
  showBank,
  total,
  labelPrefix = "bill",
}: {
  tenant: Tenant | null | undefined;
  showSignatures: boolean;
  showAdvancePayment: boolean;
  showBank: boolean;
  total: number | null;
  labelPrefix?: "bill" | "print";
}) {
  const t = useT();
  const percent = tenant?.advance_payment_percent == null || tenant.advance_payment_percent === ""
    ? null
    : Number(tenant.advance_payment_percent);
  const showAdvance = showAdvancePayment && percent != null && Number.isFinite(percent) && percent > 0;
  const bankRows = [
    [t(`${labelPrefix}.bank_name`), tenant?.bank_name],
    [t(`${labelPrefix}.bank_branch`), tenant?.bank_branch],
    [t(`${labelPrefix}.bank_account_name`), tenant?.bank_account_name],
    [t(`${labelPrefix}.bank_account_number`), tenant?.bank_account_number],
  ].filter((row): row is [string, string] => Boolean(row[1]?.trim()));
  const showBankBlock = showBank && bankRows.length > 0;

  if (!showAdvance && !showSignatures && !showBankBlock) return null;

  const advanceAmount = showAdvance && total != null ? Math.round(total * (percent ?? 0)) / 100 : null;
  const businessName = tenant?.business_name?.trim() || "";

  return (
    <div className="bill-print-close space-y-5 border-t border-[#e2ddd0] px-4 py-5 text-sm print:px-0">
      {showAdvance && (
        <p className="font-semibold">
          {advanceAmount == null
            ? t(`${labelPrefix}.advance_note_percent`, { percent: String(percent) })
            : t(`${labelPrefix}.advance_note`, { percent: String(percent), amount: money(advanceAmount) })}
        </p>
      )}
      {showSignatures && (
        <div className="grid grid-cols-2 gap-8 pt-6">
          <div>
            <div className="h-12 border-b border-[#20221f]" />
            <p className="mt-2 text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">{t(`${labelPrefix}.customer_signature`)}</p>
          </div>
          <div>
            <div className="h-12 border-b border-[#20221f]" />
            <p className="mt-2 text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">{businessName}</p>
          </div>
        </div>
      )}
      {showBankBlock && (
        <div className="border-t border-[#e2ddd0] pt-4">
          <p className="text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">{t(`${labelPrefix}.bank_details`)}</p>
          <dl className="mt-2 grid gap-1 sm:grid-cols-2">
            {bankRows.map(([label, value]) => (
              <div key={label} className="flex gap-2">
                <dt className="text-[#6f746e]">{label}</dt>
                <dd className="font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  );
}
