// Meetings: types, IST + client-time labels, countdown, outcome (safe to import from server and client).

import type { SupabaseClient } from "@supabase/supabase-js";
import { logActivity } from "./activity";
import { TIMEZONE } from "./config";
import { addDays, todayISO } from "./date";
import { LEAD_COLUMNS, type Lead, type LeadStatus } from "./leads";

export type MeetingOutcome = "scheduled" | "done" | "no_show";

export type Meeting = {
  id: string;
  lead_id: string | null;
  title: string;
  starts_at: string; // timestamptz
  duration: number; // minutes
  link: string | null;
  client_timezone: string; // IANA, e.g. America/New_York
  notes: string | null;
  outcome: MeetingOutcome;
  created_at: string;
};

export type MeetingInput = Omit<Meeting, "id" | "created_at" | "outcome">;

export const MEETING_COLUMNS =
  "id, lead_id, title, starts_at, duration, link, client_timezone, notes, outcome, created_at";

export const DURATIONS = [15, 30, 45, 60];

// Stages a lead can move to after a meeting (in pipeline order).
export const AFTER_MEETING_STAGES: LeadStatus[] = ["talking", "demo", "proposal", "won", "lost"];

// ---------- timezones ----------

// Where most of Shahid's clients are; the rest come from the browser's full list.
const COMMON_ZONES: { tz: string; label: string }[] = [
  { tz: "Asia/Kolkata", label: "India" },
  { tz: "America/New_York", label: "US Eastern (New York)" },
  { tz: "America/Chicago", label: "US Central (Chicago)" },
  { tz: "America/Denver", label: "US Mountain (Denver)" },
  { tz: "America/Phoenix", label: "Arizona (Phoenix)" },
  { tz: "America/Los_Angeles", label: "US Pacific (Los Angeles)" },
  { tz: "America/Anchorage", label: "Alaska" },
  { tz: "Pacific/Honolulu", label: "Hawaii" },
  { tz: "America/Toronto", label: "Canada Eastern (Toronto)" },
  { tz: "America/Winnipeg", label: "Canada Central (Winnipeg)" },
  { tz: "America/Edmonton", label: "Canada Mountain (Calgary)" },
  { tz: "America/Vancouver", label: "Canada Pacific (Vancouver)" },
  { tz: "America/Halifax", label: "Canada Atlantic (Halifax)" },
  { tz: "America/St_Johns", label: "Newfoundland" },
  { tz: "Europe/London", label: "UK (London)" },
  { tz: "Asia/Dubai", label: "UAE (Dubai)" },
  { tz: "Australia/Sydney", label: "Australia (Sydney)" },
  { tz: "Asia/Singapore", label: "Singapore" },
];

// Best guess for a lead's country (US → Eastern, Canada → Toronto). Shahid can change it.
const COUNTRY_ZONE: Record<string, string> = {
  IN: "Asia/Kolkata",
  US: "America/New_York",
  CA: "America/Toronto",
  GB: "Europe/London",
  AE: "Asia/Dubai",
  AU: "Australia/Sydney",
  NZ: "Pacific/Auckland",
  SG: "Asia/Singapore",
  SA: "Asia/Riyadh",
  QA: "Asia/Qatar",
  DE: "Europe/Berlin",
  FR: "Europe/Paris",
  IE: "Europe/Dublin",
};

