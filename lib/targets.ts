// Daily targets: defaults + per-weekday, day snapshots, counting, pace, streaks.
// Safe to import from server and client.

import type { ActivityType } from "./activity";
import { addDays, todayISO } from "./date";
import { MESSAGE_TYPES, OUTREACH_TYPES, startOfDayISO } from "./home";

export type DayTargets = {
  whatsapps: number;
  calls: number;
  emails: number;
  new_leads: number;
  follow_ups: number;
};

export const WEEKDAYS = [
  { key: "mon", label: "Mon" },
  { key: "tue", label: "Tue" },
  { key: "wed", label: "Wed" },
  { key: "thu", label: "Thu" },
  { key: "fri", label: "Fri" },
  { key: "sat", label: "Sat" },
  { key: "sun", label: "Sun" },
] as const;

export type Weekday = (typeof WEEKDAYS)[number]["key"];

// Default targets + the weekdays that differ.
export type TargetSettings = DayTargets & { weekday: Partial<Record<Weekday, DayTargets>> };

export const DEFAULT_TARGETS: DayTargets = { whatsapps: 20, calls: 10, emails: 20, new_leads: 5, follow_ups: 10 };

export const TARGET_FIELDS: { key: keyof DayTargets; label: string }[] = [
  { key: "whatsapps", label: "WhatsApps" },
  { key: "calls", label: "Calls" },
  { key: "emails", label: "Emails" },
  { key: "new_leads", label: "New leads" },
  { key: "follow_ups", label: "Follow-ups" },
];

// What the rings / day view measure.
export type RingKey = "messages" | "calls" | "follow_ups" | "new_leads";
export type RingTargets = Record<RingKey, number>;

export const RINGS: { key: RingKey; label: string }[] = [
  { key: "messages", label: "Messages" },
  { key: "calls", label: "Calls" },
  { key: "follow_ups", label: "Follow-ups" },
  { key: "new_leads", label: "New leads" },
];

export function ringTargets(t: DayTargets): RingTargets {
  return { messages: t.whatsapps + t.emails, calls: t.calls, follow_ups: t.follow_ups, new_leads: t.new_leads };
}

// "2026-12-10" → "thu"
export function weekdayOf(date: string): Weekday {
  const [y, m, d] = date.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday
  return WEEKDAYS[(dow + 6) % 7].key;
}

const n = (v: unknown, fallback: number) => {
  const x = Number(v);
  return Number.isFinite(x) && x >= 0 ? Math.round(x) : fallback;
};

export function cleanTargets(raw: Partial<Record<keyof DayTargets, unknown>> | null | undefined, base = DEFAULT_TARGETS): DayTargets {
  return {
    whatsapps: n(raw?.whatsapps, base.whatsapps),
    calls: n(raw?.calls, base.calls),
    emails: n(raw?.emails, base.emails),
    new_leads: n(raw?.new_leads, base.new_leads),
    follow_ups: n(raw?.follow_ups, base.follow_ups),
  };
}

// settings row → TargetSettings (works before migration 008: new fields fall back to defaults).
export function targetSettingsFromRow(row: Record<string, unknown> | null | undefined): TargetSettings {
  const base = cleanTargets({
    whatsapps: row?.target_whatsapps,
    calls: row?.target_calls,
    emails: row?.target_emails,
    new_leads: row?.target_new_leads,
    follow_ups: row?.target_follow_ups,
  });
  const weekday: TargetSettings["weekday"] = {};
  const raw = row?.weekday_targets;
  if (raw && typeof raw === "object") {
    for (const { key } of WEEKDAYS) {
      const v = (raw as Record<string, unknown>)[key];
      if (v && typeof v === "object") weekday[key] = cleanTargets(v as Record<string, unknown>, base);
    }
  }
  return { ...base, weekday };
}

// The targets that apply on a date (weekday override → defaults).
export function targetsFor(date: string, s: TargetSettings): DayTargets {
  const w = s.weekday[weekdayOf(date)];
  return w ? { ...w } : cleanTargets(s);
}

// ---------- counting what was done on each day ----------

