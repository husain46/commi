// Audit log (filled by database triggers, migration 008): types + plain-English lines.
// Safe to import from server and client.

import { countryInfo, statusLabel, type LeadStatus } from "./leads";
import { formatMoney } from "./money";
import { TARGET_FIELDS, WEEKDAYS } from "./targets";

export type AuditAction =
  | "lead_created"
  | "lead_edited"
  | "stage_changed"
  | "lead_deleted"
  | "payment_added"
  | "payment_paid"
  | "targets_changed";

export type AuditEntry = {
  id: string;
  created_at: string;
  entity: "lead" | "payment" | "settings";
  entity_id: string | null;
  action: AuditAction;
  label: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
};

export const AUDIT_COLUMNS = "id, created_at, entity, entity_id, action, label, before, after";

export const ACTION_LABEL: Record<AuditAction, string> = {
  lead_created: "Lead added",
  lead_edited: "Lead edited",
  stage_changed: "Stage changed",
  lead_deleted: "Lead deleted",
  payment_added: "Payment added",
  payment_paid: "Payment received",
  targets_changed: "Targets changed",
};

// Friendly names for lead / settings columns.
const FIELD_LABEL: Record<string, string> = {
  clinic_name: "Business name",
  doctor_name: "Contact name",
  phone: "Phone",
  email: "Email",
  city: "City",
  country: "Country",
  niche: "Niche",
  source: "Source",
  status: "Stage",
  notes: "Notes",
  demo_url: "Demo link",
  quote_amount: "Price",
  quote_currency: "Currency",
  currency: "Deal currency",
  care_plan_monthly: "Care plan",
  quote_details: "What's included",
  billing_name: "Billing name",
  billing_address: "Billing address",
  tax_id: "Tax ID",
  lost_reason: "Why lost",
  deal_value: "Deal value",
  target_whatsapps: "WhatsApps",
  target_calls: "Calls",
  target_emails: "Emails",
  target_new_leads: "New leads",
  target_follow_ups: "Follow-ups",
  weekday_targets: "Weekday targets",
};

function show(key: string, v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if (key === "status") return statusLabel(v as LeadStatus);
  if (key === "country") return `${countryInfo(String(v)).flag} ${String(v)}`;
  if (key === "weekday_targets") {
    const days = v && typeof v === "object" ? Object.keys(v as object) : [];
    return days.length ? WEEKDAYS.filter((w) => days.includes(w.key)).map((w) => w.label).join(", ") : "none";
  }
  const s = typeof v === "object" ? JSON.stringify(v) : String(v);
  return s.length > 40 ? `${s.slice(0, 39)}…` : s;
}

// "Phone: 98… → 99…" for every changed field.
export function auditChanges(e: Pick<AuditEntry, "before" | "after" | "action">): string[] {
  const before = e.before ?? {};
  const after = e.after ?? {};
  if (e.action === "lead_created" || e.action === "payment_added" || e.action === "lead_deleted") return [];
  return Object.keys({ ...before, ...after })
    .filter((k) => k !== "paid_date" && !(e.action === "payment_paid" && k !== "status"))
    .map((k) => `${FIELD_LABEL[k] ?? k}: ${show(k, before[k])} → ${show(k, after[k])}`);
}

// One-line summary under the title.
export function auditSummary(e: AuditEntry): string | null {
  const a = e.after ?? {};
  const b = e.before ?? {};
  switch (e.action) {
    case "stage_changed":
      return `${show("status", b.status)} → ${show("status", a.status)}`;
    case "lead_created":
      return [a.status ? statusLabel(a.status as LeadStatus) : null, a.niche, a.city, a.country ? show("country", a.country) : null]
        .filter(Boolean)
        .join(" · ");
    case "lead_deleted":
      return [b.status ? `Was ${statusLabel(b.status as LeadStatus)}` : null, b.niche, b.phone].filter(Boolean).join(" · ");
    case "payment_added":
    case "payment_paid": {
      const amount = a.amount != null ? formatMoney(Number(a.amount), String(a.currency ?? "INR")) : null;
      const type = a.type === "care_plan" ? "Care plan" : a.type === "website" ? "Website" : null;
      return [amount, type, e.action === "payment_added" ? (a.status === "paid" ? "paid" : "pending") : null]
        .filter(Boolean)
        .join(" · ");
    }
    default:
      return null;
  }
}

export { TARGET_FIELDS };
