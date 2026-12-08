// Command Center numbers (safe to import from server and client).

import type { ActivityType } from "./activity";
import { daysBetween, todayISO } from "./date";
import { STATUSES, isOpen, leadValueINR, type Lead, type LeadStatus } from "./leads";
import { toINR, type Payment, type Rates } from "./money";

// Things Shahid sends. A message = anything typed and sent; a call = a call.
export const OUTREACH_TYPES: ActivityType[] = ["whatsapp", "call", "email", "demo_sent", "proposal_sent"];
export const MESSAGE_TYPES: ActivityType[] = ["whatsapp", "email", "demo_sent", "proposal_sent"];

// No contact for this many days → "Gone cold".
export const COLD_AFTER_DAYS = 7;

// Start of today (12:00 AM IST) as an ISO timestamp.
export function startOfDayISO(today: string) {
  return new Date(`${today}T00:00:00+05:30`).toISOString();
}

// "Good morning" by the hour in India.
export function greeting(now: Date = new Date()) {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", hourCycle: "h23" }).format(now),
  );
  if (hour < 4) return "Late night";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

// A lead that needs you today: they replied, or the follow-up is due / overdue.
export function isDue(lead: Pick<Lead, "status" | "waiting_on" | "next_follow_up">, today: string) {
  if (!isOpen(lead.status)) return false;
  return lead.waiting_on === "me" || (lead.next_follow_up !== null && lead.next_follow_up <= today);
}

// They replied first → oldest overdue → due today.
export function sortMoves<T extends Pick<Lead, "waiting_on" | "next_follow_up" | "clinic_name">>(list: T[]) {
  return [...list].sort((a, b) => {
    const am = a.waiting_on === "me" ? 0 : 1;
    const bm = b.waiting_on === "me" ? 0 : 1;
    if (am !== bm) return am - bm;
    const ad = a.next_follow_up ?? "9999";
    const bd = b.next_follow_up ?? "9999";
    if (ad !== bd) return ad < bd ? -1 : 1;
    return a.clinic_name.localeCompare(b.clinic_name);
  });
}

// Whole days since the last contact (or since the lead was added, if never contacted).
export function daysSilent(lead: Pick<Lead, "last_contacted_at" | "created_at">, today: string) {
  return daysBetween(todayISO(new Date(lead.last_contacted_at ?? lead.created_at)), today);
}

// Open leads with no contact for 7+ days (leads already in Today's Moves are left out).
export function goneCold(leads: Lead[], today: string) {
  return leads
    .filter((l) => isOpen(l.status) && !isDue(l, today) && daysSilent(l, today) >= COLD_AFTER_DAYS)
    .sort((a, b) => daysSilent(b, today) - daysSilent(a, today));
}

// Average deal size in ₹: won leads' price → else paid website payments → else open leads' value.
export function averageDealINR(leads: Lead[], payments: Payment[], rates: Rates) {
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const won = leads.filter((l) => l.status === "won").map((l) => leadValueINR(l, rates)).filter((v) => v > 0);
  if (won.length) return { amount: avg(won), from: "won" as const };
  const paid = payments
    .filter((p) => p.type === "website" && p.status === "paid")
    .map((p) => toINR(p.amount, p.currency, rates))
    .filter((v) => v > 0);
  if (paid.length) return { amount: avg(paid), from: "paid" as const };
  const open = leads.filter((l) => isOpen(l.status)).map((l) => leadValueINR(l, rates)).filter((v) => v > 0);
  if (open.length) return { amount: avg(open), from: "pipeline" as const };
  return null;
}

export type StageRow = { key: LeadStatus; label: string; count: number; valueINR: number };

// Count + ₹ value per stage (open stages + Won).
export function pipelineByStage(leads: Lead[], rates: Rates): StageRow[] {
  return STATUSES.filter((s) => s.key !== "lost").map((s) => {
    const inStage = leads.filter((l) => l.status === s.key);
    return {
      key: s.key,
      label: s.label,
      count: inStage.length,
      valueINR: inStage.reduce((n, l) => n + leadValueINR(l, rates), 0),
    };
  });
}

// Last day of a YYYY-MM month, e.g. 31.
export function daysInMonth(today: string) {
  const [y, m] = today.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}
