// Weekly review numbers (safe to import from server and client).
// A week runs Monday → Sunday, in IST.

import type { ActivityType } from "./activity";
import { addDays, daysBetween, todayISO } from "./date";
import { MESSAGE_TYPES, OUTREACH_TYPES } from "./home";
import { toINR, type Currency, type Rates } from "./money";

// Inclusive YYYY-MM-DD range.
export type Range = { from: string; to: string };

// Monday of the week `iso` is in.
export function weekStart(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday
  return addDays(iso, -((dow + 6) % 7));
}

const fmt = (iso: string, opts: Intl.DateTimeFormatOptions) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { ...opts, timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
};

// "30 Nov – 6 Dec"
export function rangeLabel(r: Range) {
  return `${fmt(r.from, { day: "numeric", month: "short" })} – ${fmt(r.to, { day: "numeric", month: "short" })}`;
}

// "Mon–Tue" (or just "Mon")
export function weekdaysLabel(r: Range) {
  const a = fmt(r.from, { weekday: "short" });
  const b = fmt(r.to, { weekday: "short" });
  return a === b ? a : `${a}–${b}`;
}

// This week (Mon → today, or the whole week if it's in the past) and the week before it.
// While a week is still running it's compared with the SAME days of last week (fair comparison).
export function reviewRanges(monday: string, today: string) {
  const sunday = addDays(monday, 6);
  const running = today >= monday && today <= sunday;
  const thisWeek: Range = { from: monday, to: running ? today : sunday };
  const span = daysBetween(thisWeek.from, thisWeek.to);
  const lastMonday = addDays(monday, -7);
  const lastWeek: Range = { from: lastMonday, to: addDays(lastMonday, span) };
  return { thisWeek, lastWeek, running, sunday };
}

// ---------- rows the server loads ----------

export type ActivityRow = { lead_id: string; type: ActivityType; created_at: string };
export type WorkRow = { date: string; whatsapps: number | null; calls: number | null; emails: number | null };
export type MeetingRow = { starts_at: string; outcome: "scheduled" | "done" | "no_show" };
export type PaymentRow = { amount: number; currency: Currency; status: "pending" | "paid"; paid_date: string | null };
export type LeadRow = {
  id: string;
  niche: string | null;
  status: string;
  won_at: string | null;
  quote_amount: number | null;
  deal_value: number | null;
  quote_currency: Currency;
};
export type ScoreRow = { date: string; score: number };

export type ReviewRows = {
  activities: ActivityRow[];
  work: WorkRow[];
  meetings: MeetingRow[];
  payments: PaymentRow[];
  leads: LeadRow[];
  scores: ScoreRow[];
};

export type BestNiche = { name: string; contacted: number; replied: number; wins: number };

export type WeekStats = {
  messages: number;
  calls: number;
  replies: number; // "They replied" taps
  contacted: number; // different leads you messaged / called
  replied: number; // different leads that replied
  replyRate: number | null; // 0–1, null when nobody was contacted
  meetings: number; // meetings that happened
  noShows: number;
  proposals: number;
  wins: number;
  winValue: number; // ₹
  income: number; // ₹ paid
  scoreAvg: number | null;
  scoreDays: number;
  bestNiche: BestNiche | null;
};

const inRange = (day: string, r: Range) => day >= r.from && day <= r.to;
const istDay = (iso: string) => todayISO(new Date(iso));

export function weekStats(rows: ReviewRows, r: Range, rates: Rates): WeekStats {
  const acts = rows.activities.filter((a) => inRange(istDay(a.created_at), r));
  const work = rows.work.filter((w) => inRange(w.date, r));
  const extra = (k: "whatsapps" | "calls" | "emails") => work.reduce((n, w) => n + Number(w[k] ?? 0), 0);

  const outreach = acts.filter((a) => OUTREACH_TYPES.includes(a.type));
  const replies = acts.filter((a) => a.type === "they_replied");
  const contactedIds = new Set(outreach.map((a) => a.lead_id));
  const repliedIds = new Set(replies.map((a) => a.lead_id));

  const meetings = rows.meetings.filter((m) => inRange(istDay(m.starts_at), r));
  const won = rows.leads.filter((l) => l.won_at && inRange(istDay(l.won_at), r));
  const paid = rows.payments.filter((p) => p.status === "paid" && p.paid_date && inRange(p.paid_date, r));
  const scores = rows.scores.filter((s) => inRange(s.date, r));

  // Best niche: most wins, then most replies, then best reply rate (only niches that got a reply or a win).
  const byNiche = new Map<string, BestNiche>();
  const leadById = new Map(rows.leads.map((l) => [l.id, l]));
  const bump = (id: string, k: "contacted" | "replied" | "wins") => {
    const name = leadById.get(id)?.niche?.trim();
    if (!name) return;
    const key = name.toLowerCase();
    const n = byNiche.get(key) ?? { name, contacted: 0, replied: 0, wins: 0 };
    n[k]++;
    byNiche.set(key, n);
  };
  contactedIds.forEach((id) => bump(id, "contacted"));
  repliedIds.forEach((id) => bump(id, "replied"));
  won.forEach((l) => bump(l.id, "wins"));
  const rate = (n: BestNiche) => (n.contacted ? n.replied / n.contacted : 0);
  const bestNiche =
    [...byNiche.values()]
      .filter((n) => n.replied > 0 || n.wins > 0)
      .sort((a, b) => b.wins - a.wins || b.replied - a.replied || rate(b) - rate(a) || b.contacted - a.contacted)[0] ??
    null;

  return {
    messages: outreach.filter((a) => MESSAGE_TYPES.includes(a.type)).length + extra("whatsapps") + extra("emails"),
    calls: outreach.filter((a) => a.type === "call").length + extra("calls"),
    replies: replies.length,
    contacted: contactedIds.size,
    replied: repliedIds.size,
    replyRate: contactedIds.size ? Math.min(1, repliedIds.size / contactedIds.size) : null,
    meetings: meetings.filter((m) => m.outcome === "done").length,
    noShows: meetings.filter((m) => m.outcome === "no_show").length,
    proposals: acts.filter((a) => a.type === "proposal_sent").length,
    wins: won.length,
    winValue: won.reduce(
      (n, l) => n + toINR(Number(l.quote_amount ?? l.deal_value ?? 0), l.quote_currency, rates),
      0,
    ),
    income: paid.reduce((n, p) => n + toINR(Number(p.amount), p.currency, rates), 0),
    scoreAvg: scores.length ? Math.round(scores.reduce((n, s) => n + s.score, 0) / scores.length) : null,
    scoreDays: scores.length,
    bestNiche,
  };
}
