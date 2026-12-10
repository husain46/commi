"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { BackupButton } from "@/components/review/backup-button";
import { Field, MoneyInput, inputClass, parseMoney } from "@/components/ui/form";
import { refreshRates } from "@/lib/fx-actions";
import { formatMoney, ratesUpdatedLabel, type FxSnapshot, type Settings } from "@/lib/money";
import { TARGET_FIELDS, WEEKDAYS, type DayTargets, type Weekday } from "@/lib/targets";

type TargetDraft = Record<keyof DayTargets, string>;

const WEEKDAY_NAME: Record<Weekday, string> = {
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
};

const toDraft = (t: DayTargets): TargetDraft => ({
  whatsapps: String(t.whatsapps),
  calls: String(t.calls),
  emails: String(t.emails),
  new_leads: String(t.new_leads),
  follow_ups: String(t.follow_ups),
});

// "20" → 20, anything else → NaN
const parseTarget = (v: string) => (/^\d{1,4}$/.test(v.trim()) ? Number(v) : NaN);

function parseDraft(d: TargetDraft): DayTargets | null {
  const out = Object.fromEntries(TARGET_FIELDS.map((f) => [f.key, parseTarget(d[f.key])])) as DayTargets;
  return Object.values(out).some(Number.isNaN) ? null : out;
}

