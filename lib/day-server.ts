// Server loader for the day: prayer times, time blocks, tasks + carry over, Day Scores.
// Used by the Command Center and /schedule.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { ActivityType } from "./activity";
import { DEFAULT_PRAYER_TIMES } from "./config";
import { addDays, todayISO } from "./date";
import { SCORE_COLUMNS, SCORE_DAYS, computeDayScore, scoreStreak, type DayScore } from "./day-score";
import { PRAYERS, prayersDone, type PrayerTimes } from "./deen";
import { MESSAGE_TYPES, OUTREACH_TYPES, startOfDayISO } from "./home";
import { isOpen, type LeadStatus } from "./leads";
import { BLOCK_COLUMNS, DEFAULT_BLOCKS, type TimeBlock } from "./schedule";
import { ringTargets, targetsFor } from "./targets";
import { loadSnapshots, loadTargetSettings } from "./targets-data";
import { fetchTasks, sortTasks, type Task } from "./tasks";

// Unfinished tasks from this many days back show in "Carry over".
export const CARRY_DAYS = 7;

type Targets = { messages: number; calls: number };

export async function loadDay(supabase: SupabaseClient, userId: string, today: string) {
  const fromTasks = addDays(today, -Math.max(CARRY_DAYS, SCORE_DAYS));
  const fromScores = addDays(today, -SCORE_DAYS);
  const yesterday = addDays(today, -1);

  const [settings, blocksRes, tasksRes, savedScores, targetSettings, snapshots] = await Promise.all([
    supabase.from("settings").select("fajr_time, dhuhr_time, asr_time, maghrib_time, isha_time").maybeSingle(),
    supabase.from("time_blocks").select(BLOCK_COLUMNS).order("created_at", { ascending: true }),
    fetchTasks(supabase, fromTasks, today),
    supabase.from("day_scores").select(SCORE_COLUMNS).gte("date", fromScores).lte("date", yesterday),
    loadTargetSettings(supabase),
    loadSnapshots(supabase, fromScores, today),
  ]);

  const s = settings.data as Record<string, string | number | null> | null;
  const times = Object.fromEntries(
    PRAYERS.map((p) => [p.key, (s?.[`${p.key}_time`] as string) || DEFAULT_PRAYER_TIMES[p.key]]),
  ) as PrayerTimes;
  // Each day is judged against the targets you had that day (snapshot), else Settings for that weekday.
  const targetsOn = (date: string): Targets => {
    const r = ringTargets(snapshots.get(date) ?? targetsFor(date, targetSettings.settings));
    return { messages: r.messages, calls: r.calls };
  };
  const targets = targetsOn(today);

  // ---------- time blocks (first visit → save the default day) ----------
  let blocks = (blocksRes.data ?? []) as TimeBlock[];
  let blocksSaved = !blocksRes.error;
  if (blocksSaved && blocks.length === 0) {
    const { data, error } = await supabase
      .from("time_blocks")
      .insert(DEFAULT_BLOCKS.map((b) => ({ ...b, user_id: userId })))
      .select(BLOCK_COLUMNS);
    if (error || !data) blocksSaved = false;
    else blocks = data as TimeBlock[];
  }
  if (!blocksSaved) blocks = DEFAULT_BLOCKS.map((b, i) => ({ ...b, id: `default-${i}` }));

  // ---------- tasks ----------
  const all = tasksRes.tasks;
  const tasks = sortTasks(all.filter((t) => t.date === today));
  const carry = all
    .filter((t) => t.date < today && t.date >= addDays(today, -CARRY_DAYS) && !t.done)
    .sort((a, b) => (a.date === b.date ? a.created_at.localeCompare(b.created_at) : a.date < b.date ? 1 : -1));

  // ---------- Day Scores ----------
  const scoresTableOk = !savedScores.error;
  const have = new Map(((savedScores.data ?? []) as DayScore[]).map((d) => [d.date, d]));
  const dates = Array.from({ length: SCORE_DAYS }, (_, i) => addDays(today, -(i + 1))); // newest first
  const missing = dates.filter((d) => !have.has(d));
  if (missing.length) {
    const fresh = await computeScores(supabase, missing, all, targetsOn);
    for (const d of fresh) have.set(d.date, d);
    if (scoresTableOk && fresh.length) {
      await supabase
        .from("day_scores")
        .upsert(
          fresh.map((d) => ({ ...d, user_id: userId })),
          { onConflict: "user_id,date", ignoreDuplicates: true },
        );
    }
  }
  const scores = dates.map((d) => have.get(d) ?? null);

  return {
    times,
    targets,
    blocks,
    blocksSaved,
    tasks,
    carry,
    tasksError: tasksRes.error,
    tasksUpgraded: tasksRes.upgraded,
    scores, // newest first, yesterday at [0]
    streak: scoreStreak(scores),
  };
}

