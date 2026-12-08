"use client";

import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { Field, MoneyInput, inputClass, parseMoney } from "@/components/ui/form";
import type { Settings } from "@/lib/money";

// Small modal: monthly goal, USD + CAD rates and daily targets (WhatsApps / calls / emails).
// Bottom sheet on phones, centred card on bigger screens. Render inside <AnimatePresence>.
export function SettingsModal({
  settings,
  onClose,
  onSave,
}: {
  settings: Settings;
  onClose: () => void;
  onSave: (s: Settings) => Promise<string | null>;
}) {
  const [draft, setDraft] = useState({
    goal: String(settings.monthly_goal_inr),
    rate: String(settings.usd_to_inr),
    cad: String(settings.cad_to_inr),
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
    const rate = parseMoney(draft.rate);
    const cad = parseMoney(draft.cad);
    const targets = [draft.whatsapps, draft.calls, draft.emails].map((t) => (/^\d{1,4}$/.test(t.trim()) ? Number(t) : NaN));
    if (goal === null || Number.isNaN(goal) || rate === null || Number.isNaN(rate) || rate <= 0 || cad === null || Number.isNaN(cad) || cad <= 0 || targets.some(Number.isNaN)) {
      setError("Use plain numbers: goal like 100000, rates like 85 and 61, targets like 20.");
      return;
    }
    setSaving(true);
    setError(null);
    const err = await onSave({
      monthly_goal_inr: goal,
      usd_to_inr: rate,
      cad_to_inr: cad,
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
          <p className="mt-1 text-sm text-muted">Your goal, dollar rates and daily targets. All totals show in ₹.</p>

          <div className="mt-5">
            <Field label="Monthly goal">
              <MoneyInput symbol="₹" value={draft.goal} onChange={set("goal")} placeholder="1,00,000" />
            </Field>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Field label="1 USD in ₹">
              <MoneyInput symbol="₹" value={draft.rate} onChange={set("rate")} placeholder="85" />
            </Field>
            <Field label="1 CAD in ₹">
              <MoneyInput symbol="₹" value={draft.cad} onChange={set("cad")} placeholder="61" />
            </Field>
          </div>

          <p className="mb-2 mt-5 text-[11px] font-medium uppercase tracking-wider text-muted">Daily targets</p>
          <div className="grid grid-cols-3 gap-3">
            {numberInput("whatsapps", "WhatsApps")}
            {numberInput("calls", "Calls")}
            {numberInput("emails", "Emails")}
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
