"use server";

import { loadRates } from "./fx";
import type { FxSnapshot } from "./money";
import { createClient } from "./supabase/server";

// Settings → "Refresh" button: fetch live rates now (ignores the once-a-day cache).
export async function refreshRates(): Promise<FxSnapshot & { ok: boolean }> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims.sub;
  if (!userId) return { rates: {}, updatedAt: null, ok: false };
  const res = await loadRates(supabase, userId, true);
  return { rates: res.rates, updatedAt: res.updatedAt, ok: res.fetched };
}