export function isValidZone(tz: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function countryZone(country: string | null | undefined) {
  const code = (country ?? "IN").toUpperCase();
  if (COUNTRY_ZONE[code]) return COUNTRY_ZONE[code];
  try {
    // Chrome / Safari know every country's zones.
    const loc = new Intl.Locale(`en-${code}`) as Intl.Locale & { getTimeZones?: () => string[]; timeZones?: string[] };
    const zones = loc.getTimeZones?.() ?? loc.timeZones;
    if (zones?.[0]) return zones[0];
  } catch {}
  return TIMEZONE;
}

// "EST", "PDT", "IST", "GMT+4"
export function zoneAbbr(tz: string, at: Date = new Date()) {
  if (tz === TIMEZONE) return "IST";
  const part = (locale: string) =>
    new Intl.DateTimeFormat(locale, { timeZone: tz, timeZoneName: "short" })
      .formatToParts(at)
      .find((p) => p.type === "timeZoneName")?.value ?? "";
  try {
    const us = part("en-US");
    if (!us.startsWith("GMT")) return us;
    const gb = part("en-GB"); // BST, CET…
    return gb && !gb.startsWith("GMT+") && !gb.startsWith("GMT-") ? gb : us;
  } catch {
    return tz;
  }
}

// "America/New_York" → "New York"
function cityOf(tz: string) {
  return (tz.split("/").pop() ?? tz).replace(/_/g, " ");
}

export function zoneLabel(tz: string) {
  return COMMON_ZONES.find((z) => z.tz === tz)?.label ?? cityOf(tz);
}

// Options for the searchable timezone dropdown (common ones first, then every zone A–Z).
export function zoneOptions() {
  const now = new Date();
  const common = COMMON_ZONES.map((z) => ({ value: z.tz, label: z.label, hint: zoneAbbr(z.tz, now), search: z.tz }));
  let all: string[] = [];
  try {
    all = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.("timeZone") ?? [];
  } catch {}
  const seen = new Set(COMMON_ZONES.map((z) => z.tz));
  const rest = all
    .filter((tz) => !seen.has(tz) && tz.includes("/"))
    .map((tz) => ({ value: tz, label: `${cityOf(tz)} · ${tz.split("/")[0]}`, hint: zoneAbbr(tz, now), search: tz }))
    .sort((a, b) => a.label.localeCompare(b.label));
  return [...common, ...rest];
}

// ---------- wall time ↔ real moment ----------

function partsIn(at: Date, tz: string) {
  const p = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(at);
  const get = (t: string) => Number(p.find((x) => x.type === t)?.value ?? 0);
  return { y: get("year"), m: get("month"), d: get("day"), h: get("hour") % 24, mi: get("minute"), s: get("second") };
}

function offsetMs(at: Date, tz: string) {
  const p = partsIn(at, tz);
  const asUtc = Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s);
  return asUtc - Math.floor(at.getTime() / 1000) * 1000;
}

// "2026-12-10" + "11:00" in America/New_York → the real moment (handles daylight saving).
export function zonedToDate(date: string, time: string, tz: string) {
  const [y, m, d] = date.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, h, mi);
  const first = guess - offsetMs(new Date(guess), tz);
  const second = guess - offsetMs(new Date(first), tz);
  return new Date(second);
}

// A moment → { date: "YYYY-MM-DD", time: "HH:MM" } on the wall clock in tz.
export function dateParts(iso: string | Date, tz: string) {
  const p = partsIn(new Date(iso), tz);
  const pad = (n: number) => String(n).padStart(2, "0");
  return { date: `${p.y}-${pad(p.m)}-${pad(p.d)}`, time: `${pad(p.h)}:${pad(p.mi)}` };
}

// ---------- labels ----------

// "9:30 PM"
export function clockIn(iso: string | Date, tz: string) {
  return new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" }).format(new Date(iso));
}

// "9:30 PM IST · 11:00 AM EST" (client day added when it's a different date, e.g. "Wed 1:30 AM AEDT").
export function meetingTimeLabel(m: Pick<Meeting, "starts_at" | "client_timezone">) {
  const at = new Date(m.starts_at);
  const ist = `${clockIn(at, TIMEZONE)} IST`;
  if (!m.client_timezone || m.client_timezone === TIMEZONE || zoneAbbr(m.client_timezone, at) === "GMT+5:30") return ist;
  const istDay = dateParts(at, TIMEZONE).date;
  const theirDay = dateParts(at, m.client_timezone).date;
  const day =
    istDay === theirDay
      ? ""
      : new Intl.DateTimeFormat("en-US", { timeZone: m.client_timezone, weekday: "short" }).format(at) + " ";
  return `${ist} · ${day}${clockIn(at, m.client_timezone)} ${zoneAbbr(m.client_timezone, at)}`;
}

// "Today" / "Tomorrow" / "Yesterday" / "Thu, 10 Dec" (IST date).
export function meetingDayLabel(iso: string, today: string = todayISO()) {
  const day = todayISO(new Date(iso));
  if (day === today) return "Today";
  if (day === addDays(today, 1)) return "Tomorrow";
  if (day === addDays(today, -1)) return "Yesterday";
  return new Intl.DateTimeFormat("en-IN", { timeZone: TIMEZONE, weekday: "short", day: "numeric", month: "short" }).format(
    new Date(iso),
  );
}

export function meetingEnd(m: Pick<Meeting, "starts_at" | "duration">) {
  return new Date(m.starts_at).getTime() + m.duration * 60_000;
}

export type MeetingPhase = "upcoming" | "soon" | "live" | "ended";

