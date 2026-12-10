"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { Bar, CountUp } from "@/components/home/animated";
import { Stagger, StaggerItem } from "@/components/motion";
import { activityLabel, type ActivityType } from "@/lib/activity";
import { ACTION_LABEL, auditChanges, auditSummary, type AuditEntry } from "@/lib/audit";
import { TIMEZONE } from "@/lib/config";
import { addDays } from "@/lib/date";
import { GOOD_DAY, SCORE_PARTS, scoreWord, type DayScore } from "@/lib/day-score";
import { countryInfo } from "@/lib/leads";
import { meetingTimeLabel, durationLabel, type Meeting } from "@/lib/meetings";
import { TYPE_LABEL, formatMoney, inrHint, type Payment, type Rates } from "@/lib/money";
import { monthTitle, weekStart } from "@/lib/review";
import { RINGS, isHit, type DayCounts, type RingTargets } from "@/lib/targets";
import type { Task } from "@/lib/tasks";

export type DayAct = {
  id: string;
  lead_id: string;
  type: ActivityType;
  note: string | null;
  created_at: string;
  lead_name: string | null;
  follow_up: boolean;
};

type Props = {
  date: string;
  today: string;
  score: DayScore;
  scoreLive: boolean;
  targets: RingTargets;
  counts: DayCounts;
  prayers: { key: string; name: string; done: boolean }[];
  quran: { done: boolean; note: string | null };
  tasks: Task[];
  acts: DayAct[];
  meetings: (Meeting & { lead_name: string | null })[];
  payments: Payment[];
  paidINR: number;
  rates: Rates;
  newLeads: { id: string; name: string; niche: string | null; country: string }[];
  wins: { id: string; name: string }[];
  stageChanges: AuditEntry[];
  changes: AuditEntry[];
  auditReady: boolean;
};

function longDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}

function clock(iso: string) {
  return new Intl.DateTimeFormat("en-IN", { timeZone: TIMEZONE, hour: "numeric", minute: "2-digit" }).format(new Date(iso));
}

// ---------- header with ‹ › ----------
function DayHeader({ date, today }: { date: string; today: string }) {
  const next = addDays(date, 1);
  return (
    <header className="mb-8 md:mb-10">
      <Link href={`/calendar?month=${date.slice(0, 7)}`} className="text-sm text-muted transition-colors hover:text-ink">
        ← {monthTitle(date)}
      </Link>
      <div className="mt-1 flex items-center justify-between gap-3">
        <h1 className="min-w-0 truncate text-3xl font-semibold tracking-tight text-ink md:text-4xl">
          {date === today ? "Today" : longDate(date)}
        </h1>
        <div className="flex shrink-0 gap-1.5">
          <Arrow href={`/calendar/${addDays(date, -1)}`} label="Previous day" dir="prev" />
          <Arrow href={next > today ? null : `/calendar/${next}`} label="Next day" dir="next" />
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {date === today && <span className="text-muted">{longDate(date)}</span>}
        <Link href={`/review?period=week&date=${weekStart(date)}`} className="text-chiffon/90 hover:text-chiffon">
          Week review →
        </Link>
        <Link href={`/review?period=day&date=${date}`} className="text-chiffon/90 hover:text-chiffon">
          Day report / PDF →
        </Link>
      </div>
    </header>
  );
}

function Arrow({ href, label, dir }: { href: string | null; label: string; dir: "prev" | "next" }) {
  const icon = (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={dir === "prev" ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} />
    </svg>
  );
  const cls = "grid h-10 w-10 place-items-center rounded-xl border border-line transition-colors";
  if (!href)
    return (
      <span aria-disabled aria-label={label} className={`${cls} text-muted/30`}>
        {icon}
      </span>
    );
  return (
    <Link href={href} scroll={false} aria-label={label} className={`${cls} text-muted hover:text-ink`}>
      {icon}
    </Link>
  );
}

