"use client";

import { AnimatePresence, motion } from "framer-motion";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { PlusIcon } from "@/components/leads/lead-icons";
import { inputClass } from "@/components/ui/form";
import { SearchSelect } from "@/components/ui/search-select";
import { COUNTRY_OPTIONS, countryInfo } from "@/lib/countries";
import { todayISO } from "@/lib/date";
import { DEFAULT_NICHES, suggestions } from "@/lib/leads";
import { createClient } from "@/lib/supabase/client";

const spring = { type: "spring", stiffness: 420, damping: 36 } as const;
const COUNTRY_KEY = "dopeorca-quick-add-country";

type Added = { id: string; name: string };
const noSubscribe = () => () => {};
const OPEN_EVENT = "dopeorca:quick-add";

// Opens the quick-add dialog from anywhere (empty states, sidebar).
export function openQuickAdd() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

// Quick-add lead: floating + on phone, Ctrl+K / ⌘K on laptop (also the sidebar button).
// Business name, phone, country, niche → Enter. Starts in New with the first message due today.
export function QuickAddLead() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_EVENT, onOpen);
    };
  }, []);

  // Close after navigating (e.g. "Open lead").
  const [prevPath, setPrevPath] = useState(pathname);
  if (pathname !== prevPath) {
    setPrevPath(pathname);
    setOpen(false);
  }

  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      {/* Phone: floating + above the bottom nav. */}
      <motion.button
        type="button"
        onClick={() => setOpen(true)}
        whileTap={{ scale: 0.9 }}
        aria-label="Quick add lead"
        className="fixed right-4 z-30 grid h-14 w-14 place-items-center rounded-full bg-accent text-chiffon shadow-[0_12px_32px_-8px_rgba(184,17,4,0.9)] md:hidden print:hidden"
        style={{ bottom: "calc(5.25rem + env(safe-area-inset-bottom))" }}
      >
        <PlusIcon className="h-6 w-6" />
      </motion.button>

      <AnimatePresence>{open && <QuickAddDialog key="quick-add" onClose={close} />}</AnimatePresence>
    </>
  );
}

// Laptop sidebar button.
export function QuickAddButton() {
  const mac = useSyncExternalStore(
    noSubscribe,
    () => /Mac|iPhone|iPad/.test(navigator.platform),
    () => false,
  );
  return (
    <button
      type="button"
      onClick={openQuickAdd}
      className="flex w-full items-center gap-3 rounded-xl border border-line bg-card px-3 py-2.5 text-sm font-medium text-ink transition-colors hover:border-accent/60"
    >
      <span className="grid h-5 w-5 place-items-center rounded-md bg-accent text-chiffon">
        <PlusIcon className="h-3.5 w-3.5" />
      </span>
      Quick add lead
      <kbd className="ml-auto rounded-md border border-line px-1.5 py-0.5 font-sans text-[11px] text-muted">
        {mac ? "⌘K" : "Ctrl K"}
      </kbd>
    </button>
  );
}

