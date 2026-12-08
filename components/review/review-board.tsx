"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { Stagger, StaggerItem } from "@/components/motion";
import { CountUp } from "@/components/home/animated";
import { LogoMark } from "@/components/logo";
import { addDays } from "@/lib/date";
import { GOOD_DAY } from "@/lib/day-score";
import { formatMoney } from "@/lib/money";
import { rangeLabel, weekdaysLabel, type Range, type WeekStats } from "@/lib/review";
import { BackupButton } from "./backup-button";

type Props = {
  monday: string;
  sunday: string;
  thisWeek: Range;
  lastWeek: Range;
  running: boolean;
  isCurrent: boolean;
  current: WeekStats;
  previous: WeekStats;
  winsReady: boolean;
  loadError: boolean;
};

// One clean card, built to be screenshotted: this week vs last week with ↑ / ↓.
export function ReviewBoard({
  monday,
  sunday,
  thisWeek,
  lastWeek,
  running,
  isCurrent,
  current: c,
  previous: p,
  winsReady,
  loadError,
}: Props) {
  const pct = (r: number | null) => (r === null ? null : Math.round(r * 100));
  const compareNote = running
    ? `So far (${weekdaysLabel(thisWeek)}) vs the same days last week`
    : `vs the week before (${rangeLabel(lastWeek)})`;

  return (
    <Stagger key={monday}>
      {loadError && (
        <StaggerItem>
          <p role="alert" className="mb-5 rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-chiffon">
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
                <h2 className="truncate text-lg font-semibold tracking-tight text-ink md:text-xl">
                  {rangeLabel({ from: monday, to: sunday })}
                </h2>
                <p className="truncate text-xs text-muted">{compareNote}</p>
              </div>
            </div>
            <div className="flex shrink-0 gap-1.5">
              <WeekLink href={`/review?week=${addDays(monday, -7)}`} label="Previous week" dir="prev" />
              <WeekLink href={isCurrent ? null : `/review?week=${addDays(monday, 7)}`} label="Next week" dir="next" />
            </div>
          </div>

          {/* ---------- numbers ---------- */}
          <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Tile label="Messages" value={c.messages} prev={p.messages} />
            <Tile label="Calls" value={c.calls} prev={p.calls} />
            <Tile label="Replies" value={c.replies} prev={p.replies} />
            <Tile
              label="Reply rate"
              value={pct(c.replyRate)}
              prev={pct(p.replyRate)}
              suffix="%"
              unit=" pts"
              note={c.contacted ? `${c.replied} of ${c.contacted} leads` : "No one contacted yet"}
            />
            <Tile
              label="Meetings"
              value={c.meetings}
              prev={p.meetings}
              note={c.noShows ? `${c.noShows} no-show${c.noShows === 1 ? "" : "s"}` : undefined}
            />
            <Tile label="Proposals" value={c.proposals} prev={p.proposals} />
            <Tile
              label="Wins"
              value={c.wins}
              prev={p.wins}
              highlight={c.wins > 0}
              note={
                !winsReady
                  ? "Run migration 007"
                  : c.winValue > 0
                    ? `${formatMoney(Math.round(c.winValue), "INR")} in deals`
                    : undefined
              }
            />
            <Tile label="Income" value={Math.round(c.income)} prev={Math.round(p.income)} money highlight={c.income > 0} />
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3">
            <Tile
              label="Day Score avg"
              value={c.scoreAvg}
              prev={p.scoreAvg}
              suffix="/100"
              highlight={c.scoreAvg !== null && c.scoreAvg >= GOOD_DAY}
              note={
                c.scoreAvg === null
                  ? "First score tomorrow"
                  : `${c.scoreDays} day${c.scoreDays === 1 ? "" : "s"} scored`
              }
            />
            <NicheTile niche={c.bestNiche} />
          </div>

          <p className="mt-5 text-[11px] text-muted/80">
            Reply rate = leads that replied ÷ leads you messaged or called. Income = payments marked paid (₹ at live rates).
          </p>
        </section>
      </StaggerItem>

      <StaggerItem>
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

function WeekLink({ href, label, dir }: { href: string | null; label: string; dir: "prev" | "next" }) {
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

function Tile({
  label,
  value,
  prev,
  suffix,
  unit = "",
  money,
  note,
  highlight,
}: {
  label: string;
  value: number | null;
  prev: number | null;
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
        ? "Same as last week"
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
      {prev === null && value !== null && <span className="mt-1 text-xs text-muted">Nothing last week</span>}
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
