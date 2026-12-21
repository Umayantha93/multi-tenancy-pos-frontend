"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { Power, UserPlus } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { ErrorMessage, PageState, Panel, SuccessMessage, buttonClass, inputClass } from "@/components/ui";
import { api, Branch, currentUser } from "@/lib/api";
import { useBusinessProfile } from "@/lib/use-business-profile";
import { FeaturePlanToggles } from "@/components/feature-plan-toggles";

type Feature = { id: number; key: string; name: string; group?: string | null; parent?: string | null; pivot?: { can_access: boolean } };
type Staff = { id: number; name: string; phone?: string | null; email: string; role?: "staff" | "sales_ref"; status: "active" | "inactive"; employee_id?: number | null; home_branch_id?: number | null; home_branch?: { id: number; name: string } | null; employee?: { id: number; name: string } | null; permissions: Feature[] };
type PermissionResponse = { available: Feature[]; permissions: Feature[] };

export default function StaffPage() {
  const wholesale = useBusinessProfile().type === "wholesale";
  const [staff, setStaff] = useState<Staff[] | null>(null);
  const [role, setRole] = useState<"staff" | "sales_ref">("staff");
  const [employees, setEmployees] = useState<Array<{ id: number; name: string }>>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [selected, setSelected] = useState<Staff | null>(null);
  const [available, setAvailable] = useState<Feature[]>([]);
  const [enabled, setEnabled] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  function load() {
    api<Staff[]>("/tenant/staff").then(setStaff).catch((caught) => setError(caught.message));
    api<{ data: Array<{ id: number; name: string }> }>("/employees?active_only=1&per_page=100")
      .then((result) => setEmployees(result.data))
      .catch(() => setEmployees([]));
    api<{ data: Branch[] }>("/branches").then((result) => setBranches(result.data)).catch(() => setBranches([]));
  }

  useEffect(load, []);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = formRef.current;
    if (!formElement) {
      setError("Could not read the form. Refresh the page and try again.");
      return;
    }
    setLoading(true);
    setError("");
    setNotice("");
    const form = new FormData(formElement);
    try {
      const created = await api<{ welcome_email_sent?: boolean }>("/tenant/staff", { method: "POST", body: JSON.stringify(Object.fromEntries(form)) });
      formElement.reset();
      setNotice(created.welcome_email_sent === false
        ? "Staff account created, but the login email could not be sent."
        : "Staff account created. Login details were emailed.");
      load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to add staff.");
    } finally {
      setLoading(false);
    }
  }

  async function edit(user: Staff) {
    setSelected(user);
    setError("");
    try {
      const result = await api<PermissionResponse>(`/tenant/staff/${user.id}/permissions`);
      setAvailable(result.available);
      setEnabled(result.permissions.filter((feature) => feature.pivot?.can_access).map((feature) => feature.key));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load permissions.");
    }
  }

  async function save() {
    if (!selected) return;
    setLoading(true);
    try {
      await api(`/tenant/staff/${selected.id}/permissions`, {
        method: "PUT",
        body: JSON.stringify({
          permissions: Object.fromEntries(available.map((feature) => [feature.key, enabled.includes(feature.key)])),
        }),
      });
      setSelected(null);
      load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save permissions.");
    } finally {
      setLoading(false);
    }
  }

  async function activate(user: Staff) {
    try {
      await api(`/tenant/staff/${user.id}/activate`, { method: "POST" });
      load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to activate staff.");
    }
  }

  async function deactivate(user: Staff) {
    try {
      await api(`/tenant/staff/${user.id}/deactivate`, { method: "POST" });
      load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to deactivate staff.");
    }
  }

  return (
    <AppShell title="Staff access" eyebrow="Owner control">
      <div className="grid gap-5 xl:grid-cols-[1fr_0.55fr]">
        {error && <div className="xl:col-span-2"><ErrorMessage message={error} /></div>}
        {notice && <div className="xl:col-span-2"><SuccessMessage message={notice} /></div>}
        {!staff ? (
          <PageState message="Loading staff access..." />
        ) : (
          <Panel>
            <div className="border-b border-[#d7d3c8] px-5 py-4">
              <h2 className="font-display text-2xl font-semibold uppercase">Team permissions</h2>
              <p className="text-xs text-[#6f746e]">Modules follow your tenant plan. Turning one off hides it from that staff member’s sidebar.</p>
            </div>
            <div className="divide-y divide-[#dedad0]">
              {staff.map((user) => (
                <div key={user.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                  <span className="grid size-10 place-items-center bg-[#e7e4db] font-bold">{user.name.charAt(0)}</span>
                  <div className="min-w-44 flex-1">
                    <strong className="block text-sm">{user.name}</strong>
                    <span className="text-xs text-[#6f746e]">{user.role === "sales_ref" ? "Sales ref · " : ""}{user.email}{user.phone ? ` · ${user.phone}` : ""}{user.employee ? ` · ${user.employee.name}` : ""}{user.home_branch ? ` · ${user.home_branch.name}` : ""}</span>
                  </div>
                  <span className={`px-2 py-1 text-[10px] font-bold uppercase ${user.status === "active" ? "bg-[#167c73]/10 text-[#167c73]" : "bg-[#b84837]/10 text-[#b84837]"}`}>
                    {user.status}
                  </span>
                  <button onClick={() => edit(user)} className="h-8 border border-[#cbc7bc] px-3 text-xs font-semibold hover:bg-[#f5c842]">Permissions</button>
                  {user.status === "active" ? (
                    <button onClick={() => deactivate(user)} title="Deactivate staff" className="grid size-9 place-items-center border border-[#cbc7bc] text-[#b84837]">
                      <Power size={16} />
                    </button>
                  ) : (
                    <button onClick={() => activate(user)} title="Activate staff" className="h-8 border border-[#167c73] px-3 text-xs font-semibold text-[#167c73]">
                      Activate
                    </button>
                  )}
                </div>
              ))}
              {staff.length === 0 && <p className="p-8 text-center text-sm text-[#6f746e]">No staff accounts yet.</p>}
            </div>
          </Panel>
        )}
        <Panel className="h-fit p-5">
          <div className="flex items-center gap-2">
            <UserPlus size={19} className="text-[#167c73]" />
            <h2 className="font-display text-2xl font-semibold uppercase">{role === "sales_ref" ? "Add sales ref" : "Add staff"}</h2>
          </div>
          <form ref={formRef} onSubmit={create} className="mt-5 space-y-4">
            {wholesale && (
              <label className="block text-sm font-semibold">
                Account type
                <select name="role" value={role} onChange={(event) => setRole(event.target.value as "staff" | "sales_ref")} className={`mt-2 ${inputClass}`}>
                  <option value="staff">Staff</option>
                  <option value="sales_ref">Sales ref</option>
                </select>
              </label>
            )}
            <label className="block text-sm font-semibold">Name<input required name="name" className={`mt-2 ${inputClass}`} /></label>
            {role === "sales_ref" && <label className="block text-sm font-semibold">Phone<input required name="phone" className={`mt-2 ${inputClass}`} /></label>}
            <label className="block text-sm font-semibold">Email<input required name="email" type="email" className={`mt-2 ${inputClass}`} /></label>
            <label className="block text-sm font-semibold">Temporary password<input required name="password" type="password" minLength={8} className={`mt-2 ${inputClass}`} /></label>
            <label className="block text-sm font-semibold">
              Link to team member
              <select name="employee_id" className={`mt-2 ${inputClass}`} defaultValue="">
                <option value="">Not linked</option>
                {employees.map((employee) => (
                  <option key={employee.id} value={employee.id}>{employee.name}</option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-semibold">
              Home shop
              <select name="home_branch_id" className={`mt-2 ${inputClass}`} defaultValue="">
                <option value="">Default Main</option>
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>{branch.name}</option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-semibold">
              Access preset
              <select name="preset" className={`mt-2 ${inputClass}`} defaultValue="shop_floor">
                <option value="shop_floor">Billing + inventory (shop floor)</option>
                <option value="custom">Custom — set permissions after create</option>
              </select>
            </label>
            <p className="text-xs text-[#6f746e]">Shop floor can bill, restock, edit own details, apply for leave, and view own shifts. You approve leave.</p>
            <button disabled={loading} className={`${buttonClass} w-full`}>{loading ? "Creating..." : role === "sales_ref" ? "Create sales ref" : "Create staff account"}</button>
          </form>
        </Panel>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4">
          <Panel className="max-h-[90vh] w-full max-w-2xl overflow-y-auto p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase text-[#167c73]">Effective access</p>
                <h2 className="font-display text-3xl font-semibold uppercase">{selected.name}</h2>
                <p className="mt-1 text-sm text-[#6f746e]">Off hides that module. Edit inventory stays off until you turn it on for this person.</p>
              </div>
              <button onClick={() => setSelected(null)} className="text-sm text-[#6f746e]">Close</button>
            </div>
            <div className="mt-6">
              <FeaturePlanToggles
                features={available}
                enabled={enabled}
                garageAdmit={currentUser()?.tenant?.business_type === "garage" || currentUser()?.tenant?.business_type === "ac_service"}
                onChange={setEnabled}
              />
            </div>
            <button onClick={save} disabled={loading} className={`${buttonClass} mt-6 w-full`}>
              {loading ? "Saving..." : "Save permissions"}
            </button>
          </Panel>
        </div>
      )}
    </AppShell>
  );
}
