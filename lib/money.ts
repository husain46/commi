// Shared Money types + helpers (safe to import from server and client).

import type { DayTargets, TargetSettings, Weekday } from "./targets";

// Any ISO currency code, e.g. "INR", "USD", "EUR", "AED".
export type Currency = string;
export type PaymentType = "website" | "care_plan";
export type PaymentStatus = "pending" | "paid";

export type Payment = {
  id: string;
  client_name: string;
  lead_id: string | null;
  amount: number;
  currency: Currency;
  type: PaymentType;
  status: PaymentStatus;
  due_date: string | null; // YYYY-MM-DD
  paid_date: string | null; // YYYY-MM-DD
  created_at: string;
};

export type PaymentInput = Omit<Payment, "id" | "created_at">;

export const PAYMENT_COLUMNS =
  "id, client_name, lead_id, amount, currency, type, status, due_date, paid_date, created_at";

// (The old usd_to_inr / cad_to_inr columns stay in the database but are no longer used:
// rates now come from the live `fx_rates` table.)
export type Settings = {
  monthly_goal_inr: number;
  target_whatsapps: number;
  target_calls: number;
  target_emails: number;
  target_new_leads: number;
  target_follow_ups: number;
  // Only the weekdays with their own targets, e.g. { sat: { whatsapps: 10, … } }.
  weekday_targets: Partial<Record<Weekday, DayTargets>>;
};

export const DEFAULT_SETTINGS: Settings = {
  monthly_goal_inr: 60000,
  target_whatsapps: 20,
  target_calls: 10,
  target_emails: 20,
  target_new_leads: 5,
  target_follow_ups: 10,
  weekday_targets: {},
};

// Settings → the TargetSettings shape used by lib/targets.
export function settingsTargets(s: Settings): TargetSettings {
  return {
    whatsapps: s.target_whatsapps,
    calls: s.target_calls,
    emails: s.target_emails,
    new_leads: s.target_new_leads,
    follow_ups: s.target_follow_ups,
    weekday: s.weekday_targets,
  };
}

export const TYPE_LABEL: Record<PaymentType, string> = { website: "Website", care_plan: "Care plan" };

// What to show before a typed amount: INR → "₹", USD → "$", CAD → "CA$", AED → "AED".
export function currencySymbol(currency: Currency) {
  try {
    const part = new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", { style: "currency", currency })
      .formatToParts(0)
      .find((p) => p.type === "currency");
    return part?.value ?? currency;
  } catch {
    return currency;
  }
}

// 25000 → "₹25,000"   1500 → "$1,500"   1500 CAD → "CA$1,500"   (bad code → "XYZ 1,500")
export function formatMoney(amount: number, currency: Currency) {
  const digits = amount % 1 === 0 ? 0 : 2;
  try {
    return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(amount);
  } catch {
    return `${currency} ${new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(amount)}`;
  }
}

// 145000 → "₹1.45L"  45000 → "₹45K" (for chart labels)
export function formatCompactINR(amount: number) {
  return (
    "₹" +
    new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: amount >= 100000 ? 2 : 1 }).format(
      Math.round(amount),
    )
  );
}

// ₹ for 1 unit of each currency, e.g. { USD: 85.2, EUR: 92.1, … }. Live, from `fx_rates`.
export type Rates = Record<string, number>;

// Live rates + when they were last fetched (ISO timestamp, null = never).
export type FxSnapshot = { rates: Rates; updatedAt: string | null };

// Used only when nothing was ever fetched and the rates site is down.
export const FALLBACK_RATES: Rates = { INR: 1, USD: 85, CAD: 61 };

export function rateFor(currency: Currency, rates: Rates) {
  if (currency === "INR") return 1;
  const r = rates[currency] ?? FALLBACK_RATES[currency];
  return r && r > 0 ? r : null;
}

// Amount in ₹. Unknown currency → 0 (so totals never break).
export function toINR(amount: number, currency: Currency, rates: Rates) {
  const r = rateFor(currency, rates);
  return r ? Number(amount) * r : 0;
}

// "≈ ₹1,22,000" under a foreign amount (suffix "/mo" → "≈ ₹6,100/mo"). null for INR / unknown.
export function inrHint(amount: number | null | undefined, currency: Currency, rates: Rates, suffix = "") {
  if (amount == null || Number.isNaN(Number(amount)) || currency === "INR") return null;
  const r = rateFor(currency, rates);
  if (!r) return null;
  return `≈ ${formatMoney(Math.round(Number(amount) * r), "INR")}${suffix}`;
}

// "8 Dec, 9:14 am" in IST.
export function ratesUpdatedLabel(iso: string | null) {
  if (!iso) return "never";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

// "2026-12-02" → "2026-12"
export function monthOf(date: string) {
  return date.slice(0, 7);
}

// Month keys ending with this month, oldest first: ["2026-07", …, "2026-12"].
export function lastMonths(today: string, n: number) {
  const [y, m] = today.split("-").map(Number);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - (n - 1 - i), 1));
    return d.toISOString().slice(0, 7);
  });
}

// "2026-12" → "Dec"  (long → "December 2026")
export function monthLabel(key: string, long = false) {
  const [y, m] = key.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", {
    month: long ? "long" : "short",
    ...(long ? { year: "numeric" } : {}),
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, 1)));
}