export type ActRow = { lead_id: string; type: ActivityType; created_at: string };
export type WorkRow = { date: string; whatsapps: number | null; calls: number | null; emails: number | null };
export type DayCounts = RingTargets & { whatsapps: number; emails: number; extras: number };

const istDay = (iso: string) => todayISO(new Date(iso));

// Per-day counts. `seenBefore`: leads that had any activity before the first date (→ contacting them is a follow-up).
// Follow-up = outreach to a lead contacted on an earlier day. Manual extras (daily_work) count as messages / calls.
export function countDays(
  dates: string[],
  rows: { acts: ActRow[]; work: WorkRow[]; leadsCreated: string[]; seenBefore: Iterable<string> },
): Map<string, DayCounts> {
  const sortedActs = [...rows.acts].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const firstDay = new Map<string, string>();
  for (const id of rows.seenBefore) firstDay.set(id, "0000-00-00");
  for (const a of sortedActs) if (!firstDay.has(a.lead_id)) firstDay.set(a.lead_id, istDay(a.created_at));

  const out = new Map<string, DayCounts>();
  for (const date of dates) out.set(date, { messages: 0, calls: 0, follow_ups: 0, new_leads: 0, whatsapps: 0, emails: 0, extras: 0 });

  const followed = new Map<string, Set<string>>();
  for (const a of sortedActs) {
    const day = istDay(a.created_at);
    const c = out.get(day);
    if (!c) continue;
    if (MESSAGE_TYPES.includes(a.type)) c.messages++;
    if (a.type === "whatsapp") c.whatsapps++;
    if (a.type === "email") c.emails++;
    if (a.type === "call") c.calls++;
    if (OUTREACH_TYPES.includes(a.type) && (firstDay.get(a.lead_id) ?? day) < day) {
      const set = followed.get(day) ?? new Set<string>();
      set.add(a.lead_id);
      followed.set(day, set);
    }
  }
  for (const [day, set] of followed) out.get(day)!.follow_ups = set.size;
  for (const w of rows.work) {
    const c = out.get(w.date);
    if (!c) continue;
    const wa = Number(w.whatsapps ?? 0);
    const em = Number(w.emails ?? 0);
    const ca = Number(w.calls ?? 0);
    c.messages += wa + em;
    c.whatsapps += wa;
    c.emails += em;
    c.calls += ca;
    c.extras += wa + em + ca;
  }
  for (const created of rows.leadsCreated) {
    const c = out.get(istDay(created));
    if (c) c.new_leads++;
  }
  return out;
}

export function isHit(done: number, target: number) {
  return target > 0 ? done >= target : false;
}

// Days in a row each target was hit, ending yesterday. `days`: newest first, starting with yesterday.
// (Today is added on the client once it's hit.) A day with target 0 is a day off: it doesn't break the streak.
export function hitStreaks(days: { counts: RingTargets; targets: RingTargets }[]): RingTargets {
  const out = {} as RingTargets;
  for (const { key } of RINGS) {
    let streak = 0;
    for (const d of days) {
      if (d.targets[key] <= 0) continue;
      if (!isHit(d.counts[key], d.targets[key])) break;
      streak++;
    }
    out[key] = streak;
  }
  return out;
}

// ---------- pace: where you should be by now ----------

// The working day used for pace (IST). Matches the default plan (9:30 AM → 11:30 PM).
export const PACE_START = "09:30";
export const PACE_END = "23:30";

// 0 → 1: how much of today's working day has passed.
export function dayProgress(now: number, today: string) {
  const start = new Date(`${today}T${PACE_START}:00+05:30`).getTime();
  const end = new Date(`${today}T${PACE_END}:00+05:30`).getTime();
  return Math.max(0, Math.min(1, (now - start) / (end - start)));
}

export function expectedByNow(target: number, progress: number) {
  return Math.round(target * progress);
}

// Snapshot row → DayTargets.
export const DAILY_TARGET_COLUMNS = "date, whatsapps, calls, emails, new_leads, follow_ups";
export type DailyTargetRow = DayTargets & { date: string };

// Range helpers.
export function dateList(from: string, to: string) {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

export function rangeISO(from: string, to: string) {
  return { start: startOfDayISO(from), end: startOfDayISO(addDays(to, 1)) };
}