export type DayData = Awaited<ReturnType<typeof loadDay>>;

// Scores for finished days that have none saved yet (normally just yesterday, once a day).
async function computeScores(
  supabase: SupabaseClient,
  dates: string[],
  tasks: Task[],
  targetsOn: (date: string) => Targets,
): Promise<DayScore[]> {
  const oldest = [...dates].sort()[0];
  const newest = [...dates].sort().at(-1)!;
  const start = startOfDayISO(oldest);
  const end = startOfDayISO(addDays(newest, 1));

  const [deen, work, acts, leads] = await Promise.all([
    supabase.from("deen_log").select("date, fajr, dhuhr, asr, maghrib, isha").gte("date", oldest).lte("date", newest),
    supabase.from("daily_work").select("date, whatsapps, calls, emails").gte("date", oldest).lte("date", newest),
    supabase.from("activities").select("lead_id, type, created_at").gte("created_at", start).lt("created_at", end).limit(5000),
    supabase.from("leads").select("id, status, next_follow_up, created_at"),
  ]);

  const actRows = ((acts.data ?? []) as { lead_id: string; type: ActivityType; created_at: string }[]).map((a) => ({
    ...a,
    day: todayISO(new Date(a.created_at)),
  }));

  // First time each touched lead was ever contacted → a contact after that day counts as a follow-up.
  const touched = [...new Set(actRows.filter((a) => OUTREACH_TYPES.includes(a.type)).map((a) => a.lead_id))];
  const firstSeen = new Map<string, string>();
  if (touched.length) {
    const { data } = await supabase
      .from("activities")
      .select("lead_id, created_at")
      .in("lead_id", touched)
      .order("created_at", { ascending: true })
      .limit(5000);
    for (const r of (data ?? []) as { lead_id: string; created_at: string }[]) {
      if (!firstSeen.has(r.lead_id)) firstSeen.set(r.lead_id, r.created_at);
    }
  }

  const deenBy = new Map((deen.data ?? []).map((r) => [r.date as string, r]));
  const workBy = new Map((work.data ?? []).map((r) => [r.date as string, r]));
  const openLeads = ((leads.data ?? []) as { id: string; status: LeadStatus; next_follow_up: string | null; created_at: string }[]).filter(
    (l) => isOpen(l.status),
  );

  return dates.map((date) => {
    const day = actRows.filter((a) => a.day === date);
    const w = workBy.get(date);
    const dayStart = new Date(startOfDayISO(date)).getTime();
    const touchedToday = new Set(day.filter((a) => OUTREACH_TYPES.includes(a.type)).map((a) => a.lead_id));
    const cleared = [...touchedToday].filter((id) => {
      const first = firstSeen.get(id);
      return first !== undefined && new Date(first).getTime() < dayStart;
    }).length;
    // Still overdue now and not touched that day (best guess from today's lead data).
    const missed = openLeads.filter(
      (l) =>
        l.next_follow_up !== null &&
        l.next_follow_up <= date &&
        todayISO(new Date(l.created_at)) <= date &&
        !touchedToday.has(l.id),
    ).length;
    const dayTasks = tasks.filter((t) => t.date === date);
    return computeDayScore(date, {
      prayers: prayersDone(deenBy.get(date) ?? {}),
      messages: day.filter((a) => MESSAGE_TYPES.includes(a.type)).length + Number(w?.whatsapps ?? 0) + Number(w?.emails ?? 0),
      calls: day.filter((a) => a.type === "call").length + Number(w?.calls ?? 0),
      targets: targetsOn(date),
      tasksDone: dayTasks.filter((t) => t.done).length,
      tasksTotal: dayTasks.length,
      cleared,
      missed,
    });
  });
}
