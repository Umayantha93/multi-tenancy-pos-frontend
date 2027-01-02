"use client";

import { money } from "@/lib/api";

export const DELIVERY_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export type DeliveryTripRow = {
  order_id: number;
  order_number: string;
  date?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  start_meter?: number | null;
  end_meter?: number | null;
  mileage: number;
  locations: string;
  night_shift: number;
  driver_pay: number;
  labor: number;
  ot: number;
  other: number;
  amount: number;
};

export type DeliveryBillHeader = {
  business_name?: string | null;
  proprietor?: string | null;
  address?: string | null;
  phones?: string[];
  logo_url?: string | null;
  year: number;
  month: number;
  customer_name?: string | null;
  supervisor?: string | null;
  drivers?: string[];
  vehicle_type?: string | null;
  vehicle_no?: string | null;
  invoice_no?: string | null;
};

export type DeliveryVehicleSheet = {
  lorry_id: number;
  plate: string;
  body?: string | null;
  drivers?: string[];
  rows: DeliveryTripRow[];
  totals: {
    trips: number;
    days: number;
    km: number;
    night_shift: number;
    driver_pay: number;
    labor: number;
    ot: number;
    other: number;
    amount: number;
  };
};

export type DeliveryMonthSheetData = {
  customer: { id: number; name: string; phone?: string | null; address?: string | null };
  year: number;
  month: number;
  vehicles: DeliveryVehicleSheet[];
  totals: DeliveryVehicleSheet["totals"];
  header?: DeliveryBillHeader;
};

function FillLine({ label, value }: { label: string; value?: string | null }) {
  return (
    <p className="flex min-w-0 items-end gap-1 text-[12px] leading-5 print:text-[10px]">
      <span className="shrink-0 font-semibold">{label}</span>
      <span className="min-h-5 min-w-0 flex-1 border-b border-dotted border-[#20221f] px-1">{value?.trim() ? value : "\u00a0"}</span>
    </p>
  );
}

export function DeliveryBillLetterhead({
  header,
  logoUrl,
}: {
  header: DeliveryBillHeader;
  logoUrl?: string | null;
}) {
  const drivers = [...(header.drivers ?? [])];
  while (drivers.length < 2) drivers.push("");
  const phones = (header.phones ?? []).filter(Boolean).join(" / ");
  const monthLabel = `${DELIVERY_MONTHS[(header.month || 1) - 1]} ${header.year}`;
  const vehicleType = header.vehicle_type
    ? header.vehicle_type.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
    : "";

  return (
    <div className="bill-letterhead delivery-bill-letterhead border-b border-[#e2ded4] pb-3">
      <div className="flex items-start gap-3">
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logoUrl} alt="" className="bill-logo h-14 w-14 shrink-0 object-contain print:h-12 print:w-12" />
        ) : (
          <span className="grid h-14 w-14 shrink-0 place-items-center border border-dashed border-[#c9c5b9] text-[9px] uppercase text-[#6f746e] print:h-12 print:w-12">Logo</span>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h2 className="font-display text-2xl font-semibold uppercase leading-none print:text-xl">{header.business_name || "\u00a0"}</h2>
            <p className="text-sm font-semibold print:text-[11px]">TEL: {phones || "........................"}</p>
          </div>
          <p className="mt-1 text-sm font-semibold print:text-[11px]">Month: {monthLabel}</p>
        </div>
      </div>
      <div className="mt-3 grid gap-x-8 gap-y-1 sm:grid-cols-2">
        <div className="space-y-1">
          <FillLine label="Name :" value={header.customer_name} />
          {drivers.map((driver, index) => (
            <FillLine key={`driver-${index}`} label="Driver Name :" value={driver} />
          ))}
          <FillLine label="Vehicle No :" value={header.vehicle_no} />
        </div>
        <div className="space-y-1">
          <FillLine label="Supervisor :" value={header.supervisor} />
          <FillLine label="Vehicle Type :" value={vehicleType} />
          <FillLine label="Invoice No :" value={header.invoice_no} />
          <FillLine label="Proprietor :" value={header.proprietor} />
          <FillLine label="Address :" value={header.address} />
        </div>
      </div>
    </div>
  );
}

