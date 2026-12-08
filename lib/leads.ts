// Shared Lead types + helpers (safe to import from server and client).

import { countryInfo } from "./countries";
import { formatMoney, inrHint, toINR, type Currency, type Rates } from "./money";

export type { Currency };
export { COUNTRIES, countryInfo } from "./countries";

// `short` is for tight spots (status pills, board columns on small screens).
export const STATUSES = [
  { key: "new", label: "New", short: "New" },
  { key: "talking", label: "Talking", short: "Talking" },
  { key: "demo", label: "Demo sent", short: "Demo" },
  { key: "proposal", label: "Proposal sent", short: "Proposal" },
  { key: "won", label: "Won", short: "Won" },
  { key: "lost", label: "Lost", short: "Lost" },
] as const;

export type LeadStatus = (typeof STATUSES)[number]["key"];

// Any ISO country code, e.g. "IN", "US", "AE", "GB" (see lib/countries.ts).
export type Country = string;

// Suggestions shown until Shahid has typed his own (his past values come first).
export const DEFAULT_NICHES = ["Dentist", "Clinic", "Restaurant", "Salon", "Gym", "Real estate", "Law firm", "Coach"];
export const DEFAULT_SOURCES = ["Google Maps", "Instagram", "LinkedIn", "Referral", "Cold email", "Website", "Upwork"];
export const LOST_REASONS = ["No reply", "Too expensive", "Went with someone else", "Not interested", "Bad timing"];
export const NO_REPLY_REASON = "No reply";

export type Lead = {
  id: string;
  clinic_name: string; // shown as "Business name"
  doctor_name: string | null; // shown as "Contact name"
  phone: string | null;
  email: string | null;
  city: string | null;
  country: Country;
  niche: string | null;
  source: string | null; // where the lead came from
  status: LeadStatus;
  next_follow_up: string | null; // YYYY-MM-DD
  notes: string | null;
  created_at: string;
  // Demo + proposal + billing (what an invoice will need later)
  demo_url: string | null;
  quote_amount: number | null; // proposal: one-time website price
  quote_currency: Currency;
  quote_sent_at: string | null; // proposal: day it was sent, YYYY-MM-DD
  care_plan_monthly: number | null; // monthly care plan price, same currency
  quote_details: string | null; // what's included
  billing_name: string | null; // legal / business name on the invoice
  billing_address: string | null;
  tax_id: string | null; // GSTIN (India), EIN (US), BN / GST (Canada)
  lost_reason: string | null;
  // Deal + follow-up tracking
  deal_value: number | null; // expected deal size before a proposal
  currency: Currency; // currency of deal_value (always kept equal to quote_currency)
  temperature: Temperature;
  last_contacted_at: string | null; // timestamptz
  last_contact_type: string | null; // an ActivityType
  follow_up_count: number; // follow-ups sent since their last reply
  waiting_on: WaitingOn | null;
};

export type Temperature = "hot" | "warm" | "cold";
export type WaitingOn = "me" | "them";

// Fields only the activity log changes (never sent by the edit form).
type Tracking = "last_contacted_at" | "last_contact_type" | "follow_up_count" | "waiting_on" | "temperature";

// The editable fields (everything except id, created_at and the tracking fields).
export type LeadInput = Omit<Lead, "id" | "created_at" | Tracking>;

// One string literal (not joined with +) so Supabase can read the column list.
export const LEAD_COLUMNS =
  "id, clinic_name, doctor_name, phone, email, city, country, niche, source, status, next_follow_up, notes, created_at, demo_url, quote_amount, quote_currency, quote_sent_at, care_plan_monthly, quote_details, billing_name, billing_address, tax_id, lost_reason, deal_value, currency, temperature, last_contacted_at, last_contact_type, follow_up_count, waiting_on";

// "₹25,000 + ₹2,000/mo" — null when nothing is quoted yet.
export function quoteSummary(lead: Pick<Lead, "quote_amount" | "care_plan_monthly" | "quote_currency">) {
  const parts: string[] = [];
  if (lead.quote_amount != null) parts.push(formatMoney(Number(lead.quote_amount), lead.quote_currency));
  if (lead.care_plan_monthly != null)
    parts.push(`${formatMoney(Number(lead.care_plan_monthly), lead.quote_currency)}/mo`);
  return parts.length ? parts.join(" + ") : null;
}

