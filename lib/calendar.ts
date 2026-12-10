// Calendar archive helpers (safe to import from server and client).

import { addDays } from "./date";
import { GOOD_DAY } from "./day-score";
import { monthEnd, monthStart, weekStart } from "./review";

// Weeks (Mon → Sun) covering the month, including the spill-over days of the months around it.
export function monthWeeks(anyDayInMonth: string) {
  const first = monthStart(anyDayInMonth);
  const last = monthEnd(first);
  const weeks: string[][] = [];
  for (let monday = weekStart(first); monday <= last; monday = addDays(monday, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(monday, i)));
  }
  return weeks;
}

// Heatmap colour for a Day Score (null = no score).
export function heatClass(score: number | null) {
  if (score === null) return "bg-base/40";
  if (score >= 85) return "bg-chiffon/80 text-[#0b0b0c]";
  if (score >= GOOD_DAY) return "bg-chiffon/40 text-ink";
  if (score >= 50) return "bg-accent/40 text-ink";
  return "bg-accent/20 text-ink";
}

export const HEAT_LEGEND = [
  { label: "<50", cls: "bg-accent/20" },
  { label: "50+", cls: "bg-accent/40" },
  { label: `${GOOD_DAY}+`, cls: "bg-chiffon/40" },
  { label: "85+", cls: "bg-chiffon/80" },
];

// "2026-12" ↔ first day
export function monthKey(iso: string) {
  return iso.slice(0, 7);
}
