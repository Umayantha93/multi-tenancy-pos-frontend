"use client";

import { FormEvent, useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { AddressField } from "@/components/address-field";
import { ErrorMessage, PageState, Panel, PasswordInput, SuccessMessage, buttonClass, inputClass } from "@/components/ui";
import { HalfToggle, writeHalfView } from "@/components/half-toggle";
import { api, currentFeatures, currentUser, mediaUrl, storeSession, User } from "@/lib/api";

export default function ProfilePage() {
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [lockingBills, setLockingBills] = useState(false);
  const [billPrefix, setBillPrefix] = useState("");
  const [halfView, setHalfView] = useState(false);
  const [savingHalf, setSavingHalf] = useState(false);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [features, setFeatures] = useState<string[]>([]);
  const [showBillSignatures, setShowBillSignatures] = useState(false);
  const [showAdvancePayment, setShowAdvancePayment] = useState(false);
  const [showBankDetails, setShowBankDetails] = useState(false);

  useEffect(() => {
    setUser(currentUser());
    setFeatures(currentFeatures());
    setShowBillSignatures(Boolean(currentUser()?.tenant?.show_bill_signatures));
    setShowAdvancePayment(Boolean(currentUser()?.tenant?.show_advance_payment));
    setShowBankDetails(Boolean(currentUser()?.tenant?.show_bank_details));
    api<{ user: User; features?: string[] }>("/user").then((result) => {
      setUser(result.user);
      setBillPrefix(result.user.tenant?.bill_prefix ?? "");
      setHalfView(Boolean(result.user.tenant?.half_view));
      setShowBillSignatures(Boolean(result.user.tenant?.show_bill_signatures));
      setShowAdvancePayment(Boolean(result.user.tenant?.show_advance_payment));
      setShowBankDetails(Boolean(result.user.tenant?.show_bank_details));
      if (result.features) setFeatures(result.features);
    }).catch((caught) => setError(caught.message));
  }, []);

  const isOwner = user?.role === "business_owner";
  const tenant = user?.tenant;
  const isClothing = tenant?.business_type === "clothing";
  const canShortBills = tenant?.business_type === "garage" || tenant?.business_type === "paint" || isClothing;
  const billLocked = Boolean(tenant?.bill_number_locked || tenant?.bill_number_locked_at);
  const billsFrozen = isClothing && halfView;
  const previewPrefix = (billPrefix || tenant?.bill_prefix || "BILL").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12) || "BILL";
  const shopCode = String(tenant?.id ?? 0).padStart(2, "0");
  const previewNext = `${previewPrefix}-${shopCode}-${String((Number(tenant?.bill_sequence) || 0) + 1).padStart(4, "0")}`;

  async function saveBusiness(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    const formData = new FormData(event.currentTarget);
    if (canShortBills && !billLocked && !billsFrozen) {
      formData.set("bill_prefix", billPrefix);
    }
    if (features.includes("bill_signatures")) {
      formData.set("show_bill_signatures", showBillSignatures ? "1" : "0");
    }
    if (features.includes("advance_payment")) {
      formData.set("show_advance_payment", showAdvancePayment ? "1" : "0");
    }
    if (features.includes("bank_details")) {
      formData.set("show_bank_details", showBankDetails ? "1" : "0");
    }
    try {
      const updated = await api<NonNullable<User["tenant"]>>("/tenant/profile", { method: "POST", body: formData });
      const next = { ...user!, tenant: { ...tenant!, ...updated } };
      setUser(next);
      setBillPrefix(updated.bill_prefix ?? "");
      setShowBillSignatures(Boolean(updated.show_bill_signatures));
      setShowAdvancePayment(Boolean(updated.show_advance_payment));
      setShowBankDetails(Boolean(updated.show_bank_details));
      const token = localStorage.getItem("garage_token");
      if (token) storeSession(token, next, currentFeatures());
      setNotice("Shop details saved.");
      setLogoPreview(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save shop details.");
    } finally {
      setSaving(false);
    }
  }

  async function saveHalf(next: boolean) {
    setSavingHalf(true);
    setError("");
    setNotice("");
    const formData = new FormData();
    formData.set("half_view", next ? "1" : "0");
    try {
      const updated = await api<NonNullable<User["tenant"]>>("/tenant/profile", { method: "POST", body: formData });
      const nextUser = { ...user!, tenant: { ...tenant!, ...updated } };
      setUser(nextUser);
      setHalfView(Boolean(updated.half_view));
      const token = localStorage.getItem("garage_token");
      if (token) storeSession(token, nextUser, currentFeatures());
      writeHalfView(Boolean(updated.half_view));
      setNotice(next ? "Color is on." : "Color is off.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save Color.");
    } finally {
      setSavingHalf(false);
    }
  }

  async function lockBillNumbers() {
    if (!canShortBills || billLocked || billsFrozen) return;
    const prefix = billPrefix.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
    if (!prefix) {
      setError("Enter a short bill prefix before locking.");
      return;
    }
    if (!window.confirm(`Lock bill numbers as ${prefix}-0001, ${prefix}-0002, …? You cannot change this again without super-admin.`)) {
      return;
    }
    setLockingBills(true);
    setError("");
    setNotice("");
    const formData = new FormData();
    formData.set("bill_prefix", prefix);
    formData.set("lock_bill_numbers", "1");
    try {
      const updated = await api<NonNullable<User["tenant"]>>("/tenant/profile", { method: "POST", body: formData });
      const next = { ...user!, tenant: { ...tenant!, ...updated } };
      setUser(next);
      setBillPrefix(updated.bill_prefix ?? prefix);
      const token = localStorage.getItem("garage_token");
      if (token) storeSession(token, next, currentFeatures());
      setNotice(`Bill numbers locked. Next bill: ${updated.next_bill_number ?? `${prefix}-${String(tenant?.id ?? 0).padStart(2, "0")}-0001`}.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not lock bill numbers.");
    } finally {
      setLockingBills(false);
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }
    setSavingPassword(true);
    try {
      await api("/me/password", {
        method: "PUT",
        body: JSON.stringify({
          current_password: currentPassword,
          password: newPassword,
          password_confirmation: confirmPassword,
        }),
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setNotice("Password updated.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not change the password.");
    } finally {
      setSavingPassword(false);
    }
  }

  async function saveMe(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    const data = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const updated = await api<User>("/me", { method: "PUT", body: JSON.stringify({ name: data.name, phone: data.phone || null }) });
      setUser((current) => current ? { ...current, ...updated, tenant: current.tenant } : updated);
      setNotice("Your details were saved.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save your details.");
    } finally {
      setSaving(false);
    }
  }

  if (!user) {
    return <AppShell title="Profile"><PageState message="Loading..." /></AppShell>;
  }

  const logo = logoPreview || mediaUrl(tenant?.logo_url || tenant?.logo);

  return (
    <AppShell title={isOwner ? "Shop details" : "My details"} eyebrow={isOwner ? "Your business identity" : "Your staff profile"}>
      {error && <div className="mb-5"><ErrorMessage message={error} /></div>}
      {notice && <div className="mb-5"><SuccessMessage message={notice} /></div>}

      {isOwner && tenant ? (
        <Panel className="max-w-2xl p-5">
          <form onSubmit={saveBusiness} className="grid gap-4">
            <label className="text-xs font-bold uppercase">
              Business name
              <input name="business_name" defaultValue={tenant.business_name} required className={`${inputClass} mt-2`} />
            </label>
            <label className="text-xs font-bold uppercase">
              Owner name
              <input name="owner_name" defaultValue={user.name} className={`${inputClass} mt-2`} />
            </label>
            <label className="text-xs font-bold uppercase">
              Owner phone
              <input name="owner_phone" defaultValue={tenant.owner_phone ?? ""} className={`${inputClass} mt-2`} />
            </label>
            <label className="text-xs font-bold uppercase">
              Contact email
              <input name="contact_email" type="email" defaultValue={tenant.contact_email ?? tenant.owner_email ?? ""} className={`${inputClass} mt-2`} />
            </label>
            <AddressField name="address" defaultValue={tenant.address ?? ""} />
            <label className="text-xs font-bold uppercase">
              Logo
              <input
                name="logo"
                type="file"
                accept="image/*"
                className="mt-2 block w-full border border-[#c9c5b9] bg-white p-3 text-sm"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  setLogoPreview(file ? URL.createObjectURL(file) : null);
                }}
              />
            </label>
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt="" className="h-20 w-20 object-contain border border-[#d7d3c8] bg-white p-1" />
            ) : null}
            {isClothing && (
              <div className="flex items-center justify-between gap-4 border border-[#d7d3c8] bg-[#fbfaf6] p-4">
                <p className="text-xs font-bold uppercase">Color</p>
                <HalfToggle on={halfView} onChange={(next) => void saveHalf(next)} tone="light" />
                {savingHalf ? <span className="text-xs text-[#6f746e]">Saving...</span> : null}
              </div>
            )}
            {canShortBills && (
              <div className="border border-[#d7d3c8] bg-[#fbfaf6] p-4">
                <p className="text-xs font-bold uppercase">Bill numbers</p>
                <p className="mt-1 text-sm text-[#6f746e]">
                  Short numbers like {previewNext}. Prefix can match another shop — your tenant id sits in the middle so numbers stay unique. After you confirm, only super-admin can unlock.
                </p>
                <label className="mt-3 block text-xs font-bold uppercase">
                  Prefix
                  <input
                    value={billPrefix}
                    onChange={(event) => setBillPrefix(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12))}
                    disabled={billLocked || billsFrozen || saving || lockingBills}
                    placeholder="e.g. B06"
                    className={`${inputClass} mt-2 font-normal normal-case disabled:bg-[#eeece5]`}
                  />
                </label>
                <p className="mt-2 text-sm">
                  Next bill: <strong className="tabular-nums">{billLocked ? (tenant?.next_bill_number ?? previewNext) : previewNext}</strong>
                  {billLocked ? " · locked" : ""}
                  {billsFrozen ? " · unchanged while Color is on" : ""}
                </p>
                {!billLocked && !billsFrozen && (
                  <button
                    type="button"
                    disabled={lockingBills || saving || !billPrefix}
                    onClick={() => void lockBillNumbers()}
                    className={`${buttonClass} mt-3`}
                  >
                    {lockingBills ? "Locking..." : "Confirm & lock bill numbers"}
                  </button>
                )}
              </div>
            )}
            {(features.includes("bill_signatures") || features.includes("advance_payment") || features.includes("bank_details")) && (
              <div className="grid gap-4 border border-[#d7d3c8] bg-[#fbfaf6] p-4">
                <p className="text-xs font-bold uppercase">Print on the full bill</p>
                <p className="text-sm text-[#6f746e]">Leave a box unchecked to hide that block. New shops start unchecked.</p>
                {features.includes("bill_signatures") && (
                  <label className="flex items-center gap-3 text-sm font-semibold">
                    <input
                      type="checkbox"
                      name="show_bill_signatures"
                      checked={showBillSignatures}
                      onChange={(event) => setShowBillSignatures(event.target.checked)}
                      className="size-4 accent-[#167c73]"
                    />
                    Bill signatures
                  </label>
                )}
                {features.includes("advance_payment") && (
                  <div className="grid gap-3">
                    <label className="flex items-center gap-3 text-sm font-semibold">
                      <input
                        type="checkbox"
                        name="show_advance_payment"
                        checked={showAdvancePayment}
                        onChange={(event) => setShowAdvancePayment(event.target.checked)}
                        className="size-4 accent-[#167c73]"
                      />
                      Advance payment
                    </label>
                    <label className="text-xs font-bold uppercase">
                      Advance payment (%)
                      <input
                        name="advance_payment_percent"
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        defaultValue={tenant.advance_payment_percent ?? ""}
                        placeholder="e.g. 30"
                        className={`${inputClass} mt-2 font-normal normal-case`}
                      />
                      <span className="mt-1 block text-[11px] font-normal normal-case text-[#6f746e]">Printed on the full bill when Advance payment is checked. Leave blank to skip the advance note.</span>
                    </label>
                  </div>
                )}
                {features.includes("bank_details") && (
                  <div className="grid gap-3">
                    <label className="flex items-center gap-3 text-sm font-semibold">
                      <input
                        type="checkbox"
                        name="show_bank_details"
                        checked={showBankDetails}
                        onChange={(event) => setShowBankDetails(event.target.checked)}
                        className="size-4 accent-[#167c73]"
                      />
                      Bank details
                    </label>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="text-xs font-bold uppercase">
                        Bank
                        <input name="bank_name" defaultValue={tenant.bank_name ?? ""} className={`${inputClass} mt-2 font-normal normal-case`} />
                      </label>
                      <label className="text-xs font-bold uppercase">
                        Branch
                        <input name="bank_branch" defaultValue={tenant.bank_branch ?? ""} className={`${inputClass} mt-2 font-normal normal-case`} />
                      </label>
                      <label className="text-xs font-bold uppercase">
                        Account name
                        <input name="bank_account_name" defaultValue={tenant.bank_account_name ?? ""} className={`${inputClass} mt-2 font-normal normal-case`} />
                      </label>
                      <label className="text-xs font-bold uppercase">
                        Account number
                        <input name="bank_account_number" defaultValue={tenant.bank_account_number ?? ""} className={`${inputClass} mt-2 font-normal normal-case`} />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            )}
            <button disabled={saving} className={buttonClass}>{saving ? "Saving..." : "Save shop details"}</button>
          </form>
        </Panel>
      ) : (
        <Panel className="max-w-xl p-5">
          {!user.employee_id && (
            <p className="mb-4 text-sm text-[#9a5b12]">This login is not linked to a team member yet. Ask the owner to link your staff account on Staff access.</p>
          )}
          <form onSubmit={saveMe} className="grid gap-4">
            <label className="text-xs font-bold uppercase">
              Name
              <input name="name" defaultValue={user.name} required className={`${inputClass} mt-2`} />
            </label>
            <label className="text-xs font-bold uppercase">
              Email
              <input value={user.email} readOnly className={`${inputClass} mt-2 bg-[#eeece5]`} />
            </label>
            <label className="text-xs font-bold uppercase">
              Phone
              <input name="phone" defaultValue={user.employee?.phone ?? ""} className={`${inputClass} mt-2`} />
            </label>
            <button disabled={saving} className={buttonClass}>{saving ? "Saving..." : "Save my details"}</button>
          </form>
        </Panel>
      )}

      <Panel className="mt-5 max-w-xl p-5">
        <form onSubmit={changePassword} className="grid gap-4">
          <div>
            <p className="text-xs font-bold uppercase">Change password</p>
            <p className="mt-1 text-sm text-[#6f746e]">Use your current password, then choose a new one with at least 8 characters.</p>
          </div>
          <label className="text-xs font-bold uppercase">
            Current password
            <PasswordInput
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              required
              autoComplete="current-password"
              className={`${inputClass} mt-2 font-normal normal-case`}
            />
          </label>
          <label className="text-xs font-bold uppercase">
            New password
            <PasswordInput
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
              className={`${inputClass} mt-2 font-normal normal-case`}
            />
          </label>
          <label className="text-xs font-bold uppercase">
            Confirm new password
            <PasswordInput
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
              className={`${inputClass} mt-2 font-normal normal-case`}
            />
          </label>
          <button disabled={savingPassword} className={buttonClass}>{savingPassword ? "Saving..." : "Change password"}</button>
        </form>
      </Panel>
    </AppShell>
  );
}
