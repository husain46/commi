"use client";

import { motion } from "framer-motion";

// Shared form pieces for the slide-over panels (Leads, Money).

export const inputClass =
  "h-11 w-full rounded-xl border border-line bg-base px-3.5 text-[15px] text-ink outline-none transition placeholder:text-muted/50 [color-scheme:dark] focus:border-accent focus:ring-4 focus:ring-accent/15";
export const areaClass = `${inputClass} h-auto resize-none py-3 leading-relaxed`;

const spring = { type: "spring", stiffness: 380, damping: 38 } as const;

// group → several controls under one heading (a <label> may only wrap one).
export function Field({ label, group, children }: { label: string; group?: boolean; children: React.ReactNode }) {
  const Tag = group ? "div" : "label";
  return (
    <Tag className="block" {...(group ? { role: "group", "aria-label": label } : {})}>
      <span className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-muted">{label}</span>
      {children}
    </Tag>
  );
}

export function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between gap-3 border-b border-line pb-2">
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        {note && <span className="text-xs text-muted">{note}</span>}
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

// Pill toggle, e.g. IN | US | CA. `id` must be unique on the page (animated pill).
export function Segmented<T extends string>({
  id,
  options,
  value,
  onChange,
  full,
}: {
  id: string;
  options: readonly (T | { value: T; label: string })[];
  value: T;
  onChange: (v: T) => void;
  full?: boolean;
}) {
  return (
    <div className={`flex h-11 rounded-xl border border-line bg-base p-1 ${full ? "w-full" : ""}`}>
      {options.map((o) => {
        const opt = typeof o === "string" ? { value: o, label: o } : o;
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            aria-pressed={active}
            className={`relative min-w-12 rounded-lg px-2.5 text-sm font-semibold transition-colors ${full ? "flex-1" : ""} ${
              active ? "text-chiffon" : "text-muted hover:text-ink"
            }`}
          >
            {active && (
              <motion.span layoutId={id} transition={spring} className="absolute inset-0 rounded-lg bg-accent" />
            )}
            <span className="relative">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function MoneyInput({
  symbol,
  value,
  onChange,
  placeholder,
  label,
}: {
  symbol: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  label?: string;
}) {
  return (
    <span className="relative block">
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] text-muted">
        {symbol}
      </span>
      <input
        inputMode="decimal"
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        maxLength={15}
        className={`${inputClass} ${symbol.length > 3 ? "pl-16" : symbol.length > 1 ? "pl-12" : "pl-8"} tabular-nums`}
      />
    </span>
  );
}

// "25,000" / "₹ 25000" → 25000. "" → null. Anything else → NaN (show an error).
export function parseMoney(text: string) {
  const t = text.replace(/[₹$€£,\s]/g, "");
  if (!t) return null;
  return /^\d+(\.\d{1,2})?$/.test(t) ? Number(t) : NaN;
}
