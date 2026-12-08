// Daily time blocks (safe to import from server and client).
// A block's start/end is "HH:MM" or a prayer key, so blocks move with the prayer times.

import { addDays } from "./date";
import { PRAYERS, formatTime, prayerInstant, type PrayerKey, type PrayerTimes } from "./deen";

export const CATEGORIES = [
  { key: "deen", label: "Deen", color: "#fffacd" },
  { key: "leads", label: "Leads", color: "#d4291b" },
  { key: "build", label: "Build", color: "#9ca3af" },
  { key: "follow_ups", label: "Follow-ups", color: "#f5a524" },
  { key: "calls", label: "Calls", color: "#f97362" },
  { key: "other", label: "Other", color: "#55555c" },
] as const;

export type Category = (typeof CATEGORIES)[number]["key"];

export type TimeBlock = {
  id: string;
  title: string;
  start_time: string; // "HH:MM" | PrayerKey
  end_time: string;
  category: Category;
};

export const BLOCK_COLUMNS = "id, title, start_time, end_time, category";

// Default day, built around the prayer times.
export const DEFAULT_BLOCKS: Omit<TimeBlock, "id">[] = [
  { title: "Fajr + Quran", start_time: "fajr", end_time: "07:00", category: "deen" },
  { title: "Leads + India calls / WhatsApp", start_time: "09:30", end_time: "dhuhr", category: "leads" },
  { title: "Build client work", start_time: "dhuhr", end_time: "asr", category: "build" },
  { title: "US / Canada emails", start_time: "asr", end_time: "maghrib", category: "leads" },
  { title: "Follow-ups + payments", start_time: "maghrib", end_time: "isha", category: "follow_ups" },
  { title: "US / Canada calls", start_time: "isha", end_time: "23:30", category: "calls" },
];

export function categoryInfo(key: string) {
  return CATEGORIES.find((c) => c.key === key) ?? CATEGORIES[CATEGORIES.length - 1];
}

export function isPrayerKey(v: string): v is PrayerKey {
  return PRAYERS.some((p) => p.key === v);
}

export function isValidBlockTime(v: string) {
  return isPrayerKey(v) || /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
}

// "fajr" → today's Fajr time, "09:30" → "09:30".
export function resolveTime(t: string, times: PrayerTimes) {
  return isPrayerKey(t) ? times[t] : t;
}

// "Fajr · 5:40 AM" or "9:30 AM".
export function blockTimeLabel(t: string, times: PrayerTimes) {
  if (isPrayerKey(t)) return `${PRAYERS.find((p) => p.key === t)!.name} · ${formatTime(times[t])}`;
  return formatTime(t);
}

const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

export type PlacedBlock = TimeBlock & { start: number; end: number; date: string };

// Blocks on one day as exact moments. End before start → runs past midnight.
export function placeBlocks(blocks: TimeBlock[], date: string, times: PrayerTimes): PlacedBlock[] {
  return blocks
    .map((b) => {
      const s = resolveTime(b.start_time, times);
      const e = resolveTime(b.end_time, times);
      const start = prayerInstant(date, s);
      let end = prayerInstant(date, e);
      if (end <= start) end += 86_400_000;
      return { ...b, start, end, date };
    })
    .sort((a, b) => a.start - b.start);
}

// Blocks in the order of the day (by resolved start time).
export function sortBlocks(blocks: TimeBlock[], times: PrayerTimes) {
  return [...blocks].sort(
    (a, b) => minutes(resolveTime(a.start_time, times)) - minutes(resolveTime(b.start_time, times)),
  );
}

// What's on right now, and what's next (looks at yesterday too, for blocks past midnight).
export function blockAt(blocks: TimeBlock[], now: number, today: string, times: PrayerTimes) {
  const placed = [
    ...placeBlocks(blocks, addDays(today, -1), times),
    ...placeBlocks(blocks, today, times),
    ...placeBlocks(blocks, addDays(today, 1), times),
  ];
  const running = placed.filter((b) => b.start <= now && now < b.end);
  const current = running.length ? running.reduce((a, b) => (b.start > a.start ? b : a)) : null;
  const next = placed.find((b) => b.start > now && b !== current) ?? null;
  return { current, next };
}

// 95 min → "1h 35m", 20 → "20m".
export function formatDuration(ms: number) {
  const total = Math.max(0, Math.round(ms / 60_000));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

// Exact moment → "5:40 PM" in India.
export function clockLabel(ms: number) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
    .format(ms)
    .toUpperCase();
}
