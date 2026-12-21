"use client";

import { inputClass } from "@/components/ui";

export type CustomerKyc = {
  company_name?: string | null;
  business_registration_no?: string | null;
  business_type?: string | null;
  establishment_since?: string | null;
  office_address?: string | null;
  telephone?: string | null;
  mobile?: string | null;
  email?: string | null;
  fax?: string | null;
  owners?: Array<{ name?: string | null; nic?: string | null }>;
  manager_name?: string | null;
  manager_designation?: string | null;
  bank_name?: string | null;
  bank_branch?: string | null;
  account_no?: string | null;
  documents?: { brc?: boolean; vat?: boolean; nic?: boolean; forms?: boolean };
  total_potential?: string | number | null;
  average_sale_value?: string | number | null;
};

export function kycFromForm(form: FormData): CustomerKyc {
  return {
    company_name: String(form.get("kyc_company_name") || "") || null,
    business_registration_no: String(form.get("kyc_br_no") || "") || null,
    business_type: String(form.get("kyc_business_type") || "") || null,
    establishment_since: String(form.get("kyc_since") || "") || null,
    office_address: String(form.get("kyc_office_address") || "") || null,
    telephone: String(form.get("kyc_telephone") || "") || null,
    mobile: String(form.get("kyc_mobile") || "") || null,
    email: String(form.get("kyc_email") || "") || null,
    fax: String(form.get("kyc_fax") || "") || null,
    owners: [1, 2, 3].map((n) => ({
      name: String(form.get(`kyc_owner_${n}`) || "") || null,
      nic: String(form.get(`kyc_nic_${n}`) || "") || null,
    })),
    manager_name: String(form.get("kyc_manager") || "") || null,
    manager_designation: String(form.get("kyc_designation") || "") || null,
    bank_name: String(form.get("kyc_bank") || "") || null,
    bank_branch: String(form.get("kyc_bank_branch") || "") || null,
    account_no: String(form.get("kyc_account") || "") || null,
    documents: {
      brc: form.get("kyc_doc_brc") === "on",
      vat: form.get("kyc_doc_vat") === "on",
      nic: form.get("kyc_doc_nic") === "on",
      forms: form.get("kyc_doc_forms") === "on",
    },
    total_potential: String(form.get("kyc_potential") || "") || null,
    average_sale_value: String(form.get("kyc_average") || "") || null,
  };
}

