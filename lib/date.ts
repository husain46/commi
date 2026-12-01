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
