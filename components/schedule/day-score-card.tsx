"use client";

import { motion } from "framer-motion";
import { Bar, CountUp } from "@/components/home/animated";
import { weekdayShort } from "@/lib/date";
import { GOOD_DAY, SCORE_PARTS, scoreWord, type DayScore } from "@/lib/day-score";

const ease = [0.22, 1, 0.36, 1] as const;

// Yesterday's Day Score, what it's made of, and the last 7 days.
export function DayScoreCard({ scores, streak }: { scores: (DayScore | null)[]; streak: number }) {
  const y = scores[0];
  const week = [...scores].reverse(); // oldest → yesterday
  const avgList = scores.filter((s): s is DayScore => s !== null);
  const avg = avgList.length ? Math.round(avgList.reduce((n, s) => n + s.score, 0) / avgList.length) : null;

  return (
    <section className="rounded-2xl border border-line bg-card p-5 md:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight text-ink">Day Score</h2>
        <span className="text-xs text-muted">
          {streak > 0 ? (
            <>
              <span className="font-semibold text-chiffon">{streak}</span>-day streak ({GOOD_DAY}+)
            </>
          ) : (
            `Score ${GOOD_DAY}+ to start a streak`
          )}
        </span>
      </div>

      {y ? (
        <div className="mt-4 flex items-end gap-5">
          <div className="shrink-0">
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted">Yesterday</p>
            <p className="mt-1 leading-none">
              <CountUp value={y.score} className={`text-5xl font-semibold ${y.score >= GOOD_DAY ? "text-chiffon" : "text-ink"}`} />
              <span className="ml-1 text-sm text-muted">/100</span>
            </p>
            <p className="mt-2 text-xs text-muted">{scoreWord(y.score)}</p>
          </div>
          <ul className="min-w-0 flex-1 space-y-2">
            {SCORE_PARTS.map((p) => (
              <li key={p.key}>
                <span className="flex justify-between text-[11px] text-muted">
                  <span>{p.label}</span>
                  <span className="tabular-nums">
                    {y[p.key]}/{p.max}
                  </span>
                </span>
                <Bar value={y[p.key] / p.max} hit={y[p.key] >= p.max} className="mt-1 h-1.5" />
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="mt-4 text-sm text-muted">Your first score shows up tomorrow.</p>
      )}

      <div className="mt-5">
        <div className="flex h-16 items-end gap-1.5">
          {week.map((d, i) => (
            <div key={d?.date ?? i} className="flex h-full flex-1 flex-col justify-end">
              {d ? (
                <motion.div
                  title={`${weekdayShort(d.date)}: ${d.score}`}
                  initial={{ height: 0 }}
                  animate={{ height: `${Math.max(6, d.score)}%` }}
                  transition={{ duration: 0.8, ease, delay: 0.1 + i * 0.05 }}
                  className={`w-full rounded-md ${d.score >= GOOD_DAY ? "bg-chiffon" : "bg-accent"} ${i === week.length - 1 ? "" : "opacity-70"}`}
                />
              ) : (
                <div className="h-[6%] w-full rounded-md bg-line" />
              )}
            </div>
          ))}
        </div>
        <div className="mt-1.5 flex gap-1.5">
          {week.map((d, i) => (
            <span key={d?.date ?? i} className="flex-1 text-center text-[10px] text-muted">
              {d ? (
                <>
                  <span className="block tabular-nums text-ink/80">{d.score}</span>
                  {weekdayShort(d.date)}
                </>
              ) : (
                "–"
              )}
            </span>
          ))}
        </div>
        {avg !== null && <p className="mt-3 text-center text-[11px] text-muted/80">7-day average: {avg}</p>}
      </div>
    </section>
  );
}
