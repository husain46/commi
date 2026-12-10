// Server: everything the review numbers need for a date range (from → to, inclusive, IST).

import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays } from "./date";
import { startOfDayISO } from "./home";
import type { LeadRow, ReviewRows } from "./review";

export async function loadReviewRows(supabase: SupabaseClient, from: string, to: string) {
  const start = startOfDayISO(from);
  const end = startOfDayISO(addDays(to, 1));

  const [acts, work, meetings, payments, leadsRes, scores] = await Promise.all([
    supabase.from("activities").select("lead_id, type, created_at").gte("created_at", start).lt("created_at", end).limit(20000),
    supabase.from("daily_work").select("date, whatsapps, calls, emails").gte("date", from).lte("date", to),
    supabase.from("meetings").select("starts_at, outcome").gte("starts_at", start).lt("starts_at", end),
    supabase
      .from("payments")
      .select("amount, currency, status, paid_date")
      .eq("status", "paid")
      .gte("paid_date", from)
      .lte("paid_date", to),
    supabase.from("leads").select("id, niche, status, won_at, quote_amount, deal_value, quote_currency"),
    supabase.from("day_scores").select("date, score").gte("date", from).lte("date", to),
  ]);

  // Before migration 007 there is no won_at → load without it (wins show 0 + a setup note).
  let leads = (leadsRes.data ?? []) as LeadRow[];
  const winsReady = !leadsRes.error;
  if (leadsRes.error) {
    const { data } = await supabase.from("leads").select("id, niche, status, quote_amount, deal_value, quote_currency");
    leads = ((data ?? []) as Omit<LeadRow, "won_at">[]).map((l) => ({ ...l, won_at: null }));
  }

  const rows: ReviewRows = {
    activities: (acts.data ?? []) as ReviewRows["activities"],
    work: (work.data ?? []) as ReviewRows["work"],
    meetings: (meetings.data ?? []) as ReviewRows["meetings"],
    payments: ((payments.data ?? []) as ReviewRows["payments"]).map((p) => ({ ...p, amount: Number(p.amount) })),
    leads,
    scores: ((scores.data ?? []) as ReviewRows["scores"]).map((s) => ({ ...s, score: Number(s.score) })),
  };
  return { rows, winsReady, error: Boolean(acts.error || payments.error) };
}
