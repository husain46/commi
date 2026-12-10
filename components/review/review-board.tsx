"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Stagger, StaggerItem } from "@/components/motion";
import { CountUp } from "@/components/home/animated";
import { LogoMark } from "@/components/logo";
import { inputClass } from "@/components/ui/form";
import { GOOD_DAY } from "@/lib/day-score";
import { formatMoney } from "@/lib/money";
import { PERIODS, type PeriodView, type WeekStats } from "@/lib/review";
import { BackupButton } from "./backup-button";

type Props = {
  view: PeriodView;
  today: string;
  current: WeekStats;
  previous: WeekStats;
  winsReady: boolean;
  loadError: boolean;
};

const spring = { type: "spring", stiffness: 420, damping: 34 } as const;

// One clean card, built to be screenshotted or saved as PDF: this period vs the one before, with ↑ / ↓.
export function ReviewBoard({ view, today, current: c, previous: p, winsReady, loadError }: Props) {
  return (
    <Stagger key={`${view.period}-${view.current.from}-${view.current.to}`}>
      <StaggerItem className="print:hidden">
        <PeriodBar view={view} today={today} />
      </StaggerItem>

      {loadError && (
        <StaggerItem>
          <p role="alert" className="mb-5 rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-chiffon print:hidden">
            Couldn&apos;t load everything. Refresh to try again.
          </p>
        </StaggerItem>
      )}

      <StaggerItem>
        <section className="rounded-2xl border border-line bg-card p-5 md:p-7">
          {/* ---------- header ---------- */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <LogoMark size={34} />
              <div className="min-w-0">
                <p className="hidden text-xs text-muted print:block">DopeOrca Daily · {PERIODS.find((x) => x.key === view.period)?.label} review</p>
                <h2 className="truncate text-lg font-semibold tracking-tight text-ink md:text-xl">{view.title}</h2>
                <p className="truncate text-xs text-muted">{view.compareNote}</p>
              </div>
            </div>
            <div className="flex shrink-0 gap-1.5 print:hidden">
              <StepLink href={view.prevHref} label="Previous" dir="prev" />
              <StepLink href={view.nextHref} label="Next" dir="next" />
            </div>
          </div>

          {view.period === "day" && (
            <Link
              href={`/calendar/${view.current.from}`}
              className="mt-3 inline-block text-xs font-medium text-chiffon/90 underline decoration-line underline-offset-4 hover:decoration-chiffon print:hidden"
            >
              Open this day in the calendar →
            </Link>
          )}

          <ReviewTiles c={c} p={p} prevWord={view.prevWord} winsReady={winsReady} />

          <p className="mt-5 text-[11px] text-muted/80">
            Reply rate = leads that replied ÷ leads you messaged or called. Income = payments marked paid (₹ at live rates).
          </p>
        </section>
      </StaggerItem>

      <StaggerItem className="print:hidden">
        <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-line bg-card p-5 sm:flex-row sm:items-center sm:justify-between md:p-6">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-ink">Backup</h2>
            <p className="mt-0.5 text-sm text-muted">Leads, activities and payments as CSV files (one .zip).</p>
          </div>
          <BackupButton />
        </div>
      </StaggerItem>
    </Stagger>
  );
}

// The numbers grid — also used by the calendar's month summary.
export function ReviewTiles({
  c,
  p,
  prevWord,
  winsReady,
}: {
  c: WeekStats;
  p: WeekStats;
  prevWord: string;
  winsReady: boolean;
}) {
  const pct = (r: number | null) => (r === null ? null : Math.round(r * 100));
  return (
    <>
      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile label="Messages" value={c.messages} prev={p.messages} prevWord={prevWord} />
        <Tile label="Calls" value={c.calls} prev={p.calls} prevWord={prevWord} />
        <Tile label="Replies" value={c.replies} prev={p.replies} prevWord={prevWord} />
        <Tile
          label="Reply rate"
          value={pct(c.replyRate)}
          prev={pct(p.replyRate)}
          prevWord={prevWord}
          suffix="%"
          unit=" pts"
          note={c.contacted ? `${c.replied} of ${c.contacted} leads` : "No one contacted yet"}
        />
        <Tile
          label="Meetings"
          value={c.meetings}
          prev={p.meetings}
          prevWord={prevWord}
          note={c.noShows ? `${c.noShows} no-show${c.noShows === 1 ? "" : "s"}` : undefined}
        />
        <Tile label="Proposals" value={c.proposals} prev={p.proposals} prevWord={prevWord} />
        <Tile
          label="Wins"
          value={c.wins}
          prev={p.wins}
          prevWord={prevWord}
          highlight={c.wins > 0}
          note={
            !winsReady
              ? "Run migration 007"
              : c.winValue > 0
                ? `${formatMoney(Math.round(c.winValue), "INR")} in deals`
                : undefined
          }
        />
        <Tile
          label="Income"
          value={Math.round(c.income)}
          prev={Math.round(p.income)}
          prevWord={prevWord}
          money
          highlight={c.income > 0}
        />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <Tile
          label="Day Score avg"
          value={c.scoreAvg}
          prev={p.scoreAvg}
          prevWord={prevWord}
          suffix="/100"
          highlight={c.scoreAvg !== null && c.scoreAvg >= GOOD_DAY}
          note={c.scoreAvg === null ? "Scores are saved the next day" : `${c.scoreDays} day${c.scoreDays === 1 ? "" : "s"} scored`}
        />
        <NicheTile niche={c.bestNiche} />
      </div>
    </>
  );
}

// Day / Week / Month / Custom + Download PDF.
function PeriodBar({ view, today }: { view: PeriodView; today: string }) {
  const router = useRouter();
  const [from, setFrom] = useState(view.current.from);
  const [to, setTo] = useState(view.current.to);
  const hrefFor = (k: PeriodView["period"]) =>
    k === "custom" ? `/review?period=custom&from=${view.current.from}&to=${view.current.to}` : `/review?period=${k}`;

  return (
    <div className="mb-5 space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-0 flex-1 rounded-xl border border-line bg-card p-1 sm:max-w-sm" role="tablist" aria-label="Period">
          {PERIODS.map((x) => (
            <Link
              key={x.key}
              href={hrefFor(x.key)}
              scroll={false}
              role="tab"
              aria-selected={view.period === x.key}
              className={`relative flex h-9 flex-1 items-center justify-center rounded-lg text-sm font-medium transition-colors ${
                view.period === x.key ? "text-chiffon" : "text-muted hover:text-ink"
              }`}
            >
              {view.period === x.key && (
                <motion.span layoutId="review-period" transition={spring} className="absolute inset-0 rounded-lg bg-base" />
              )}
              <span className="relative">{x.label}</span>
            </Link>
          ))}
        </div>
        <motion.button
          type="button"
          whileTap={{ scale: 0.95 }}
          onClick={() => window.print()}
          className="flex h-11 shrink-0 items-center gap-2 rounded-xl border border-line bg-card px-4 text-sm font-medium text-chiffon transition-colors hover:border-accent/60"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />
          </svg>
          Download PDF
        </motion.button>
      </div>

      {view.period === "custom" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (from && to) router.push(`/review?period=custom&from=${from}&to=${to}`, { scroll: false });
          }}
          className="flex flex-wrap items-end gap-2 rounded-xl border border-line bg-card p-3"
        >
          <label className="min-w-0 flex-1">
            <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-muted">From</span>
            <input type="date" value={from} max={today} onChange={(e) => setFrom(e.target.value)} className={inputClass} />
          </label>
          <label className="min-w-0 flex-1">
            <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-muted">To</span>
            <input type="date" value={to} max={today} onChange={(e) => setTo(e.target.value)} className={inputClass} />
          </label>
          <motion.button
            type="submit"
            whileTap={{ scale: 0.95 }}
            className="h-11 shrink-0 rounded-xl bg-accent px-5 text-sm font-semibold text-chiffon transition-colors hover:bg-accent-soft"
          >
            Show
          </motion.button>
        </form>
      )}
    </div>
  );
}

