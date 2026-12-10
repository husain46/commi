import { connection } from "next/server";
import { todayISO } from "@/lib/date";
import { loadRates } from "@/lib/fx";
import { startOfDayISO } from "@/lib/home";
import { addDays } from "@/lib/date";
import { monthWeeks } from "@/lib/calendar";
import { periodStats, periodView } from "@/lib/review";
import { loadReviewRows } from "@/lib/review-data";
import { createClient } from "@/lib/supabase/server";
import { CalendarBoard, type DayMark } from "./calendar-board";

const istDay = (iso: string) => todayISO(new Date(iso));

// Server part of /calendar: Day Scores, meetings and wins for the month grid + the month summary.
export async function CalendarSection({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  await connection();
  const { month } = await searchParams;
  const today = todayISO();
  const view = periodView({ period: "month", date: month }, today);
  const weeks = monthWeeks(view.anchor);
  const gridFrom = weeks[0][0];
  const gridTo = weeks[weeks.length - 1][6];
  const start = startOfDayISO(gridFrom);
  const end = startOfDayISO(addDays(gridTo, 1));

  const supabase = await createClient();
  const claims = await supabase.auth.getClaims();
  const userId = claims.data?.claims.sub ?? "";

  const [scores, meetings, wins, summary, fx] = await Promise.all([
    supabase.from("day_scores").select("date, score").gte("date", gridFrom).lte("date", gridTo),
    supabase.from("meetings").select("starts_at, outcome").gte("starts_at", start).lt("starts_at", end),
    supabase.from("leads").select("won_at").gte("won_at", start).lt("won_at", end),
    loadReviewRows(supabase, view.previous.from, view.current.to),
    loadRates(supabase, userId),
  ]);

  const marks: Record<string, DayMark> = {};
  const mark = (d: string) => (marks[d] ??= { score: null, meetings: 0, wins: 0 });
  for (const s of (scores.data ?? []) as { date: string; score: number }[]) mark(s.date).score = Number(s.score);
  for (const m of (meetings.data ?? []) as { starts_at: string; outcome: string }[]) {
    if (m.outcome !== "no_show") mark(istDay(m.starts_at)).meetings++;
  }
  for (const w of (wins.data ?? []) as { won_at: string | null }[]) if (w.won_at) mark(istDay(w.won_at)).wins++;

  return (
    <CalendarBoard
      view={view}
      today={today}
      weeks={weeks}
      marks={marks}
      current={periodStats(summary.rows, view.current, fx.rates)}
      previous={periodStats(summary.rows, view.previous, fx.rates)}
      winsReady={summary.winsReady}
      loadError={summary.error || Boolean(scores.error && scores.error.code !== "42P01")}
    />
  );
}

export function CalendarSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="skeleton space-y-5">
      <div className="rounded-2xl border border-line bg-card p-4 md:p-6">
        <div className="flex items-center justify-between">
          <div className="h-5 w-36 rounded-full bg-line/80" />
          <div className="h-10 w-24 rounded-xl bg-line/50" />
        </div>
        <div className="mt-5 grid grid-cols-[28px_repeat(7,minmax(0,1fr))] gap-1.5">
          {Array.from({ length: 48 }).map((_, i) => (
            <div key={i} className={`aspect-square rounded-lg ${i % 8 === 0 ? "bg-transparent" : "bg-line/40"}`} />
          ))}
        </div>
      </div>
      <div className="h-80 rounded-2xl border border-line bg-card" />
    </div>
  );
}
