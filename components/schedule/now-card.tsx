"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { Bar } from "@/components/home/animated";
import { todayISO } from "@/lib/date";
import type { PrayerTimes } from "@/lib/deen";
import { blockAt, categoryInfo, clockLabel, formatDuration, type TimeBlock } from "@/lib/schedule";
import type { Task } from "@/lib/tasks";
import { TaskList } from "./task-list";
import { useMidnightRefresh, useNow } from "./use-now";

type Props = {
  userId: string;
  today: string;
  times: PrayerTimes;
  blocks: TimeBlock[];
  tasks: Task[];
  carry: Task[];
  tasksError: boolean;
  tasksUpgraded: boolean;
};

// Command Center "Now": the current time block + what's next, then today's tasks.
export function NowCard({ userId, today, times, blocks, tasks, carry, tasksError, tasksUpgraded }: Props) {
  const now = useNow();
  useMidnightRefresh(now, today);

  return (
    <section className="rounded-2xl border border-accent/40 bg-card p-5 shadow-[0_0_40px_-20px_rgba(184,17,4,0.8)] md:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight text-ink">
          Now{" "}
          {now !== null && <span className="text-sm font-normal tabular-nums text-muted">{clockLabel(now)}</span>}
        </h2>
        <Link href="/schedule" className="text-xs font-medium text-muted transition-colors hover:text-ink">
          Edit plan →
        </Link>
      </div>

      <BlockNow now={now} blocks={blocks} times={times} />

      <div className="mt-5 border-t border-line pt-1">
        <TaskList
          userId={userId}
          today={today}
          initial={tasks}
          initialCarry={carry}
          loadError={tasksError}
          upgraded={tasksUpgraded}
          variant="now"
        />
      </div>
    </section>
  );
}

function BlockNow({ now, blocks, times }: { now: number | null; blocks: TimeBlock[]; times: PrayerTimes }) {
  if (now === null) {
    return (
      <div className="mt-4 rounded-xl border border-line bg-base/50 p-4">
        <div className="h-3 w-24 rounded-full bg-line/70" />
        <div className="mt-2.5 h-5 w-48 rounded-full bg-line/80" />
        <div className="mt-4 h-1.5 rounded-full bg-line" />
      </div>
    );
  }
  if (blocks.length === 0) {
    return (
      <p className="mt-4 text-sm text-muted">
        No plan yet.{" "}
        <Link href="/schedule" className="text-chiffon underline-offset-4 hover:underline">
          Add time blocks
        </Link>
      </p>
    );
  }

  const { current, next } = blockAt(blocks, now, todayISO(new Date(now)), times);

  return (
    <>
      <motion.div
        key={current?.id ?? "free"}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className="mt-4 rounded-xl border border-line bg-base/50 p-4"
      >
        {current ? (
          <>
            <p className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-muted">
              <span className="h-2 w-2 rounded-full" style={{ background: categoryInfo(current.category).color }} />
              {categoryInfo(current.category).label}
            </p>
            <p className="mt-1 text-[17px] font-semibold leading-snug text-ink">{current.title}</p>
            <Bar value={(now - current.start) / (current.end - current.start)} className="mt-3 h-1.5" />
            <p className="mt-2 flex justify-between gap-3 text-xs tabular-nums text-muted">
              <span>
                {clockLabel(current.start)} – {clockLabel(current.end)}
              </span>
              <span className="font-medium text-chiffon">{formatDuration(current.end - now)} left</span>
            </p>
          </>
        ) : (
          <>
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted">Free time</p>
            <p className="mt-1 text-[15px] text-ink">No block right now — clear a task or a move below.</p>
          </>
        )}
      </motion.div>
      {next && (
        <p className="mt-3 flex items-center gap-2 text-sm text-muted">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: categoryInfo(next.category).color }} />
          <span className="min-w-0 truncate">
            Next: <span className="text-ink">{next.title}</span> · {clockLabel(next.start)}
          </span>
          <span className="ml-auto shrink-0 tabular-nums text-xs">in {formatDuration(next.start - now)}</span>
        </p>
      )}
    </>
  );
}
