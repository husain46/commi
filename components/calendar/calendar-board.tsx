"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { Stagger, StaggerItem } from "@/components/motion";
import { ReviewIcon } from "@/components/nav-icons";
import { ReviewTiles } from "@/components/review/review-board";
import { HEAT_LEGEND, heatClass } from "@/lib/calendar";
import type { PeriodView, WeekStats } from "@/lib/review";
import { rangeLabel } from "@/lib/review";

export type DayMark = { score: number | null; meetings: number; wins: number };

type Props = {
  view: PeriodView;
  today: string;
  weeks: string[][];
  marks: Record<string, DayMark>;
  current: WeekStats;
  previous: WeekStats;
  winsReady: boolean;
  loadError: boolean;
};

const DOW = ["M", "T", "W", "T", "F", "S", "S"];
const ease = [0.22, 1, 0.36, 1] as const;

// Month grid (heatmap by Day Score, dots for meetings + wins) and the month summary.
export function CalendarBoard({ view, today, weeks, marks, current, previous, winsReady, loadError }: Props) {
  const month = view.anchor.slice(0, 7);
  const prevMonth = view.prevHref.split("date=")[1];
  const nextMonth = view.nextHref?.split("date=")[1] ?? null;

  return (
    <Stagger key={month}>
      {loadError && (
        <StaggerItem>
          <p role="alert" className="mb-5 rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-chiffon">
            Couldn&apos;t load everything. Refresh to try again.
          </p>
        </StaggerItem>
      )}

      <StaggerItem>
        <section className="rounded-2xl border border-line bg-card p-4 md:p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 px-1">
              <h2 className="truncate text-lg font-semibold tracking-tight text-ink md:text-xl">{view.title}</h2>
              <p className="text-xs text-muted">Tap a day to open it · tap ▸ for that week&apos;s review</p>
            </div>
            <div className="flex shrink-0 gap-1.5">
              <MonthLink href={`/calendar?month=${prevMonth}`} label="Previous month" dir="prev" />
              <MonthLink href={nextMonth ? `/calendar?month=${nextMonth}` : null} label="Next month" dir="next" />
            </div>
          </div>

          {/* weekday header */}
          <div className="mt-5 grid grid-cols-[28px_repeat(7,minmax(0,1fr))] gap-1.5 md:grid-cols-[36px_repeat(7,minmax(0,1fr))] md:gap-2">
            <span />
            {DOW.map((d, i) => (
              <span key={i} className="text-center text-[11px] font-medium text-muted">
                {d}
              </span>
            ))}
          </div>

          <div className="mt-1.5 space-y-1.5 md:space-y-2">
            {weeks.map((week, wi) => (
              <div
                key={week[0]}
                className="grid grid-cols-[28px_repeat(7,minmax(0,1fr))] gap-1.5 md:grid-cols-[36px_repeat(7,minmax(0,1fr))] md:gap-2"
              >
                {week[0] <= today ? (
                  <Link
                    href={`/review?period=week&date=${week[0]}`}
                    aria-label={`Review the week of ${rangeLabel({ from: week[0], to: week[6] })}`}
                    title="Week review"
                    className="grid place-items-center rounded-lg text-muted transition-colors hover:bg-base hover:text-chiffon"
                  >
                    <ReviewIcon className="h-4 w-4" />
                  </Link>
                ) : (
                  <span />
                )}
                {week.map((d, di) => (
                  <DayCell
                    key={d}
                    date={d}
                    inMonth={d.slice(0, 7) === month}
                    isToday={d === today}
                    future={d > today}
                    mark={marks[d]}
                    delay={(wi * 7 + di) * 0.012}
                  />
                ))}
              </div>
            ))}
          </div>

          {/* legend */}
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 px-1 text-[11px] text-muted">
            <span className="flex items-center gap-1.5">
              Day Score
              {HEAT_LEGEND.map((l) => (
                <span key={l.label} className="flex items-center gap-1">
                  <span className={`h-3 w-3 rounded ${l.cls}`} />
                  {l.label}
                </span>
              ))}
            </span>
            <span className="flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-ink/80" /> Meeting
            </span>
            <span className="flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-hit" /> Win
            </span>
          </div>
        </section>
      </StaggerItem>

      {/* ---------- month summary ---------- */}
      <StaggerItem>
        <section className="mt-5 rounded-2xl border border-line bg-card p-5 md:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold tracking-tight text-ink">Month summary</h2>
              <p className="text-xs text-muted">{view.compareNote}</p>
            </div>
            <Link
              href={`/review?period=month&date=${month}`}
              className="flex h-10 shrink-0 items-center rounded-xl border border-line px-3.5 text-sm font-medium text-chiffon transition-colors hover:border-accent/60"
            >
              Full report / PDF →
            </Link>
          </div>
          <ReviewTiles c={current} p={previous} prevWord={view.prevWord} winsReady={winsReady} />
        </section>
      </StaggerItem>
    </Stagger>
  );
}

function DayCell({
  date,
  inMonth,
  isToday,
  future,
  mark,
  delay,
}: {
  date: string;
  inMonth: boolean;
  isToday: boolean;
  future: boolean;
  mark: DayMark | undefined;
  delay: number;
}) {
  const day = Number(date.slice(8));
  const score = mark?.score ?? null;
  const inner = (
    <>
      <span className="text-xs font-medium tabular-nums md:text-sm">{day}</span>
      {score !== null && <span className="hidden text-[10px] tabular-nums opacity-70 sm:block">{score}</span>}
      <span className="absolute inset-x-0 bottom-1 flex justify-center gap-0.5">
        {Array.from({ length: Math.min(3, mark?.meetings ?? 0) }).map((_, i) => (
          <span key={`m${i}`} className="h-1 w-1 rounded-full bg-ink/80" />
        ))}
        {Array.from({ length: Math.min(3, mark?.wins ?? 0) }).map((_, i) => (
          <span key={`w${i}`} className="h-1 w-1 rounded-full bg-hit" />
        ))}
      </span>
    </>
  );
  const cls = `relative flex aspect-square flex-col items-center justify-center rounded-lg transition-[transform,box-shadow] ${
    future ? "bg-base/20 text-muted/40" : heatClass(score)
  } ${inMonth ? "" : "opacity-35"} ${isToday ? "ring-2 ring-accent ring-offset-2 ring-offset-card" : ""}`;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.35, ease, delay }}
      className="min-w-0"
    >
      {future ? (
        <span className={cls}>{inner}</span>
      ) : (
        <Link
          href={`/calendar/${date}`}
          aria-label={`Open ${date}${score !== null ? `, Day Score ${score}` : ""}`}
          className={`${cls} hover:scale-[1.04] active:scale-95`}
        >
          {inner}
        </Link>
      )}
    </motion.div>
  );
}

function MonthLink({ href, label, dir }: { href: string | null; label: string; dir: "prev" | "next" }) {
  const icon = (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={dir === "prev" ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} />
    </svg>
  );
  const cls = "grid h-10 w-10 place-items-center rounded-xl border border-line transition-colors";
  if (!href)
    return (
      <span aria-disabled className={`${cls} text-muted/30`} aria-label={label}>
        {icon}
      </span>
    );
  return (
    <Link href={href} scroll={false} aria-label={label} className={`${cls} text-muted hover:text-ink`}>
      {icon}
    </Link>
  );
}
