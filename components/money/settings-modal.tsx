"use client";

import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { BackupButton } from "@/components/review/backup-button";
import { Field, MoneyInput, inputClass, parseMoney } from "@/components/ui/form";
import { refreshRates } from "@/lib/fx-actions";
import { formatMoney, ratesUpdatedLabel, type FxSnapshot, type Settings } from "@/lib/money";

// Small modal: monthly goal, live currency rates (refresh) and daily targets (WhatsApps / calls / emails).
// Bottom sheet on phones, centred card on bigger screens. Render inside <AnimatePresence>.
export function SettingsModal({
  settings,
  fx,
  onRatesRefreshed,
  onClose,
  onSave,
}: {
  settings: Settings;
  fx: FxSnapshot;
  onRatesRefreshed: (fx: FxSnapshot) => void;
  onClose: () => void;
  onSave: (s: Settings) => Promise<string | null>;
}) {
  const [refreshing, setRefreshing] = useState(false);
  const [rateNote, setRateNote] = useState<string | null>(null);

  async function refresh() {
    if (refreshing) return;
    setRefreshing(true);
    setRateNote(null);
    try {
      const res = await refreshRates();
      if (res.ok) {
        onRatesRefreshed({ rates: res.rates, updatedAt: res.updatedAt });
        setRateNote("Updated just now.");
      } else {
        setRateNote("Couldn't reach the rates site — using the last saved rates.");
      }
    } catch {
      setRateNote("Couldn't refresh — check your connection.");
    }
    setRefreshing(false);
  }

  const sample = (["USD", "CAD", "EUR", "GBP", "AED"] as const)
    .filter((c) => fx.rates[c])
    .map((c) => `1 ${c} = ${formatMoney(Math.round(fx.rates[c] * 100) / 100, "INR")}`);

  const [draft, setDraft] = useState({
    goal: String(settings.monthly_goal_inr),
    whatsapps: String(settings.target_whatsapps),
    calls: String(settings.target_calls),
    emails: String(settings.target_emails),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof draft) => (v: string) => setDraft((d) => ({ ...d, [k]: v }));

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

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const goal = parseMoney(draft.goal);
    const targets = [draft.whatsapps, draft.calls, draft.emails].map((t) => (/^\d{1,4}$/.test(t.trim()) ? Number(t) : NaN));
    if (goal === null || Number.isNaN(goal) || targets.some(Number.isNaN)) {
      setError("Use plain numbers: goal like 100000, targets like 20.");
      return;
    }
    setSaving(true);
    setError(null);
    const err = await onSave({
      monthly_goal_inr: goal,
      target_whatsapps: targets[0],
      target_calls: targets[1],
      target_emails: targets[2],
    });
    setSaving(false);
    if (err) setError(err);
  }

  const numberInput = (k: "whatsapps" | "calls" | "emails", label: string) => (
    <Field label={label}>
      <input
        inputMode="numeric"
        value={draft[k]}
        onChange={(e) => set(k)(e.target.value)}
        maxLength={4}
        className={`${inputClass} text-center tabular-nums`}
      />
    </Field>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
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
        aria-label="Settings"
        initial={{ opacity: 0, y: 40, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 40, scale: 0.98 }}
        transition={{ type: "spring", stiffness: 380, damping: 34 }}
        className="relative w-full rounded-t-2xl border border-line bg-card sm:max-w-md sm:rounded-2xl"
      >
        <form onSubmit={submit} className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:p-6">
          <h2 className="text-lg font-semibold tracking-tight text-ink">Settings</h2>
          <p className="mt-1 text-sm text-muted">Your goal and daily targets. All totals show in ₹ at live rates.</p>

          <div className="mt-5">
            <Field label="Monthly goal">
              <MoneyInput symbol="₹" value={draft.goal} onChange={set("goal")} placeholder="1,00,000" />
            </Field>
          </div>

          {/* ---------- Live currency rates ---------- */}
          <div className="mt-4 rounded-xl border border-line bg-base/60 p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-wider text-muted">Currency rates</p>
                <p className="mt-0.5 text-sm text-ink">
                  Rates updated: <span className="tabular-nums">{ratesUpdatedLabel(fx.updatedAt)}</span>
                </p>
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={refresh}
                disabled={refreshing}
                className="h-9 shrink-0 rounded-lg border border-line px-3 text-xs font-semibold text-chiffon transition-colors hover:border-accent hover:bg-accent/15 disabled:opacity-50"
              >
                {refreshing ? "Refreshing…" : "Refresh"}
              </motion.button>
            </div>
            {sample.length > 0 && (
              <p className="mt-2 text-xs leading-relaxed tabular-nums text-muted">{sample.join(" · ")}</p>
            )}
            {rateNote && <p className="mt-1.5 text-xs text-chiffon/80">{rateNote}</p>}
            <p className="mt-2 text-[11px] text-muted/70">
              <a
                href="https://www.exchangerate-api.com"
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-line underline-offset-2 hover:text-ink"
              >
                Rates by ExchangeRate-API
              </a>
            </p>
          </div>

          <p className="mb-2 mt-5 text-[11px] font-medium uppercase tracking-wider text-muted">Daily targets</p>
          <div className="grid grid-cols-3 gap-3">
            {numberInput("whatsapps", "WhatsApps")}
            {numberInput("calls", "Calls")}
            {numberInput("emails", "Emails")}
          </div>

          <div className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-line bg-base/60 p-3.5">
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted">Backup</p>
              <p className="mt-0.5 text-sm text-ink">Leads, activities, payments (CSV)</p>
            </div>
            <BackupButton />
          </div>

          {error && (
            <p role="alert" className="mt-4 rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-chiffon">
              {error}
            </p>
          )}

          <div className="mt-6 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-11 rounded-xl px-4 text-sm text-muted transition-colors hover:text-ink"
            >
              Cancel
            </button>
            <motion.button
              type="submit"
              whileTap={{ scale: 0.96 }}
              disabled={saving}
              className="h-11 rounded-xl bg-accent px-6 text-sm font-semibold text-chiffon transition-colors hover:bg-accent-soft disabled:opacity-40"
            >
              {saving ? "Saving…" : "Save settings"}
            </motion.button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
