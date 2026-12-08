"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { inputClass } from "./form";

export type SearchOption = {
  value: string;
  label: string; // main text, e.g. "India" / "INR"
  icon?: string; // e.g. a flag
  hint?: string; // grey text on the right, e.g. "INR" / "Indian Rupee"
  search?: string; // extra words to match
};

// Searchable dropdown: tap → search box + list. Arrow keys + Enter work.
// `custom` turns a typed query into a value not in the list (e.g. any 3-letter currency code).
export function SearchSelect({
  label,
  value,
  options,
  onChange,
  placeholder = "Search…",
  custom,
  compact,
  dropUpOnPhone,
}: {
  label: string;
  value: string;
  options: SearchOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  custom?: (query: string) => SearchOption | null;
  compact?: boolean; // narrow box → no hint on the button (still shown in the list)
  dropUpOnPhone?: boolean; // list opens upwards on phones (box near the bottom of the screen)
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();

  const current = options.find((o) => o.value === value) ?? (value ? { value, label: value } : null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? options.filter((o) =>
          [o.label, o.value, o.hint, o.search].some((v) => v?.toLowerCase().includes(q)),
        )
      : options;
    // Exact code match first ("us" → USA before Australia).
    const sorted = q ? [...list].sort((a, b) => Number(b.value.toLowerCase() === q) - Number(a.value.toLowerCase() === q)) : list;
    const extra = custom?.(query.trim());
    return extra && !sorted.some((o) => o.value === extra.value) ? [...sorted, extra] : sorted;
  }, [options, query, custom]);

  // Close on outside tap.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  // Keep the highlighted row visible.
  useEffect(() => {
    listRef.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function openList() {
    setQuery("");
    const i = options.findIndex((o) => o.value === value);
    setActive(Math.max(0, i));
    setOpen(true);
  }

  function pick(o: SearchOption) {
    onChange(o.value);
    setOpen(false);
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(results.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (results[active]) pick(results[active]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation(); // don't close the whole panel
      setOpen(false);
    }
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => (open ? setOpen(false) : openList())}
        className={`${inputClass} flex items-center gap-2 text-left`}
      >
        {current?.icon && <span className="text-base leading-none">{current.icon}</span>}
        <span className="min-w-0 flex-1 truncate">{current?.label ?? "Pick one"}</span>
        {current?.hint && !compact && <span className="shrink-0 text-xs text-muted">{current.hint}</span>}
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4, transition: { duration: 0.1 } }}
            transition={{ duration: 0.15 }}
            className={`absolute right-0 z-30 ${dropUpOnPhone ? "bottom-full mb-1.5 sm:bottom-auto sm:mb-0 sm:mt-1.5" : "mt-1.5"} w-full min-w-64 overflow-hidden rounded-xl border border-line bg-card shadow-[0_16px_40px_-12px_rgba(0,0,0,0.8)]`}
          >
            <div className="border-b border-line p-2">
              <input
                autoFocus
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                onKeyDown={onKey}
                placeholder={placeholder}
                aria-controls={listId}
                aria-label={`Search ${label.toLowerCase()}`}
                className="h-10 w-full rounded-lg border border-line bg-base px-3 text-[15px] text-ink outline-none placeholder:text-muted/50 focus:border-accent"
              />
            </div>
            <ul ref={listRef} id={listId} role="listbox" aria-label={label} className="max-h-64 overflow-y-auto overscroll-contain p-1">
              {results.map((o, i) => (
                <li key={o.value} data-i={i} role="option" aria-selected={o.value === value}>
                  <button
                    type="button"
                    onClick={() => pick(o)}
                    onPointerMove={() => setActive(i)}
                    className={`flex h-10 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm transition-colors ${
                      i === active ? "bg-base text-chiffon" : "text-ink"
                    }`}
                  >
                    {o.icon && <span className="text-base leading-none">{o.icon}</span>}
                    <span className="min-w-0 flex-1 truncate">{o.label}</span>
                    {o.hint && <span className="shrink-0 text-xs text-muted">{o.hint}</span>}
                    {o.value === value && <span className="shrink-0 text-xs text-accent-soft">✓</span>}
                  </button>
                </li>
              ))}
              {results.length === 0 && <li className="px-3 py-4 text-center text-sm text-muted">No match</li>}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
