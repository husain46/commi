// Loading + saving targets and day counts (works with the server or the browser Supabase client).

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  DAILY_TARGET_COLUMNS,
  cleanTargets,
  countDays,
  rangeISO,
  targetSettingsFromRow,
  targetsFor,
  type ActRow,
  type DailyTargetRow,
  type DayTargets,
  type TargetSettings,
  type WorkRow,
} from "./targets";

const NEW_COLS = "target_whatsapps, target_calls, target_emails, target_new_leads, target_follow_ups, weekday_targets";
const OLD_COLS = "target_whatsapps, target_calls, target_emails";

// upgraded = migration 008 has run (new leads / follow-ups / weekday targets can be saved).
export async function loadTargetSettings(supabase: SupabaseClient): Promise<{ settings: TargetSettings; upgraded: boolean }> {
  const res = await supabase.from("settings").select(NEW_COLS).maybeSingle();
  if (!res.error) return { settings: targetSettingsFromRow(res.data as Record<string, unknown> | null), upgraded: true };
  const old = await supabase.from("settings").select(OLD_COLS).maybeSingle();
  return { settings: targetSettingsFromRow(old.data as Record<string, unknown> | null), upgraded: false };
}

// Saved targets per day (from → to). Empty before migration 008.
export async function loadSnapshots(supabase: SupabaseClient, from: string, to: string) {
  const { data, error } = await supabase.from("daily_targets").select(DAILY_TARGET_COLUMNS).gte("date", from).lte("date", to);
  const map = new Map<string, DayTargets>();
  if (!error) for (const r of (data ?? []) as DailyTargetRow[]) map.set(r.date, cleanTargets(r));
  return map;
}

// Today's targets, saved once per day so later changes don't rewrite the past.
export async function todayTargets(
  supabase: SupabaseClient,
  userId: string,
  today: string,
  settings: TargetSettings,
  upgraded: boolean,
): Promise<DayTargets> {
  const resolved = targetsFor(today, settings);
  if (!upgraded || !userId) return resolved;
  const saved = await loadSnapshots(supabase, today, today);
  const have = saved.get(today);
  if (have) return have;
  await supabase
    .from("daily_targets")
    .upsert({ user_id: userId, date: today, ...resolved }, { onConflict: "user_id,date", ignoreDuplicates: true });
  return resolved;
}

// After changing targets in Settings: today follows the new targets (past days keep theirs).
export async function saveTodaySnapshot(supabase: SupabaseClient, userId: string, today: string, settings: TargetSettings) {
  return supabase
    .from("daily_targets")
    .upsert({ user_id: userId, date: today, ...targetsFor(today, settings) }, { onConflict: "user_id,date" });
}

// Targets for each date: the snapshot if saved, else what Settings say for that weekday.
export function targetsByDate(dates: string[], snapshots: Map<string, DayTargets>, settings: TargetSettings) {
  return new Map(dates.map((d) => [d, snapshots.get(d) ?? targetsFor(d, settings)]));
}

// Everything needed to count messages / calls / follow-ups / new leads per day (from → to).
export async function loadDayCounts(supabase: SupabaseClient, dates: string[]) {
  const from = dates[0];
  const to = dates[dates.length - 1];
  const { start, end } = rangeISO(from, to);
  const [acts, work, leads] = await Promise.all([
    supabase.from("activities").select("lead_id, type, created_at").gte("created_at", start).lt("created_at", end).limit(20000),
    supabase.from("daily_work").select("date, whatsapps, calls, emails").gte("date", from).lte("date", to),
    supabase.from("leads").select("created_at").gte("created_at", start).lt("created_at", end).limit(10000),
  ]);
  const actRows = (acts.data ?? []) as ActRow[];
  const touched = [...new Set(actRows.map((a) => a.lead_id))];
  const seenBefore = new Set<string>();
  for (let i = 0; i < touched.length; i += 200) {
    const { data } = await supabase
      .from("activities")
      .select("lead_id")
      .in("lead_id", touched.slice(i, i + 200))
      .lt("created_at", start)
      .limit(5000);
    for (const r of (data ?? []) as { lead_id: string }[]) seenBefore.add(r.lead_id);
  }
  const counts = countDays(dates, {
    acts: actRows,
    work: (work.data ?? []) as WorkRow[],
    leadsCreated: ((leads.data ?? []) as { created_at: string }[]).map((l) => l.created_at),
    seenBefore,
  });
  return { counts, acts: actRows, seenBefore, error: Boolean(acts.error) };
}
