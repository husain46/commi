// Live currency rates (server only). Fetched from ExchangeRate-API at most once a day
// per IST day and cached in the `fx_rates` table. If the fetch fails → last saved rates.

import type { SupabaseClient } from "@supabase/supabase-js";
import { todayISO } from "./date";
import { FALLBACK_RATES, type FxSnapshot, type Rates } from "./money";

const SOURCE = "https://open.er-api.com/v6/latest/INR";

type Row = { currency: string; rate_to_inr: number | string; updated_at: string };

// { rates, updatedAt, fetched } — fetched=false when the live fetch was skipped or failed.
export async function loadRates(
  supabase: SupabaseClient,
  userId: string,
  force = false,
): Promise<FxSnapshot & { fetched: boolean }> {
  const { data } = await supabase.from("fx_rates").select("currency, rate_to_inr, updated_at");
  const rows = (data ?? []) as Row[];
  const saved: Rates = { INR: 1 };
  let savedAt: string | null = null;
  for (const r of rows) {
    const n = Number(r.rate_to_inr);
    if (n > 0) saved[r.currency] = n;
    if (!savedAt || r.updated_at > savedAt) savedAt = r.updated_at;
  }

  const freshToday = savedAt !== null && todayISO(new Date(savedAt)) === todayISO();
  if (freshToday && !force) return { rates: saved, updatedAt: savedAt, fetched: false };

  const live = await fetchLive();
  if (!live) {
    // Rates site down → keep the last saved ones (or the built-in fallback the very first time).
    return { rates: rows.length ? saved : { ...FALLBACK_RATES }, updatedAt: savedAt, fetched: false };
  }

  const now = new Date().toISOString();
  if (userId) {
    await supabase.from("fx_rates").upsert(
      Object.entries(live).map(([currency, rate_to_inr]) => ({ user_id: userId, currency, rate_to_inr, updated_at: now })),
      { onConflict: "user_id,currency" },
    );
  }
  return { rates: live, updatedAt: now, fetched: true };
}

// API gives "1 INR = 0.0117 USD" → we store "1 USD = ₹85.4".
async function fetchLive(): Promise<Rates | null> {
  try {
    const res = await fetch(SOURCE, { cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const json = (await res.json()) as { result?: string; rates?: Record<string, number> };
    if (json.result !== "success" || !json.rates) return null;
    const rates: Rates = { INR: 1 };
    for (const [code, perInr] of Object.entries(json.rates)) {
      if (/^[A-Z]{3}$/.test(code) && perInr > 0) rates[code] = Number((1 / perInr).toPrecision(8));
    }
    return Object.keys(rates).length > 1 ? rates : null;
  } catch {
    return null;
  }
}