function StepLink({ href, label, dir }: { href: string | null; label: string; dir: "prev" | "next" }) {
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

export function Tile({
  label,
  value,
  prev,
  suffix,
  unit = "",
  money,
  note,
  highlight,
  prevWord = "last week",
}: {
  label: string;
  value: number | null;
  prev: number | null;
  prevWord?: string;
  suffix?: string;
  unit?: string; // after the change, e.g. " pts"
  money?: boolean;
  note?: string;
  highlight?: boolean;
}) {
  const diff = value !== null && prev !== null ? value - prev : null;
  const diffText =
    diff === null
      ? null
      : diff === 0
        ? `Same as ${prevWord}`
        : `${diff > 0 ? "↑" : "↓"} ${money ? formatMoney(Math.abs(diff), "INR") : Math.abs(diff)}${unit}`;

  return (
    <div className="flex min-w-0 flex-col rounded-xl border border-line bg-base/50 p-3.5 md:p-4">
      <span className="truncate text-xs font-medium text-muted">{label}</span>
      <span className="mt-1.5 flex items-baseline gap-0.5 truncate">
        {value === null ? (
          <span className="text-2xl font-semibold text-muted">—</span>
        ) : (
          <CountUp
            value={value}
            format={money ? "inr" : "plain"}
            className={`font-semibold tracking-tight ${money ? "text-xl md:text-2xl" : "text-2xl md:text-3xl"} ${
              highlight ? "text-chiffon" : "text-ink"
            }`}
          />
        )}
        {value !== null && suffix && <span className="text-xs text-muted">{suffix}</span>}
      </span>
      {diffText && (
        <motion.span
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className={`mt-1 truncate text-xs font-medium tabular-nums ${
            diff! > 0 ? "text-chiffon" : diff! < 0 ? "text-accent-soft" : "text-muted"
          }`}
        >
          {diffText}
          {diff !== 0 && prev !== null && (
            <span className="font-normal text-muted">
              {" "}
              · was {money ? formatMoney(prev, "INR") : prev}
              {suffix === "%" ? "%" : ""}
            </span>
          )}
        </motion.span>
      )}
      {prev === null && value !== null && <span className="mt-1 truncate text-xs text-muted">Nothing {prevWord}</span>}
      {note && <span className="mt-auto truncate pt-1 text-[11px] text-muted">{note}</span>}
    </div>
  );
}

function NicheTile({ niche }: { niche: WeekStats["bestNiche"] }) {
  return (
    <div className="flex min-w-0 flex-col rounded-xl border border-line bg-base/50 p-3.5 md:p-4">
      <span className="truncate text-xs font-medium text-muted">Best niche</span>
      {niche ? (
        <>
          <span className="mt-1.5 truncate text-xl font-semibold tracking-tight text-chiffon md:text-2xl">{niche.name}</span>
          <span className="mt-1 truncate text-xs text-muted">
            {niche.wins > 0 && `${niche.wins} win${niche.wins === 1 ? "" : "s"} · `}
            {niche.replied} of {niche.contacted || niche.replied} replied
            {niche.contacted > 0 && ` (${Math.round((niche.replied / niche.contacted) * 100)}%)`}
          </span>
        </>
      ) : (
        <>
          <span className="mt-1.5 text-2xl font-semibold text-muted">—</span>
          <span className="mt-1 truncate text-xs text-muted">Shows once a niche replies</span>
        </>
      )}
    </div>
  );
}