export function DeliveryMonthSheetView({
  sheet,
  showVehicleTitle = true,
  showMonthTotal = true,
}: {
  sheet: DeliveryMonthSheetData;
  showVehicleTitle?: boolean;
  showMonthTotal?: boolean;
}) {
  return (
    <div className="space-y-4">
      {sheet.vehicles.length === 0 && (
        <p className="border border-[#e2ded4] bg-white p-4 text-sm text-[#6f746e]">No completed trips for this company in this month.</p>
      )}

      {sheet.vehicles.map((vehicle) => (
        <section key={vehicle.lorry_id} className={showVehicleTitle ? "border border-[#d7d3c8] bg-white" : ""}>
          {showVehicleTitle && (
            <div className="border-b border-[#e2ded4] px-3 py-2">
              <h3 className="font-display text-xl font-semibold uppercase">{vehicle.plate}</h3>
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="delivery-trip-table w-full min-w-[1120px] border-collapse text-sm">
              <thead className="bg-[#eeece5] text-[10px] uppercase text-[#6f746e]">
                <tr>
                  <th className="px-2 py-2 text-left">Date</th>
                  <th className="px-2 py-2 text-left">Start time</th>
                  <th className="px-2 py-2 text-left">End time</th>
                  <th className="px-2 py-2 text-right">Start meter</th>
                  <th className="px-2 py-2 text-right">End meter</th>
                  <th className="px-2 py-2 text-right">Mileage</th>
                  <th className="px-2 py-2 text-left">Locations</th>
                  <th className="px-2 py-2 text-right">Night shift</th>
                  <th className="px-2 py-2 text-right">Driver pay</th>
                  <th className="px-2 py-2 text-right">Labor</th>
                  <th className="px-2 py-2 text-right">OT</th>
                  <th className="px-2 py-2 text-right">Other</th>
                </tr>
              </thead>
              <tbody>
                {vehicle.rows.map((row) => (
                  <tr key={`${row.order_id}-${row.date}-${row.start_time}`} className="border-t border-[#e2ded4]">
                    <td className="px-2 py-2">{row.date ?? "—"}</td>
                    <td className="px-2 py-2">{row.start_time ?? "—"}</td>
                    <td className="px-2 py-2">{row.end_time ?? "—"}</td>
                    <td className="px-2 py-2 text-right">{row.start_meter ?? "—"}</td>
                    <td className="px-2 py-2 text-right">{row.end_meter ?? "—"}</td>
                    <td className="px-2 py-2 text-right">{row.mileage}</td>
                    <td className="px-2 py-2">{row.locations}</td>
                    <td className="px-2 py-2 text-right">{money(row.night_shift)}</td>
                    <td className="px-2 py-2 text-right">{money(row.driver_pay)}</td>
                    <td className="px-2 py-2 text-right">{money(row.labor)}</td>
                    <td className="px-2 py-2 text-right">{money(row.ot)}</td>
                    <td className="px-2 py-2 text-right">{money(row.other)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="grid gap-2 border-t border-[#e2ded4] px-3 py-3 text-sm sm:grid-cols-4">
            <p>Days {vehicle.totals.days}</p>
            <p>Kilometers {vehicle.totals.km}</p>
            <p>OT {money(vehicle.totals.ot)}</p>
            <p>Labor {money(vehicle.totals.labor)}</p>
            <p>Night {money(vehicle.totals.night_shift)}</p>
            <p>Driver pay {money(vehicle.totals.driver_pay)}</p>
            <p>Other {money(vehicle.totals.other)}</p>
            <p className="font-semibold">Total {money(vehicle.totals.amount)}</p>
          </div>
        </section>
      ))}

      {showMonthTotal && sheet.vehicles.length > 0 && (
        <section className="border border-[#d7d3c8] bg-white p-4">
          <p className="text-[10px] font-bold uppercase tracking-wide text-[#6f746e]">Month total</p>
          <div className="mt-2 grid gap-2 text-sm sm:grid-cols-4">
            <p>Days {sheet.totals.days}</p>
            <p>Kilometers {sheet.totals.km}</p>
            <p>OT {money(sheet.totals.ot)}</p>
            <p>Labor {money(sheet.totals.labor)}</p>
            <p>Night {money(sheet.totals.night_shift)}</p>
            <p>Driver pay {money(sheet.totals.driver_pay)}</p>
            <p>Other {money(sheet.totals.other)}</p>
            <p className="font-semibold">Total {money(sheet.totals.amount)}</p>
          </div>
        </section>
      )}
    </div>
  );
}
