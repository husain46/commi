"use client";

import { animate, motion, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

const ease = [0.22, 1, 0.36, 1] as const;

// Number that counts up to its value. format: "inr" → ₹1,00,000, else plain.
export function CountUp({ value, format = "plain", className }: { value: number; format?: "inr" | "plain"; className?: string }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? value : 0);
  const from = useRef(0);

  useEffect(() => {
    if (reduce) {
      from.current = value;
      const id = setTimeout(() => setShown(value), 0);
      return () => clearTimeout(id);
    }
    const controls = animate(from.current, value, {
      duration: 0.9,
      ease,
      onUpdate: (v) => setShown(v),
      onComplete: () => (from.current = value),
    });
    return () => controls.stop();
  }, [value, reduce]);

  const n = Math.round(shown);
  const text =
    format === "inr"
      ? new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n)
      : new Intl.NumberFormat("en-IN").format(n);
  return <span className={`tabular-nums ${className ?? ""}`}>{text}</span>;
}

// Horizontal progress bar that grows to `value` (0–1).
export function Bar({ value, hit, className = "h-2" }: { value: number; hit?: boolean; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-full bg-line ${className}`}>
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }}
        transition={{ duration: 0.9, ease, delay: 0.15 }}
        className={`h-full rounded-full ${hit ? "bg-chiffon" : "bg-accent"}`}
      />
    </div>
  );
}

// Progress ring that draws to `value` / `max`, with the count in the middle.
export function Ring({
  value,
  max,
  label,
  size = 84,
}: {
  value: number;
  max: number;
  label: string;
  size?: number;
}) {
  const stroke = 7;
  const r = (size - stroke) / 2;
  const pct = max > 0 ? Math.min(1, value / max) : value > 0 ? 1 : 0;
  const hit = max > 0 ? value >= max : value > 0;
  return (
    <div className="flex min-w-0 flex-col items-center gap-2">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#232326" strokeWidth={stroke} />
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={hit ? "#4ade80" : "#b81104"}
            strokeWidth={stroke}
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: pct }}
            transition={{ duration: 1, ease, delay: 0.15 }}
            style={{ opacity: pct === 0 ? 0 : 1 }}
          />
        </svg>
        <div className="absolute inset-0 grid place-items-center">
          <span className="text-center leading-none">
            <span className={`block text-lg font-semibold transition-colors ${hit ? "text-hit" : "text-ink"}`}>
              <CountUp value={value} />
            </span>
            <span className="mt-0.5 block text-[11px] tabular-nums text-muted">/ {max}</span>
          </span>
        </div>
      </div>
      <span className="truncate text-xs font-medium text-muted">{label}</span>
    </div>
  );
}
