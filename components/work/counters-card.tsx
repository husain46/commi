"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export type CounterKey = "whatsapps" | "calls" | "emails";
export type Counts = Record<CounterKey, number>;
export type Targets = Record<CounterKey, number>;

const COUNTERS: { key: CounterKey; label: string }[] = [
  { key: "whatsapps", label: "WhatsApps" },
  { key: "calls", label: "Calls" },
  { key: "emails", label: "Emails" },
];

type Props = { userId: string; today: string; targets: Targets; initial: Counts };

export function CountersCard({ userId, today, targets, initial }: Props) {
  const supabase = useMemo(() => createClient(), []);
  const [counts, setCounts] = useState<Counts>(initial);
  const [error, setError] = useState(false);

  // Taps are batched: we save the latest numbers 0.4s after the last tap.
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(initial);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  function scheduleSave() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const snapshot = latest.current;
      queue.current = queue.current.then(async () => {
        const { error } = await supabase
          .from("daily_work")
          .upsert({ user_id: userId, date: today, ...snapshot }, { onConflict: "user_id,date" });
        setError(Boolean(error));
      });
    }, 400);
  }

  function change(key: CounterKey, delta: number) {
    const value = Math.max(0, counts[key] + delta);
    if (value === counts[key]) return;
    const nextCounts = { ...counts, [key]: value };
    latest.current = nextCounts;
    setCounts(nextCounts);
    scheduleSave();
  }

  const totalDone = COUNTERS.reduce((n, c) => n + Math.min(counts[c.key], targets[c.key]), 0);
  const totalTarget = COUNTERS.reduce((n, c) => n + targets[c.key], 0);

  return (
    <section className="rounded-2xl border border-line bg-card p-5 md:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight text-ink">Work</h2>
        <span className="text-sm tabular-nums text-muted">
          {totalTarget > 0 ? Math.round((totalDone / totalTarget) * 100) : 0}% of targets
        </span>
      </div>

      <ul className="mt-5 space-y-4">
        {COUNTERS.map(({ key, label }) => {
          const value = counts[key];
          const target = targets[key];
          const pct = target > 0 ? Math.min(1, value / target) : 0;
          const hit = target > 0 && value >= target;
          return (
            <li key={key}>
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="min-w-0 truncate text-[15px] font-medium text-ink">{label}</span>
                    <span className="shrink-0 whitespace-nowrap text-sm tabular-nums text-muted">
                      <AnimatePresence mode="popLayout" initial={false}>
                        <motion.span
                          key={value}
                          initial={{ opacity: 0, y: -8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 8 }}
                          transition={{ duration: 0.18 }}
                          className={`inline-block font-semibold ${hit ? "text-chiffon" : "text-ink"}`}
                        >
                          {value}
                        </motion.span>
                      </AnimatePresence>
                      {" "}/ {target}
                    </span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-line">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct * 100}%` }}
                      transition={{ type: "spring", stiffness: 120, damping: 20 }}
                      className={`h-full rounded-full ${hit ? "bg-chiffon" : "bg-accent"}`}
                    />
                  </div>
                </div>
                <StepButton label={`One less ${label}`} onClick={() => change(key, -1)} disabled={value === 0}>
                  −
                </StepButton>
                <StepButton label={`One more ${label}`} onClick={() => change(key, 1)} primary>
                  +
                </StepButton>
              </div>
            </li>
          );
        })}
      </ul>

      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-chiffon">
          Couldn&apos;t save — check your connection.
        </p>
      )}
    </section>
  );
}

function StepButton({
  children,
  label,
  onClick,
  disabled,
  primary,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  primary?: boolean;
}) {
  return (
    <motion.button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      whileTap={{ scale: 0.88 }}
      className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border text-xl leading-none transition-colors disabled:opacity-30 ${
        primary
          ? "border-accent bg-accent text-chiffon hover:bg-accent-soft"
          : "border-line bg-base/60 text-ink hover:bg-card-hover"
      }`}
    >
      {children}
    </motion.button>
  );
}