function QuickAddDialog({ onClose }: { onClose: () => void }) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const nameRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState(() => {
    try {
      return localStorage.getItem(COUNTRY_KEY) || "IN";
    } catch {
      return "IN";
    }
  });
  const [niche, setNiche] = useState("");
  const [niches, setNiches] = useState<string[]>(DEFAULT_NICHES);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState<Added | null>(null);

  // Esc closes, page behind doesn't scroll.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  // Past niches first (most used), then the defaults.
  useEffect(() => {
    let alive = true;
    void supabase
      .from("leads")
      .select("niche")
      .not("niche", "is", null)
      .limit(1000)
      .then(({ data }) => {
        if (alive && data) setNiches(suggestions(data.map((r) => r.niche as string | null), DEFAULT_NICHES));
      });
    return () => {
      alive = false;
    };
  }, [supabase]);

  useEffect(() => {
    const t = setTimeout(() => nameRef.current?.focus(), 60);
    return () => clearTimeout(t);
  }, [added]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const business = name.trim();
    if (!business || saving) return;
    setSaving(true);
    setError(null);
    const currency = countryInfo(country).currency || "INR";
    const { data, error } = await supabase
      .from("leads")
      .insert({
        clinic_name: business,
        phone: phone.trim() || null,
        country,
        niche: niche.trim() || null,
        status: "new",
        next_follow_up: todayISO(), // first message is due today
        quote_currency: currency,
        currency,
      })
      .select("id")
      .single();
    setSaving(false);
    if (error || !data) {
      setError("Couldn't add the lead — check your connection.");
      return;
    }
    try {
      localStorage.setItem(COUNTRY_KEY, country);
    } catch {}
    setAdded({ id: data.id as string, name: business });
    setName("");
    setPhone("");
    setNiche("");
    router.refresh(); // Home, Leads etc. pick it up
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-start sm:pt-[12vh]">
      <motion.div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Quick add lead"
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 40, transition: { duration: 0.15 } }}
        transition={spring}
        className="relative w-full rounded-t-3xl border border-line bg-card px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 shadow-[0_24px_60px_-12px_rgba(0,0,0,0.9)] sm:max-w-md sm:rounded-2xl sm:pb-5"
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line sm:hidden" aria-hidden />
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-semibold tracking-tight text-ink">Quick add lead</h2>
          <span className="hidden text-xs text-muted sm:inline">Enter to save · Esc to close</span>
        </div>

        <AnimatePresence initial={false}>
          {added && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="mt-4 flex items-center gap-3 rounded-xl border border-chiffon/25 bg-chiffon/[0.06] px-3.5 py-2.5 text-sm">
                <span className="min-w-0 flex-1 truncate text-chiffon">
                  ✓ Added <span className="font-semibold">{added.name}</span> · first message due today
                </span>
                <button
                  type="button"
                  onClick={() => router.push(`/leads?lead=${added.id}`)}
                  className="shrink-0 font-semibold text-accent-soft hover:text-chiffon"
                >
                  Open →
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <form onSubmit={submit} className="mt-4 space-y-3">
          <input
            ref={nameRef}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Business name"
            aria-label="Business name"
            autoComplete="off"
            enterKeyHint="next"
            maxLength={120}
            className={inputClass}
          />
          <div className="grid grid-cols-[1fr_9.5rem] gap-2">
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone"
              aria-label="Phone"
              type="tel"
              inputMode="tel"
              autoComplete="off"
              maxLength={30}
              className={`${inputClass} tabular-nums`}
            />
            <SearchSelect
              label="Country"
              value={country}
              options={COUNTRY_OPTIONS}
              onChange={setCountry}
              placeholder="Country…"
              compact
              dropUpOnPhone
            />
          </div>
          <input
            value={niche}
            onChange={(e) => setNiche(e.target.value)}
            placeholder="Niche (Dentist, Salon…)"
            aria-label="Niche"
            list="quick-niche-options"
            autoComplete="off"
            enterKeyHint="done"
            maxLength={60}
            className={inputClass}
          />
          <datalist id="quick-niche-options">
            {niches.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>

          {error && (
            <p role="alert" className="rounded-xl border border-accent/40 bg-accent/10 px-3.5 py-2.5 text-sm text-chiffon">
              {error}
            </p>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-12 rounded-xl px-4 text-sm text-muted transition-colors hover:text-ink"
            >
              {added ? "Done" : "Cancel"}
            </button>
            <motion.button
              type="submit"
              whileTap={{ scale: 0.97 }}
              disabled={saving || !name.trim()}
              className="h-12 flex-1 rounded-xl bg-accent text-[15px] font-semibold text-chiffon transition-colors hover:bg-accent-soft disabled:opacity-40"
            >
              {saving ? "Adding…" : added ? "Add another" : "Add lead"}
            </motion.button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
