"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { formatCompactINR, formatMoney, monthLabel } from "@/lib/money";

type Month = { key: string; inr: number };

// Last 6 months of income (paid, in ₹). Plain divs + Framer Motion, no chart library.
// One series → one colour (#D4291B, 3.6:1 on the card). The current month is
// marked by its label, not a different colour. Goal = dashed neutral line.
export function IncomeChart({ months, goal, currentKey }: { months: Month[]; goal: number; currentKey: string }) {
  const [hover, setHover] = useState<string | null>(null);
  const peak = Math.max(goal, ...months.map((m) => m.inr), 1);
  const scale = peak * 1.12; // headroom so the top label never clips
  const total = months.reduce((n, m) => n + m.inr, 0);
  const goalPct = (goal / scale) * 100;

  return (
    <section className="h-full rounded-2xl border border-line bg-card p-5 md:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight text-ink">Last 6 months</h2>
        <span className="text-sm tabular-nums text-muted">{formatMoney(total, "INR")}</span>
      </div>

      <div className="relative mt-8 h-44" role="img" aria-label={`Income for the last 6 months, total ${formatMoney(total, "INR")}`}>
        {/* goal line */}
        {goal > 0 && (
          <div className="pointer-events-none absolute inset-x-0" style={{ bottom: `${goalPct}%` }}>
            <div className="border-t border-dashed border-muted/40" />
            {/* left side: this month (the label that can sit near the line) is always on the right */}
            <span className="absolute -top-5 left-0 text-[11px] font-medium text-muted">
              Goal {formatCompactINR(goal)}
            </span>
          </div>
        )}

        {/* bars */}
        <div className="absolute inset-0 flex items-end gap-2.5 border-b border-line">
          {months.map((m, i) => {
            const isCurrent = m.key === currentKey;
            const pct = (m.inr / scale) * 100;
            const active = hover === m.key;
            return (
              <div
                key={m.key}
                tabIndex={0}
                onMouseEnter={() => setHover(m.key)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(m.key)}
                onBlur={() => setHover(null)}
                onClick={() => setHover((h) => (h === m.key ? null : m.key))}
                aria-label={`${monthLabel(m.key, true)}: ${formatMoney(m.inr, "INR")}`}
                className="relative flex h-full flex-1 cursor-default items-end justify-center rounded-t-md outline-none focus-visible:ring-2 focus-visible:ring-chiffon/40"
              >
                {/* hover column wash (hit target is the full column) */}
                <span
                  className={`absolute inset-0 rounded-t-md transition-colors ${active ? "bg-white/[0.03]" : ""}`}
                />
                <motion.span
                  initial={{ height: 0 }}
                  animate={{ height: `${pct}%` }}
                  transition={{ type: "spring", stiffness: 140, damping: 22, delay: 0.1 + i * 0.06 }}
                  className={`relative block w-full max-w-9 rounded-t-[4px] bg-[#D4291B] transition-opacity ${
                    hover && !active ? "opacity-50" : "opacity-100"
                  }`}
                  style={{ minHeight: m.inr > 0 ? 2 : 0 }}
                />
                {/* selective direct label: this month only */}
                {isCurrent && m.inr > 0 && !active && (
                  <span
                    className="pointer-events-none absolute left-1/2 -translate-x-1/2 whitespace-nowrap pb-1.5 text-[11px] font-semibold tabular-nums text-chiffon"
                    style={{ bottom: `${pct}%` }}
                  >
                    {formatCompactINR(m.inr)}
                  </span>
                )}
                <AnimatePresence>
                  {active && (
                    <motion.span
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 4 }}
                      transition={{ duration: 0.15 }}
                      className={`pointer-events-none absolute z-10 mb-2 whitespace-nowrap rounded-lg border border-line bg-base px-2.5 py-1.5 text-xs shadow-xl ${
                        i === 0 ? "left-0" : i === months.length - 1 ? "right-0" : "left-1/2 -translate-x-1/2"
                      }`}
                      style={{ bottom: `${Math.min(pct, 78)}%` }}
                    >
                      <span className="block text-muted">{monthLabel(m.key, true)}</span>
                      <span className="block font-semibold tabular-nums text-ink">{formatMoney(m.inr, "INR")}</span>
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>

      {/* month labels */}
      <div className="mt-2 flex gap-2.5">
        {months.map((m) => (
          <span
            key={m.key}
            className={`flex-1 text-center text-[11px] ${
              m.key === currentKey ? "font-semibold text-chiffon" : "text-muted"
            }`}
          >
            {monthLabel(m.key)}
          </span>
        ))}
      </div>

      {/* table view for screen readers */}
      <table className="sr-only">
        <caption>Income by month (₹, USD converted)</caption>
        <tbody>
          {months.map((m) => (
            <tr key={m.key}>
              <th scope="row">{monthLabel(m.key, true)}</th>
              <td>{formatMoney(m.inr, "INR")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
