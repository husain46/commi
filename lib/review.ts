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

// ---------- any period: Day / Week / Month / Custom ----------

export type Period = "day" | "week" | "month" | "custom";

export const PERIODS: { key: Period; label: string }[] = [
  { key: "day", label: "Day" },
  { key: "week", label: "Week" },
  { key: "month", label: "Month" },
  { key: "custom", label: "Custom" },
];

export type PeriodView = {
  period: Period;
  title: string; // "Thu, 10 Dec 2026" / "7 – 13 Dec" / "December 2026" / "1 Nov – 10 Dec"
  current: Range; // what's counted (ends today while the period is still running)
  previous: Range; // what it's compared with
  running: boolean;
  compareNote: string;
  prevWord: string; // "yesterday", "last week", "last month", "the period before"
  prevHref: string;
  nextHref: string | null; // null = can't go into the future
  anchor: string; // first day of the full period
  end: string; // last day of the full period
};

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const validDay = (v: string | undefined) => (v && ISO.test(v) && !Number.isNaN(Date.parse(v)) ? v : null);

export function monthStart(iso: string) {
  return `${iso.slice(0, 7)}-01`;
}

export function monthEnd(iso: string) {
  const [y, m] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
}

// "December 2026"
export function monthTitle(iso: string) {
  return fmt(monthStart(iso), { month: "long", year: "numeric" });
}

// "Thu, 10 Dec 2026"
export function dayTitle(iso: string) {
  return fmt(iso, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

// Read ?period=…&date=…&from=…&to=… (and the old ?week=…) into one view. Never in the future.
export function periodView(
  q: { period?: string; date?: string; from?: string; to?: string; week?: string },
  today: string,
): PeriodView {
  const period: Period =
    q.period === "day" || q.period === "month" || q.period === "custom" || q.period === "week" ? q.period : "week";
  const clamp = (d: string) => (d > today ? today : d);

  if (period === "day") {
    const d = clamp(validDay(q.date) ?? today);
    const prev = addDays(d, -1);
    return {
      period,
      title: dayTitle(d),
      current: { from: d, to: d },
      previous: { from: prev, to: prev },
      running: d === today,
      compareNote: d === today ? "Today so far vs all of yesterday" : `vs the day before (${fmt(prev, { weekday: "short", day: "numeric", month: "short" })})`,
      prevWord: d === today ? "yesterday" : "the day before",
      prevHref: `/review?period=day&date=${prev}`,
      nextHref: d >= today ? null : `/review?period=day&date=${addDays(d, 1)}`,
      anchor: d,
      end: d,
    };
  }

  if (period === "month") {
    const raw = q.date && /^\d{4}-\d{2}$/.test(q.date) ? `${q.date}-01` : (validDay(q.date) ?? today);
    const first = monthStart(clamp(raw));
    const last = monthEnd(first);
    const running = today >= first && today <= last;
    const current: Range = { from: first, to: running ? today : last };
    const prevFirst = monthStart(addDays(first, -1));
    const prevLast = monthEnd(prevFirst);
    const span = daysBetween(current.from, current.to);
    const prevTo = addDays(prevFirst, span) > prevLast ? prevLast : addDays(prevFirst, span);
    const previous: Range = running ? { from: prevFirst, to: prevTo } : { from: prevFirst, to: prevLast };
    const nextFirst = addDays(last, 1);
    return {
      period,
      title: monthTitle(first),
      current,
      previous,
      running,
      compareNote: running
        ? `So far (${rangeLabel(current)}) vs the same days last month`
        : `vs ${monthTitle(prevFirst)}`,
      prevWord: "last month",
      prevHref: `/review?period=month&date=${prevFirst.slice(0, 7)}`,
      nextHref: nextFirst > today ? null : `/review?period=month&date=${nextFirst.slice(0, 7)}`,
      anchor: first,
      end: last,
    };
  }

  if (period === "custom") {
    let from = clamp(validDay(q.from) ?? addDays(today, -29));
    let to = clamp(validDay(q.to) ?? today);
    if (from > to) [from, to] = [to, from];
    // Max one year per report (keeps it fast on phone).
    if (daysBetween(from, to) > 365) from = addDays(to, -365);
    const len = daysBetween(from, to) + 1;
    const previous: Range = { from: addDays(from, -len), to: addDays(from, -1) };
    const nextFrom = addDays(to, 1);
    return {
      period,
      title: `${fmt(from, { day: "numeric", month: "short", year: from.slice(0, 4) === to.slice(0, 4) ? undefined : "numeric" })} – ${fmt(to, { day: "numeric", month: "short", year: "numeric" })}`,
      current: { from, to },
      previous,
      running: to === today,
      compareNote: `${len} day${len === 1 ? "" : "s"} vs the ${len} days before (${rangeLabel(previous)})`,
      prevWord: "the period before",
      prevHref: `/review?period=custom&from=${previous.from}&to=${previous.to}`,
      nextHref: nextFrom > today ? null : `/review?period=custom&from=${nextFrom}&to=${clamp(addDays(to, len))}`,
      anchor: from,
      end: to,
    };
  }

  // Week (Mon–Sun). ?week= or ?date= is any day of the week.
  const thisMonday = weekStart(today);
  const asked = validDay(q.week) ?? validDay(q.date);
  const monday = asked ? (weekStart(asked) > thisMonday ? thisMonday : weekStart(asked)) : thisMonday;
  const { thisWeek, lastWeek, running, sunday } = reviewRanges(monday, today);
  return {
    period: "week",
    title: rangeLabel({ from: monday, to: sunday }),
    current: thisWeek,
    previous: lastWeek,
    running,
    compareNote: running
      ? `So far (${weekdaysLabel(thisWeek)}) vs the same days last week`
      : `vs the week before (${rangeLabel(lastWeek)})`,
    prevWord: "last week",
    prevHref: `/review?period=week&date=${addDays(monday, -7)}`,
    nextHref: monday === thisMonday ? null : `/review?period=week&date=${addDays(monday, 7)}`,
    anchor: monday,
    end: sunday,
  };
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

// Works for any range (day, week, month, custom).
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

export const periodStats = weekStats;