// soon = starts within 15 minutes → Join button lights up.
export function meetingPhase(m: Pick<Meeting, "starts_at" | "duration">, now: number): MeetingPhase {
  const start = new Date(m.starts_at).getTime();
  if (now >= meetingEnd(m)) return "ended";
  if (now >= start) return "live";
  if (start - now <= 15 * 60_000) return "soon";
  return "upcoming";
}

function span(ms: number) {
  const mins = Math.max(0, Math.round(ms / 60_000));
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const r = mins % 60;
  if (h < 24) return r ? `${h}h ${r}m` : `${h}h`;
  const d = Math.round(h / 24);
  return `${d} day${d === 1 ? "" : "s"}`;
}

// "in 2h 15m" / "Starting now" / "Live · 18m left" / "Ended 5m ago"
export function countdownLabel(m: Pick<Meeting, "starts_at" | "duration">, now: number) {
  const start = new Date(m.starts_at).getTime();
  const end = meetingEnd(m);
  if (now >= end) return `Ended ${span(now - end)} ago`;
  if (now >= start) return `Live · ${span(end - now)} left`;
  if (start - now < 60_000) return "Starting now";
  return `in ${span(start - now)}`;
}

// "30 min" / "1 h" / "1 h 30 min"
export function durationLabel(min: number) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const r = min % 60;
  return r ? `${h} h ${r} min` : `${h} h`;
}

// Ended but no outcome logged yet → ask.
export function needsOutcome(m: Pick<Meeting, "starts_at" | "duration" | "outcome">, now: number) {
  return m.outcome === "scheduled" && now >= meetingEnd(m);
}

// Soonest first; meetings waiting for an outcome go before later ones.
export function sortMeetings<T extends Pick<Meeting, "starts_at">>(list: T[]) {
  return [...list].sort((a, b) => (a.starts_at < b.starts_at ? -1 : a.starts_at > b.starts_at ? 1 : 0));
}

// ---------- loading ----------

// Meetings starting from `fromIso` (and before `toIso`). missing = migration 006 not run yet.
export async function fetchMeetings(supabase: SupabaseClient, fromIso: string, toIso?: string) {
  let q = supabase.from("meetings").select(MEETING_COLUMNS).gte("starts_at", fromIso);
  if (toIso) q = q.lt("starts_at", toIso);
  const { data, error } = await q.order("starts_at", { ascending: true }).limit(500);
  const missing = Boolean(error && (error.code === "42P01" || error.code === "PGRST205"));
  return {
    meetings: ((data ?? []) as Meeting[]).map((m) => ({ ...m, duration: Number(m.duration) })),
    error: Boolean(error) && !missing,
    missing,
  };
}

// ---------- saving ----------

// Mark done / no-show. Done → logs a "Meeting" on the lead's timeline (Your move, follow up today).
// No-show → a note on the timeline.
export async function saveOutcome(
  supabase: SupabaseClient,
  meeting: Meeting,
  outcome: Exclude<MeetingOutcome, "scheduled">,
  lead: Lead | null,
): Promise<{ meeting: Meeting; lead: Lead | null } | { error: string }> {
  const { error } = await supabase.from("meetings").update({ outcome }).eq("id", meeting.id);
  if (error) return { error: "Couldn't save the outcome — check your connection." };
  const saved = { ...meeting, outcome };
  if (!lead) return { meeting: saved, lead: null };
  const res = await logActivity(
    supabase,
    lead,
    outcome === "done" ? "meeting" : "note",
    outcome === "done" ? `Meeting done: ${meeting.title}` : `No-show: ${meeting.title}`,
  );
  if ("error" in res) return { meeting: saved, lead };
  return { meeting: saved, lead: res.lead };
}

// Move the lead's stage after a meeting. Proposal → logged like everywhere else (date + next follow-up).
export async function moveStage(
  supabase: SupabaseClient,
  lead: Lead,
  status: LeadStatus,
): Promise<{ lead: Lead } | { error: string }> {
  if (lead.status === status) return { lead };
  if (status === "proposal") {
    const res = await logActivity(supabase, lead, "proposal_sent", null);
    return "error" in res ? { error: res.error } : { lead: res.lead };
  }
  const { data, error } = await supabase
    .from("leads")
    .update({ status })
    .eq("id", lead.id)
    .select(LEAD_COLUMNS)
    .single();
  if (error || !data) return { error: `Couldn't move ${lead.clinic_name} — check your connection.` };
  return { lead: data as Lead };
}
