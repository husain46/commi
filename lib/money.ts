// Shared Money types + helpers (safe to import from server and client).

export type Currency = "INR" | "USD" | "CAD";
export const CURRENCIES = ["INR", "USD", "CAD"] as const;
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

export type Settings = {
  monthly_goal_inr: number;
  usd_to_inr: number;
  cad_to_inr: number;
  target_whatsapps: number;
  target_calls: number;
  target_emails: number;
};

export const DEFAULT_SETTINGS: Settings = {
  monthly_goal_inr: 60000,
  usd_to_inr: 85,
  cad_to_inr: 61,
  target_whatsapps: 20,
  target_calls: 10,
  target_emails: 20,
};

export const TYPE_LABEL: Record<PaymentType, string> = { website: "Website", care_plan: "Care plan" };

// What to show before a typed amount.
export const CURRENCY_SYMBOL: Record<Currency, string> = { INR: "₹", USD: "$", CAD: "CA$" };

// 25000 → "₹25,000"   1500 → "$1,500"   1500 CAD → "CA$1,500"
export function formatMoney(amount: number, currency: Currency) {
  return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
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

export type Rates = Pick<Settings, "usd_to_inr" | "cad_to_inr">;

export function toINR(amount: number, currency: Currency, rates: Rates) {
  if (currency === "USD") return Number(amount) * rates.usd_to_inr;
  if (currency === "CAD") return Number(amount) * rates.cad_to_inr;
  return Number(amount);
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
