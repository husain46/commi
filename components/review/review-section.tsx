import { connection } from "next/server";
import { addDays, todayISO } from "@/lib/date";
import { loadRates } from "@/lib/fx";
import { startOfDayISO } from "@/lib/home";
import {
  reviewRanges,
  weekStart,
  weekStats,
  type LeadRow,
  type ReviewRows,
} from "@/lib/review";
import { createClient } from "@/lib/supabase/server";
import { ReviewBoard } from "./review-board";

// Server part of /review: loads two weeks of activity, meetings, payments, wins and Day Scores.
export async function ReviewSection({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  await connection();
  const { week } = await searchParams;
  const today = todayISO();
  const thisMonday = weekStart(today);
  // ?week=YYYY-MM-DD (any day of the week) → that week; never in the future.
  const asked = week && /^\d{4}-\d{2}-\d{2}$/.test(week) ? weekStart(week) : thisMonday;
  const monday = asked > thisMonday ? thisMonday : asked;
  const { thisWeek, lastWeek, running, sunday } = reviewRanges(monday, today);

  const supabase = await createClient();
  const claims = await supabase.auth.getClaims();
  const userId = claims.data?.claims.sub ?? "";

  const from = lastWeek.from;
  const to = thisWeek.to;
  const start = startOfDayISO(from);
  const end = startOfDayISO(addDays(to, 1));

  const [acts, work, meetings, payments, leadsRes, scores, fx] = await Promise.all([
    supabase
      .from("activities")
      .select("lead_id, type, created_at")
      .gte("created_at", start)
      .lt("created_at", end)
      .limit(10000),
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
    loadRates(supabase, userId),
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
    payments: (payments.data ?? []) as ReviewRows["payments"],
    leads,
    scores: ((scores.data ?? []) as ReviewRows["scores"]).map((s) => ({ ...s, score: Number(s.score) })),
  };

  return (
    <ReviewBoard
      monday={monday}
      sunday={sunday}
      thisWeek={thisWeek}
      lastWeek={lastWeek}
      running={running}
      isCurrent={monday === thisMonday}
      current={weekStats(rows, thisWeek, fx.rates)}
      previous={weekStats(rows, lastWeek, fx.rates)}
      winsReady={winsReady}
      loadError={Boolean(acts.error || payments.error)}
    />
  );
}

export function ReviewSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="skeleton rounded-2xl border border-line bg-card p-5 md:p-7">
      <div className="flex items-center justify-between">
        <div className="h-5 w-40 rounded-full bg-line/80" />
        <div className="h-10 w-24 rounded-xl bg-line/50" />
      </div>
      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {Array.from({ length: 10 }).map((_, i) => (
          <div key={i} className="h-[104px] rounded-xl bg-line/40" />
        ))}
      </div>
    </div>
  );
}
