import { TIMEZONE } from "./config";

// Today's date as YYYY-MM-DD in Asia/Kolkata (used for DB rows).
export function todayISO(now: Date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

// e.g. "Tuesday, 1 December"
export function todayLabel(now: Date = new Date()) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: TIMEZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(now);
}

// Move a YYYY-MM-DD date by n days (calendar math only, no timezone drift).
export function addDays(iso: string, n: number) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

// "Tue" style short weekday for a YYYY-MM-DD date.
export function weekdayShort(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { weekday: "short", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}

// Whole days from `from` to `to` (both YYYY-MM-DD). Negative if `to` is earlier.
export function daysBetween(from: string, to: string) {
  const utc = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((utc(to) - utc(from)) / 86_400_000);
}