function Card({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-card p-5 md:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight text-ink">{title}</h2>
        {aside && <span className="text-xs tabular-nums text-muted">{aside}</span>}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

const Empty = ({ children }: { children: React.ReactNode }) => <p className="text-sm text-muted">{children}</p>;

// ---------- the day ----------
export function DayView(p: Props) {
  const isToday = p.date === p.today;
  const tasksDone = p.tasks.filter((t) => t.done).length;
  const msgs = p.acts.filter((a) => a.type === "whatsapp" || a.type === "email" || a.type === "demo_sent" || a.type === "proposal_sent").length;
  const calls = p.acts.filter((a) => a.type === "call").length;

  return (
    <>
      <DayHeader date={p.date} today={p.today} />
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        <Stagger className="space-y-5">
          {/* Day Score */}
          <StaggerItem>
            <Card title="Day Score" aside={isToday ? "So far" : p.scoreLive ? "Worked out now" : "Saved at midnight"}>
              <div className="flex items-end gap-5">
                <div className="shrink-0">
                  <p className="leading-none">
                    <CountUp
                      value={p.score.score}
                      className={`text-5xl font-semibold ${p.score.score >= GOOD_DAY ? "text-chiffon" : "text-ink"}`}
                    />
                    <span className="ml-1 text-sm text-muted">/100</span>
                  </p>
                  <p className="mt-2 text-xs text-muted">{scoreWord(p.score.score)}</p>
                </div>
                <ul className="min-w-0 flex-1 space-y-2">
                  {SCORE_PARTS.map((part) => (
                    <li key={part.key}>
                      <span className="flex justify-between text-[11px] text-muted">
                        <span>{part.label}</span>
                        <span className="tabular-nums">
                          {p.score[part.key]}/{part.max}
                        </span>
                      </span>
                      <Bar value={p.score[part.key] / part.max} hit={p.score[part.key] >= part.max} className="mt-1 h-1.5" />
                    </li>
                  ))}
                </ul>
              </div>
            </Card>
          </StaggerItem>

          {/* Targets vs done */}
          <StaggerItem>
            <Card title="Targets vs done" aside={p.counts.extras > 0 ? `incl. ${p.counts.extras} added by hand` : undefined}>
              <ul className="space-y-3.5">
                {RINGS.map(({ key, label }) => {
                  const done = p.counts[key];
                  const target = p.targets[key];
                  const hit = isHit(done, target);
                  const pct = target > 0 ? Math.min(1, done / target) : done > 0 ? 1 : 0;
                  return (
                    <li key={key}>
                      <span className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="text-ink">{label}</span>
                        <span className={`tabular-nums ${hit ? "font-semibold text-hit" : "text-muted"}`}>
                          {done} / {target > 0 ? target : "—"}
                          {hit && " ✓"}
                        </span>
                      </span>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-line">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${pct * 100}%` }}
                          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
                          className={`h-full rounded-full ${hit ? "bg-hit" : "bg-accent"}`}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-4 text-[11px] text-muted/80">Judged against the targets you had on this day.</p>
            </Card>
          </StaggerItem>

          {/* Deen */}
          <StaggerItem>
            <Card title="Prayers + Quran" aside={`${p.prayers.filter((x) => x.done).length}/5`}>
              <div className="flex flex-wrap gap-2">
                {[...p.prayers, { key: "quran", name: "Quran", done: p.quran.done }].map((x) => (
                  <span
                    key={x.key}
                    className={`flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm ${
                      x.done ? "border-chiffon/30 bg-chiffon/10 text-chiffon" : "border-line text-muted"
                    }`}
                  >
                    <span aria-hidden>{x.done ? "✓" : "○"}</span>
                    {x.name}
                    <span className="sr-only">{x.done ? "done" : "missed"}</span>
                  </span>
                ))}
              </div>
              {p.quran.note && <p className="mt-3 text-sm text-muted">Quran: {p.quran.note}</p>}
            </Card>
          </StaggerItem>

          {/* Tasks */}
          <StaggerItem>
            <Card title="Tasks" aside={p.tasks.length ? `${tasksDone} of ${p.tasks.length} done` : undefined}>
              {p.tasks.length === 0 ? (
                <Empty>No tasks planned.</Empty>
              ) : (
                <ul className="space-y-1.5">
                  {p.tasks.map((t) => (
                    <li key={t.id} className="flex items-center gap-2.5 text-sm">
                      <span
                        aria-hidden
                        className={`grid h-5 w-5 shrink-0 place-items-center rounded-md text-[11px] ${
                          t.done ? "bg-chiffon text-[#0b0b0c]" : isToday ? "border border-line" : "bg-accent/25 text-accent-soft"
                        }`}
                      >
                        {t.done ? "✓" : isToday ? "" : "✕"}
                      </span>
                      <span className={`min-w-0 flex-1 truncate ${t.done ? "text-muted line-through" : "text-ink"}`}>{t.title}</span>
                      <span className="shrink-0 text-[11px] text-muted">{t.done ? "Done" : isToday ? "Open" : "Missed"}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </StaggerItem>
        </Stagger>

        <Stagger className="space-y-5">
          {/* Activity */}
          <StaggerItem>
            <Card
              title="Calls, messages, follow-ups"
              aside={p.acts.length ? `${msgs} msg · ${calls} call · ${p.counts.follow_ups} follow-up` : undefined}
            >
              {p.acts.length === 0 ? (
                <Empty>Nothing logged on leads this day.</Empty>
              ) : (
                <ul className="divide-y divide-line/70">
                  {p.acts.map((a) => (
                    <li key={a.id} className="py-2.5">
                      <div className="flex items-center gap-3">
                        <span className="w-16 shrink-0 text-xs tabular-nums text-muted">{clock(a.created_at)}</span>
                        <Link href={`/leads?lead=${a.lead_id}`} className="min-w-0 flex-1 truncate text-sm text-ink hover:text-chiffon">
                          {a.lead_name ?? "Deleted lead"}
                        </Link>
                        <span className="shrink-0 text-xs text-muted">
                          {activityLabel(a.type)}
                          {a.follow_up && (
                            <span className="ml-1 rounded-full bg-chiffon/10 px-1.5 py-0.5 text-[10px] text-chiffon">Follow-up</span>
                          )}
                        </span>
                      </div>
                      {a.note && <p className="ml-[76px] mt-0.5 truncate text-xs text-muted/80">{a.note}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </StaggerItem>

          {/* Meetings */}
          <StaggerItem>
            <Card title="Meetings" aside={p.meetings.length ? String(p.meetings.length) : undefined}>
              {p.meetings.length === 0 ? (
                <Empty>No meetings.</Empty>
              ) : (
                <ul className="space-y-2">
                  {p.meetings.map((m) => (
                    <li key={m.id} className="rounded-xl border border-line bg-base/40 px-4 py-3">
                      <span className="flex items-start justify-between gap-3">
                        <span className="min-w-0 truncate text-[15px] font-medium text-ink">{m.title}</span>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            m.outcome === "done"
                              ? "bg-chiffon/10 text-chiffon"
                              : m.outcome === "no_show"
                                ? "bg-accent/15 text-accent-soft"
                                : "bg-line text-muted"
                          }`}
                        >
                          {m.outcome === "done" ? "Happened" : m.outcome === "no_show" ? "No-show" : "Scheduled"}
                        </span>
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-muted">
                        {meetingTimeLabel(m)} · {durationLabel(m.duration)}
                        {m.lead_name && ` · ${m.lead_name}`}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </StaggerItem>

          {/* Pipeline: new leads, stage changes, wins */}
          <StaggerItem>
            <Card title="Pipeline moves">
              {p.newLeads.length + p.stageChanges.length + p.wins.length === 0 ? (
                <Empty>{p.auditReady ? "No new leads or stage changes." : "No new leads. Stage changes show after migration 008."}</Empty>
              ) : (
                <ul className="space-y-2 text-sm">
                  {p.wins.map((w) => (
                    <li key={`win-${w.id}`} className="flex items-center gap-2">
                      <span className="rounded-full bg-hit/15 px-2 py-0.5 text-[11px] font-semibold text-hit">Won</span>
                      <Link href={`/leads?lead=${w.id}`} className="min-w-0 truncate text-ink hover:text-chiffon">
                        {w.name}
                      </Link>
                    </li>
                  ))}
                  {p.stageChanges.map((e) => (
                    <li key={e.id} className="flex items-center gap-3">
                      <span className="w-16 shrink-0 text-xs tabular-nums text-muted">{clock(e.created_at)}</span>
                      <span className="min-w-0 flex-1 truncate text-ink">{e.label}</span>
                      <span className="shrink-0 text-xs text-muted">{auditSummary(e)}</span>
                    </li>
                  ))}
                  {p.newLeads.map((l) => (
                    <li key={`new-${l.id}`} className="flex items-center gap-2">
                      <span className="rounded-full bg-line px-2 py-0.5 text-[11px] font-medium text-muted">New</span>
                      <Link href={`/leads?lead=${l.id}`} className="min-w-0 truncate text-ink hover:text-chiffon">
                        {countryInfo(l.country).flag} {l.name}
                      </Link>
                      {l.niche && <span className="shrink-0 text-xs text-muted">{l.niche}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </StaggerItem>

          {/* Money */}
          <StaggerItem>
            <Card title="Money received" aside={p.payments.length ? formatMoney(Math.round(p.paidINR), "INR") : undefined}>
              {p.payments.length === 0 ? (
                <Empty>No payments received.</Empty>
              ) : (
                <ul className="space-y-1.5">
                  {p.payments.map((x) => (
                    <li key={x.id} className="flex items-center justify-between gap-3 text-sm">
                      <span className="min-w-0 truncate text-ink">
                        {x.client_name} <span className="text-xs text-muted">· {TYPE_LABEL[x.type]}</span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block font-semibold tabular-nums text-chiffon">{formatMoney(x.amount, x.currency)}</span>
                        {inrHint(x.amount, x.currency, p.rates) && (
                          <span className="block text-[11px] tabular-nums text-muted">{inrHint(x.amount, x.currency, p.rates)}</span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </StaggerItem>

          {/* Audit log */}
          <StaggerItem>
            <Card title="Changes" aside={p.changes.length ? String(p.changes.length) : undefined}>
              {!p.auditReady ? (
                <Empty>Run migration 008 to start the change log.</Empty>
              ) : p.changes.length === 0 ? (
                <Empty>No edits this day.</Empty>
              ) : (
                <ul className="divide-y divide-line/70">
                  {p.changes.map((e) => {
                    const lines = auditChanges(e);
                    const summary = auditSummary(e);
                    return (
                      <li key={e.id} className="py-2.5">
                        <div className="flex items-center gap-3">
                          <span className="w-16 shrink-0 text-xs tabular-nums text-muted">{clock(e.created_at)}</span>
                          <span className="min-w-0 flex-1 truncate text-sm text-ink">
                            {ACTION_LABEL[e.action]}
                            {e.label && e.action !== "targets_changed" && <span className="text-muted"> · {e.label}</span>}
                          </span>
                        </div>
                        {summary && <p className="ml-[76px] mt-0.5 truncate text-xs text-muted">{summary}</p>}
                        {lines.map((l, i) => (
                          <p key={i} className="ml-[76px] mt-0.5 break-words text-xs text-muted">
                            {l}
                          </p>
                        ))}
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </StaggerItem>
        </Stagger>
      </div>
    </>
  );
}

export function FutureDay({ date, today }: { date: string; today: string }) {
  return (
    <>
      <DayHeader date={date} today={today} />
      <div className="rounded-2xl border border-line bg-card p-6 text-sm text-muted">
        This day hasn&apos;t happened yet. <Link href={`/calendar/${today}`} className="text-chiffon">Go to today →</Link>
      </div>
    </>
  );
}

export function DaySkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="skeleton">
      <div className="mb-8 md:mb-10">
        <div className="h-4 w-32 rounded-full bg-line/70" />
        <div className="mt-3 h-9 w-64 rounded-full bg-line/70" />
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="space-y-5">
          <div className="h-44 rounded-2xl border border-line bg-card" />
          <div className="h-60 rounded-2xl border border-line bg-card" />
        </div>
        <div className="space-y-5">
          <div className="h-72 rounded-2xl border border-line bg-card" />
          <div className="h-32 rounded-2xl border border-line bg-card" />
        </div>
      </div>
    </div>
  );
}