export function CustomerKycFields({ kyc }: { kyc?: CustomerKyc | null }) {
  const owners = kyc?.owners ?? [];
  return (
    <details className="sm:col-span-2 border border-[#d7d3c8] bg-[#fbfaf6] p-3">
      <summary className="cursor-pointer text-xs font-bold uppercase">Company, owner, bank and document details (optional)</summary>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <p className="sm:col-span-2 text-[10px] font-bold uppercase text-[#167c73]">Company details</p>
        <label className="text-xs font-bold uppercase">Company name<input name="kyc_company_name" defaultValue={kyc?.company_name ?? ""} className={`${inputClass} mt-2`} /></label>
        <label className="text-xs font-bold uppercase">Business registration no<input name="kyc_br_no" defaultValue={kyc?.business_registration_no ?? ""} className={`${inputClass} mt-2`} /></label>
        <label className="text-xs font-bold uppercase">Type of business
          <select name="kyc_business_type" defaultValue={kyc?.business_type ?? ""} className={`${inputClass} mt-2`}>
            <option value="">Not set</option>
            <option value="sole">Sole proprietorship</option>
            <option value="partnership">Partnership</option>
            <option value="limited">Limited liability companies</option>
          </select>
        </label>
        <label className="text-xs font-bold uppercase">Establishment since<input name="kyc_since" defaultValue={kyc?.establishment_since ?? ""} className={`${inputClass} mt-2`} /></label>
        <label className="text-xs font-bold uppercase sm:col-span-2">Office address<input name="kyc_office_address" defaultValue={kyc?.office_address ?? ""} className={`${inputClass} mt-2`} /></label>
        <label className="text-xs font-bold uppercase">Telephone<input name="kyc_telephone" defaultValue={kyc?.telephone ?? ""} className={`${inputClass} mt-2`} /></label>
        <label className="text-xs font-bold uppercase">Mobile<input name="kyc_mobile" defaultValue={kyc?.mobile ?? ""} className={`${inputClass} mt-2`} /></label>
        <label className="text-xs font-bold uppercase">Email<input name="kyc_email" defaultValue={kyc?.email ?? ""} className={`${inputClass} mt-2`} /></label>
        <label className="text-xs font-bold uppercase">Fax<input name="kyc_fax" defaultValue={kyc?.fax ?? ""} className={`${inputClass} mt-2`} /></label>
        <p className="sm:col-span-2 text-[10px] font-bold uppercase text-[#167c73]">Owner / partner details</p>
        {[1, 2, 3].map((n) => (
          <div key={n} className="contents">
            <label className="text-xs font-bold uppercase">Owner / partner {n}<input name={`kyc_owner_${n}`} defaultValue={owners[n - 1]?.name ?? ""} className={`${inputClass} mt-2`} /></label>
            <label className="text-xs font-bold uppercase">NIC no.<input name={`kyc_nic_${n}`} defaultValue={owners[n - 1]?.nic ?? ""} className={`${inputClass} mt-2`} /></label>
          </div>
        ))}
        <p className="sm:col-span-2 text-[10px] font-bold uppercase text-[#167c73]">Manager / assistant</p>
        <label className="text-xs font-bold uppercase">Name<input name="kyc_manager" defaultValue={kyc?.manager_name ?? ""} className={`${inputClass} mt-2`} /></label>
        <label className="text-xs font-bold uppercase">Designation<input name="kyc_designation" defaultValue={kyc?.manager_designation ?? ""} className={`${inputClass} mt-2`} /></label>
        <p className="sm:col-span-2 text-[10px] font-bold uppercase text-[#167c73]">Bank details</p>
        <label className="text-xs font-bold uppercase">Bank name<input name="kyc_bank" defaultValue={kyc?.bank_name ?? ""} className={`${inputClass} mt-2`} /></label>
        <label className="text-xs font-bold uppercase">Branch<input name="kyc_bank_branch" defaultValue={kyc?.bank_branch ?? ""} className={`${inputClass} mt-2`} /></label>
        <label className="text-xs font-bold uppercase sm:col-span-2">Account no<input name="kyc_account" defaultValue={kyc?.account_no ?? ""} className={`${inputClass} mt-2`} /></label>
        <p className="sm:col-span-2 text-[10px] font-bold uppercase text-[#167c73]">Supporting documents attached</p>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="kyc_doc_brc" defaultChecked={Boolean(kyc?.documents?.brc)} className="size-4 accent-[#167c73]" /> Business registration certificate</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="kyc_doc_vat" defaultChecked={Boolean(kyc?.documents?.vat)} className="size-4 accent-[#167c73]" /> VAT certificate</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="kyc_doc_nic" defaultChecked={Boolean(kyc?.documents?.nic)} className="size-4 accent-[#167c73]" /> Copy of NIC</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="kyc_doc_forms" defaultChecked={Boolean(kyc?.documents?.forms)} className="size-4 accent-[#167c73]" /> Latest Form 1/5 and Form 20</label>
        <p className="sm:col-span-2 text-[10px] font-bold uppercase text-[#167c73]">Financial information</p>
        <label className="text-xs font-bold uppercase">Total potential in trade (Rs.)<input name="kyc_potential" type="number" min="0" step="0.01" defaultValue={kyc?.total_potential ?? ""} className={`${inputClass} mt-2`} /></label>
        <label className="text-xs font-bold uppercase">Average sale value (Rs.)<input name="kyc_average" type="number" min="0" step="0.01" defaultValue={kyc?.average_sale_value ?? ""} className={`${inputClass} mt-2`} /></label>
      </div>
    </details>
  );
}
