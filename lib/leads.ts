// Shared Lead types + helpers (safe to import from server and client).

export const STATUSES = [
  { key: "new", label: "New" },
  { key: "talking", label: "Talking" },
  { key: "demo", label: "Demo" },
  { key: "won", label: "Won" },
  { key: "lost", label: "Lost" },
] as const;

export type LeadStatus = (typeof STATUSES)[number]["key"];
export type Country = "IN" | "US";

export type Lead = {
  id: string;
  clinic_name: string;
  doctor_name: string | null;
  phone: string | null;
  email: string | null;
  city: string | null;
  country: Country;
  status: LeadStatus;
  next_follow_up: string | null; // YYYY-MM-DD
  notes: string | null;
  created_at: string;
  // Demo + quote + billing (what an invoice will need later)
  demo_url: string | null;
  quote_amount: number | null; // one-time website price
  quote_currency: Currency;
  care_plan_monthly: number | null; // monthly care plan price, same currency
  quote_details: string | null; // what's included
  billing_name: string | null; // legal / business name on the invoice
  billing_address: string | null;
  tax_id: string | null; // GSTIN (India) or EIN / tax ID (US)
};

export type Currency = "INR" | "USD";

// The editable fields (everything except id + created_at).
export type LeadInput = Omit<Lead, "id" | "created_at">;

// One string literal (not joined with +) so Supabase can read the column list.
export const LEAD_COLUMNS =
  "id, clinic_name, doctor_name, phone, email, city, country, status, next_follow_up, notes, created_at, demo_url, quote_amount, quote_currency, care_plan_monthly, quote_details, billing_name, billing_address, tax_id";

// 25000 → "₹25,000"   1500 → "$1,500"
export function formatMoney(amount: number, currency: Currency) {
  return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

// "₹25,000 + ₹2,000/mo" — null when nothing is quoted yet.
export function quoteSummary(lead: Pick<Lead, "quote_amount" | "care_plan_monthly" | "quote_currency">) {
  const parts: string[] = [];
  if (lead.quote_amount != null) parts.push(formatMoney(Number(lead.quote_amount), lead.quote_currency));
  if (lead.care_plan_monthly != null)
    parts.push(`${formatMoney(Number(lead.care_plan_monthly), lead.quote_currency)}/mo`);
  return parts.length ? parts.join(" + ") : null;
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

// Soonest follow-up first (no date goes last), then newest.
export function sortLeads(a: Lead, b: Lead) {
  if (a.next_follow_up !== b.next_follow_up) {
    if (!a.next_follow_up) return 1;
    if (!b.next_follow_up) return -1;
    return a.next_follow_up < b.next_follow_up ? -1 : 1;
  }
  return a.created_at < b.created_at ? 1 : -1;
}

// Phone → digits with country code, e.g. "98200 12345" (IN) → "919820012345".
// Numbers already typed with a country code are kept as they are.
export function phoneDigits(phone: string, country: Country) {
  const typedPlus = phone.trim().startsWith("+");
  let digits = phone.replace(/\D/g, "");
  if (!typedPlus) {
    digits = digits.replace(/^0+/, "");
    if (country === "IN" && digits.length === 10) digits = "91" + digits;
    if (country === "US" && digits.length === 10) digits = "1" + digits;
  }
  return digits;
}

export function whatsappLink(phone: string, country: Country) {
  return `https://wa.me/${phoneDigits(phone, country)}`;
}

export function telLink(phone: string, country: Country) {
  return `tel:+${phoneDigits(phone, country)}`;
}

export function mailLink(email: string) {
  return `mailto:${email.trim()}`;
}
