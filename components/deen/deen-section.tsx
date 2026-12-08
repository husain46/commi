import { connection } from "next/server";
import { addDays, todayISO } from "@/lib/date";
import { DEFAULT_PRAYER_TIMES } from "@/lib/config";
import { EMPTY_LOG, PRAYERS, prayersDone, type DeenLog, type PrayerTimes } from "@/lib/deen";
import { createClient } from "@/lib/supabase/server";
import { DeenRow, type DayDots } from "./deen-row";

// How far back we look to count the streak.
const STREAK_LOOKBACK_DAYS = 60;

// Server part: loads today's log, recent history and Shahid's prayer times, then hands
// them to the interactive card.
export async function DeenSection() {
  await connection();
  const today = todayISO();
  const from = addDays(today, -(STREAK_LOOKBACK_DAYS - 1));

  const supabase = await createClient();
  const [settings, claims, history] = await Promise.all([
    supabase
      .from("settings")
      .select("fajr_time, dhuhr_time, asr_time, maghrib_time, isha_time")
      .maybeSingle(),
    supabase.auth.getClaims(),
    supabase
      .from("deen_log")
      .select("date, fajr, dhuhr, asr, maghrib, isha, quran, quran_note")
      .gte("date", from)
      .lte("date", today)
      .order("date", { ascending: false }),
  ]);

  const userId = claims.data?.claims.sub ?? "";
  const saved = settings.data as Record<string, string | null> | null;
  const times = Object.fromEntries(
    PRAYERS.map((p) => [p.key, saved?.[`${p.key}_time`] || DEFAULT_PRAYER_TIMES[p.key]]),
  ) as PrayerTimes;
  const rows = history.data ?? [];
  const byDate = new Map(rows.map((r) => [r.date as string, r]));

  const todayRow = byDate.get(today);
  const initial: DeenLog = todayRow
    ? {
        ...EMPTY_LOG,
        ...Object.fromEntries(PRAYERS.map((p) => [p.key, Boolean(todayRow[p.key])])),
        quran: Boolean(todayRow.quran),
        quran_note: todayRow.quran_note ?? "",
      }
    : EMPTY_LOG;

  // Past days only — today is computed live in the card as you tick.
  const pastDays: DayDots[] = [];
  for (let i = 1; i < STREAK_LOOKBACK_DAYS; i++) {
    const date = addDays(today, -i);
    const row = byDate.get(date);
    pastDays.push({ date, prayers: row ? prayersDone(row) : 0 });
  }

  return (
    <DeenRow
      userId={userId}
      today={today}
      initialTimes={times}
      initial={initial}
      pastDays={pastDays}
      loadError={history.error ? "Couldn't load your log. Refresh to try again." : null}
    />
  );
}

export function DeenSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="skeleton @container rounded-2xl border border-line bg-card p-5 md:p-6">
      <div className="flex items-center justify-between">
        <div className="h-5 w-20 rounded-full bg-line/80" />
        <div className="h-4 w-28 rounded-full bg-line/60" />
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2 @md:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-[74px] rounded-xl bg-line/40" />
        ))}
      </div>
      <div className="mt-3 flex justify-end">
        <div className="h-10 w-24 rounded-xl bg-line/40" />
      </div>
    </div>
  );
}