// Same as quoteSummary but in ₹: "≈ ₹1,22,000 + ₹6,100/mo" — null for INR or nothing quoted.
export function quoteSummaryINR(
  lead: Pick<Lead, "quote_amount" | "care_plan_monthly" | "quote_currency">,
  rates: Rates,
) {
  const parts = [
    inrHint(lead.quote_amount, lead.quote_currency, rates),
    inrHint(lead.care_plan_monthly, lead.quote_currency, rates, "/mo"),
  ].filter((p): p is string => Boolean(p));
  if (!parts.length) return null;
  return "≈ " + parts.map((p) => p.replace(/^≈ /, "")).join(" + ");
}

// What this lead is worth: the proposal price if sent, else the expected deal value.
export function leadValue(lead: Pick<Lead, "quote_amount" | "deal_value" | "quote_currency">) {
  const amount = lead.quote_amount ?? lead.deal_value;
  return amount == null ? null : { amount: Number(amount), currency: lead.quote_currency };
}

export function leadValueINR(lead: Pick<Lead, "quote_amount" | "deal_value" | "quote_currency">, rates: Rates) {
  const v = leadValue(lead);
  return v ? toINR(v.amount, v.currency, rates) : 0;
}

// Adds https:// when the link was typed without it.
export function normalizeUrl(url: string) {
  const u = url.trim();
  if (!u) return "";
  return /^https?:\/\//i.test(u) ? u : `https://${u}`;
}

export function statusLabel(s: LeadStatus) {
  return STATUSES.find((x) => x.key === s)?.label ?? s;
}

export function isOpen(status: LeadStatus) {
  return status !== "won" && status !== "lost";
}

// "Your move" first, then soonest follow-up (no date goes last), then newest.
export function sortLeads(a: Lead, b: Lead) {
  const am = a.waiting_on === "me" ? 0 : 1;
  const bm = b.waiting_on === "me" ? 0 : 1;
  if (am !== bm) return am - bm;
  if (a.next_follow_up !== b.next_follow_up) {
    if (!a.next_follow_up) return 1;
    if (!b.next_follow_up) return -1;
    return a.next_follow_up < b.next_follow_up ? -1 : 1;
  }
  return a.created_at < b.created_at ? 1 : -1;
}

// Past values first (most used first), then the defaults — no duplicates (case ignored).
export function suggestions(values: (string | null)[], defaults: string[]) {
  const counts = new Map<string, { label: string; n: number }>();
  for (const v of values) {
    const t = v?.trim();
    if (!t) continue;
    const k = t.toLowerCase();
    const c = counts.get(k);
    if (c) c.n += 1;
    else counts.set(k, { label: t, n: 1 });
  }
  const past = [...counts.values()].sort((a, b) => b.n - a.n).map((c) => c.label);
  const seen = new Set(past.map((p) => p.toLowerCase()));
  return [...past, ...defaults.filter((d) => !seen.has(d.toLowerCase()))];
}

// Phone → digits with country code, e.g. "98200 12345" (IN) → "919820012345",
// "050 123 4567" (AE) → "971501234567". Numbers typed with "+" are kept as they are.
export function phoneDigits(phone: string, country: Country) {
  const typedPlus = phone.trim().startsWith("+");
  let digits = phone.replace(/\D/g, "");
  if (typedPlus) return digits;
  digits = digits.replace(/^0+/, "");
  const dial = countryInfo(country).dial;
  if (!dial) return digits;
  // India + USA/Canada etc.: a plain 10-digit number never has the code yet.
  if (country === "IN" || dial === "1") return digits.length === 10 ? dial + digits : digits;
  return digits.startsWith(dial) && digits.length > dial.length + 7 ? digits : dial + digits;
}

// Opens WhatsApp, with the message already typed when `text` is given.
export function whatsappLink(phone: string, country: Country, text?: string) {
  const base = `https://wa.me/${phoneDigits(phone, country)}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

export function telLink(phone: string, country: Country) {
  return `tel:+${phoneDigits(phone, country)}`;
}

export function mailLink(email: string, subject?: string | null, body?: string) {
  const params = [
    subject ? `subject=${encodeURIComponent(subject)}` : "",
    body ? `body=${encodeURIComponent(body)}` : "",
  ].filter(Boolean);
  return `mailto:${email.trim()}${params.length ? `?${params.join("&")}` : ""}`;
}