// Small modal: monthly goal, live currency rates (refresh) and daily targets (WhatsApps / calls / emails).
// Bottom sheet on phones, centred card on bigger screens. Render inside <AnimatePresence>.
export function SettingsModal({
  settings,
  targetsUpgraded,
  fx,
  onRatesRefreshed,
  onClose,
  onSave,
}: {
  settings: Settings;
  targetsUpgraded: boolean;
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

  const [goal, setGoal] = useState(String(settings.monthly_goal_inr));
  const [every, setEvery] = useState<TargetDraft>(
    toDraft({
      whatsapps: settings.target_whatsapps,
      calls: settings.target_calls,
      emails: settings.target_emails,
      new_leads: settings.target_new_leads,
      follow_ups: settings.target_follow_ups,
    }),
  );
  const [days, setDays] = useState<Partial<Record<Weekday, TargetDraft>>>(() =>
    Object.fromEntries(Object.entries(settings.weekday_targets).map(([k, v]) => [k, toDraft(v as DayTargets)])),
  );
  const [perDay, setPerDay] = useState(Object.keys(settings.weekday_targets).length > 0);
  const [day, setDay] = useState<Weekday>("mon");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fields = targetsUpgraded ? TARGET_FIELDS : TARGET_FIELDS.filter((f) => f.key !== "new_leads" && f.key !== "follow_ups");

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
    const goalNum = parseMoney(goal);
    const base = parseDraft(every);
    const weekday: Settings["weekday_targets"] = {};
    let badDay = false;
    if (perDay && targetsUpgraded) {
      for (const [k, d] of Object.entries(days)) {
        const t = d ? parseDraft(d) : null;
        if (!t) badDay = true;
        else weekday[k as Weekday] = t;
      }
    }
    if (goalNum === null || Number.isNaN(goalNum) || !base || badDay) {
      setError("Use plain numbers: goal like 100000, targets like 20.");
      return;
    }
    setSaving(true);
    setError(null);
    const err = await onSave({
      monthly_goal_inr: goalNum,
      target_whatsapps: base.whatsapps,
      target_calls: base.calls,
      target_emails: base.emails,
      target_new_leads: base.new_leads,
      target_follow_ups: base.follow_ups,
      weekday_targets: weekday,
    });
    setSaving(false);
    if (err) setError(err);
  }

  const grid = (d: TargetDraft, onChange: (k: keyof DayTargets, v: string) => void, idPrefix: string) => (
    <div className="grid grid-cols-3 gap-3">
      {fields.map((f) => (
        <Field key={f.key} label={f.label}>
          <input
            id={`${idPrefix}-${f.key}`}
            inputMode="numeric"
            value={d[f.key]}
            onChange={(e) => onChange(f.key, e.target.value)}
            maxLength={4}
            className={`${inputClass} text-center tabular-nums`}
          />
        </Field>
      ))}
    </div>
  );

  const dayDraft = days[day];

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
        className="relative max-h-[92dvh] w-full overflow-y-auto overscroll-contain rounded-t-2xl border border-line bg-card sm:max-w-md sm:rounded-2xl"
      >
        <form onSubmit={submit} className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:p-6">
          <h2 className="text-lg font-semibold tracking-tight text-ink">Settings</h2>
          <p className="mt-1 text-sm text-muted">Your goal and daily targets. All totals show in ₹ at live rates.</p>

          <div className="mt-5">
            <Field label="Monthly goal">
              <MoneyInput symbol="₹" value={goal} onChange={setGoal} placeholder="1,00,000" />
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

          <p className="mb-2 mt-5 text-[11px] font-medium uppercase tracking-wider text-muted">
            Daily targets{perDay && targetsUpgraded ? " · every other day" : ""}
          </p>
          {grid(every, (k, v) => setEvery((d) => ({ ...d, [k]: v })), "every")}

          {targetsUpgraded ? (
            <div className="mt-4 rounded-xl border border-line bg-base/60 p-3.5">
              <label className="flex cursor-pointer items-center justify-between gap-3">
                <span className="min-w-0">
                  <span className="block text-sm text-ink">Different targets per weekday</span>
                  <span className="block text-xs text-muted">e.g. lighter Fridays, calls only on weekdays</span>
                </span>
                <input
                  type="checkbox"
                  checked={perDay}
                  onChange={(e) => setPerDay(e.target.checked)}
                  className="peer sr-only"
                />
                <span
                  aria-hidden
                  className={`relative h-6 w-11 shrink-0 rounded-full transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-accent ${
                    perDay ? "bg-accent" : "bg-line"
                  }`}
                >
                  <motion.span
                    layout
                    transition={{ type: "spring", stiffness: 500, damping: 34 }}
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-chiffon ${perDay ? "right-0.5" : "left-0.5"}`}
                  />
                </span>
              </label>

              <AnimatePresence initial={false}>
                {perDay && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="mt-3 grid grid-cols-7 gap-1" role="tablist" aria-label="Weekday">
                      {WEEKDAYS.map((w) => (
                        <button
                          key={w.key}
                          type="button"
                          role="tab"
                          aria-selected={day === w.key}
                          onClick={() => setDay(w.key)}
                          className={`relative flex h-10 flex-col items-center justify-center rounded-lg text-xs font-medium transition-colors ${
                            day === w.key ? "bg-card text-chiffon ring-1 ring-accent/60" : "text-muted hover:text-ink"
                          }`}
                        >
                          {w.label}
                          <span
                            aria-hidden
                            className={`mt-0.5 h-1 w-1 rounded-full ${days[w.key] ? "bg-chiffon" : "bg-transparent"}`}
                          />
                        </button>
                      ))}
                    </div>

                    <div className="mt-3">
                      {dayDraft ? (
                        <>
                          <div className="mb-2 flex items-center justify-between gap-3">
                            <p className="text-sm text-ink">{WEEKDAY_NAME[day]}</p>
                            <button
                              type="button"
                              onClick={() =>
                                setDays((ds) => {
                                  const next = { ...ds };
                                  delete next[day];
                                  return next;
                                })
                              }
                              className="text-xs text-muted transition-colors hover:text-ink"
                            >
                              Use every-day targets
                            </button>
                          </div>
                          {grid(dayDraft, (k, v) => setDays((ds) => ({ ...ds, [day]: { ...dayDraft, [k]: v } })), day)}
                        </>
                      ) : (
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-sm text-muted">{WEEKDAY_NAME[day]}: same as every day.</p>
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.95 }}
                            onClick={() => setDays((ds) => ({ ...ds, [day]: { ...every } }))}
                            className="h-9 shrink-0 rounded-lg border border-line px-3 text-xs font-semibold text-chiffon transition-colors hover:border-accent hover:bg-accent/15"
                          >
                            Set own targets
                          </motion.button>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
              <p className="mt-3 text-[11px] text-muted/70">Changes apply from today. Past days keep the targets they had.</p>
            </div>
          ) : (
            <p className="mt-3 text-xs text-muted">Run migration 008 to add New leads, Follow-ups and per-weekday targets.</p>
          )}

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
