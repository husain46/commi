"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useMemo, useState } from "react";
import { Stagger, StaggerItem } from "@/components/motion";
import { daysBetween } from "@/lib/date";
import type { Currency, LeadStatus } from "@/lib/leads";
import {
  PAYMENT_COLUMNS,
  TYPE_LABEL,
  formatMoney,
  inrHint,
  lastMonths,
  monthLabel,
  monthOf,
  settingsTargets,
  toINR,
  type FxSnapshot,
  type Payment,
  type PaymentInput,
  type Rates,
  type Settings,
} from "@/lib/money";
import { saveMonthGoal } from "@/lib/goals";
import { saveTodaySnapshot } from "@/lib/targets-data";
import { GoalConfetti } from "@/components/goal-confetti";
import { createClient } from "@/lib/supabase/client";
import { IncomeChart } from "./income-chart";
import { PaymentPanel } from "./payment-panel";
import { SettingsModal } from "./settings-modal";

export type LeadOption = {
  id: string;
  clinic_name: string;
  billing_name: string | null;
  status: LeadStatus;
  quote_amount: number | null;
  quote_currency: Currency;
  care_plan_monthly: number | null;
};

type Props = {
  userId: string;
  today: string;
  initialPayments: Payment[];
  initialSettings: Settings;
  initialFx: FxSnapshot; // live ₹ rates + when they were fetched
  targetsUpgraded: boolean; // migration 008 run → new leads / follow-ups / weekday targets can be saved
  leads: LeadOption[];
  loadError: boolean;
};

type Filter = "all" | "pending" | "paid";
type PanelState = { id: string | null } | null; // id null → new payment

const spring = { type: "spring", stiffness: 420, damping: 34 } as const;
const FILTER_LABEL: Record<Filter, string> = { all: "All", pending: "Pending", paid: "Paid" };

export function MoneyBoard({ userId, today, initialPayments, initialSettings, initialFx, targetsUpgraded, leads, loadError }: Props) {
  const supabase = useMemo(() => createClient(), []);
  const [payments, setPayments] = useState(initialPayments);
  const [settings, setSettings] = useState(initialSettings);
  const [fx, setFx] = useState(initialFx);
  const [filter, setFilter] = useState<Filter>("all");
  const [panel, setPanel] = useState<PanelState>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [error, setError] = useState<string | null>(loadError ? "Couldn't load your money data. Refresh to try again." : null);

  // Next.js keeps this page alive between visits → take fresh server data when it arrives.
  const [prev, setPrev] = useState({ initialPayments, initialSettings, initialFx });
  if (prev.initialPayments !== initialPayments || prev.initialSettings !== initialSettings || prev.initialFx !== initialFx) {
    setPrev({ initialPayments, initialSettings, initialFx });
    setPayments(initialPayments);
    setSettings(initialSettings);
    setFx(initialFx);
  }

  // ---------- numbers ----------
  const rates = fx.rates;
  const thisMonth = monthOf(today);
  const stats = useMemo(() => {
    const paidThisMonth = payments.filter((p) => p.status === "paid" && p.paid_date && monthOf(p.paid_date) === thisMonth);
    const sum = (list: Payment[]) => list.reduce((n, p) => n + toINR(p.amount, p.currency, rates), 0);
    const pending = payments.filter((p) => p.status === "pending");
    const wonCare = leads.filter((l) => l.status === "won" && l.care_plan_monthly != null);
    return {
      earned: sum(paidThisMonth),
      // Per currency, e.g. ["₹20,000", "$300"] — only the ones with money in them.
      earnedParts: [...new Set(paidThisMonth.map((p) => p.currency))]
        .map((c) => ({
          c,
          n: paidThisMonth.filter((p) => p.currency === c).reduce((n, p) => n + Number(p.amount), 0),
        }))
        .filter((x) => x.n > 0)
        .sort((a, b) => (a.c === "INR" ? -1 : b.c === "INR" ? 1 : 0))
        .map((x) => formatMoney(x.n, x.c)),
      pending: sum(pending),
      pendingCount: pending.length,
      overdue: pending.filter((p) => p.due_date && p.due_date < today).length,
      careReceived: sum(paidThisMonth.filter((p) => p.type === "care_plan")),
      careExpected: wonCare.reduce((n, l) => n + toINR(Number(l.care_plan_monthly), l.quote_currency, rates), 0),
      careClients: wonCare.length,
      months: lastMonths(today, 6).map((key) => ({
        key,
        inr: sum(payments.filter((p) => p.status === "paid" && p.paid_date && monthOf(p.paid_date) === key)),
      })),
    };
  }, [payments, leads, rates, thisMonth, today]);

  const goal = settings.monthly_goal_inr;
  const goalPct = goal > 0 ? Math.min(1, stats.earned / goal) : 0;

  const counts = {
    all: payments.length,
    pending: stats.pendingCount,
    paid: payments.length - stats.pendingCount,
  };
  const list = useMemo(() => {
    const pending = payments
      .filter((p) => p.status === "pending")
      .sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"));
    const paid = payments
      .filter((p) => p.status === "paid")
      .sort((a, b) => (b.paid_date ?? "").localeCompare(a.paid_date ?? ""));
    return filter === "pending" ? pending : filter === "paid" ? paid : [...pending, ...paid];
  }, [payments, filter]);

  // ---------- saving ----------
  async function markPaid(p: Payment) {
    setError(null);
    setPayments((ps) => ps.map((x) => (x.id === p.id ? { ...x, status: "paid", paid_date: today } : x)));
    const { error } = await supabase.from("payments").update({ status: "paid", paid_date: today }).eq("id", p.id);
    if (error) {
      setPayments((ps) => ps.map((x) => (x.id === p.id ? p : x)));
      setError(`Couldn't mark ${p.client_name} as paid — check your connection.`);
    }
  }

  const closePanel = useCallback(() => setPanel(null), []);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);

  async function save(input: PaymentInput): Promise<string | null> {
    if (!panel) return null;
    const query = panel.id
      ? supabase.from("payments").update(input).eq("id", panel.id)
      : supabase.from("payments").insert({ user_id: userId, ...input });
    const { data, error } = await query.select(PAYMENT_COLUMNS).single();
    if (error || !data) return "Couldn't save the payment — check your connection.";
    const saved = { ...(data as Payment), amount: Number((data as Payment).amount) };
    setPayments((ps) => (panel.id ? ps.map((p) => (p.id === panel.id ? saved : p)) : [saved, ...ps]));
    closePanel();
    return null;
  }

  async function remove(): Promise<string | null> {
    if (!panel?.id) return null;
    const id = panel.id;
    const { error } = await supabase.from("payments").delete().eq("id", id);
    if (error) return "Couldn't delete — check your connection.";
    setPayments((ps) => ps.filter((p) => p.id !== id));
    closePanel();
    return null;
  }

  async function saveSettings(next: Settings): Promise<string | null> {
    const base = {
      user_id: userId,
      monthly_goal_inr: next.monthly_goal_inr,
      target_whatsapps: next.target_whatsapps,
      target_calls: next.target_calls,
      target_emails: next.target_emails,
    };
    const row = targetsUpgraded
      ? { ...base, target_new_leads: next.target_new_leads, target_follow_ups: next.target_follow_ups, weekday_targets: next.weekday_targets }
      : base;
    const { error } = await supabase.from("settings").upsert(row, { onConflict: "user_id" });
    if (error) return "Couldn't save settings — check your connection.";
    // The goal is stored per month too (the home page reads this month's).
    await saveMonthGoal(supabase, userId, thisMonth, next.monthly_goal_inr);
    // Today follows the new targets; past days keep the targets they had.
    if (targetsUpgraded) await saveTodaySnapshot(supabase, userId, today, settingsTargets(next));
    setSettings(next);
    closeSettings();
    return null;
  }

  const panelPayment = panel?.id ? (payments.find((p) => p.id === panel.id) ?? null) : null;

  return (
    <>
      <GoalConfetti month={thisMonth} reached={goal > 0 && stats.earned >= goal} />
      <Stagger>
        <StaggerItem className="mb-5 flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-muted">{monthLabel(thisMonth, true)}</p>
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={() => setSettingsOpen(true)}
            className="flex h-10 items-center gap-2 rounded-xl border border-line bg-card px-3.5 text-sm font-medium text-muted transition-colors hover:text-ink"
          >
            <GearIcon />
            Settings
          </motion.button>
        </StaggerItem>

        <AnimatePresence>
          {error && (
            <motion.p
              role="alert"
              initial={{ opacity: 0, height: 0, marginBottom: 0 }}
              animate={{ opacity: 1, height: "auto", marginBottom: 20 }}
              exit={{ opacity: 0, height: 0, marginBottom: 0 }}
              className="overflow-hidden rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-chiffon"
            >
              {error}
            </motion.p>
          )}
        </AnimatePresence>

        {/* ---------- Top cards ---------- */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          <StaggerItem>
            <StatCard label="Earned this month" value={formatMoney(stats.earned, "INR")}>
              {stats.earnedParts.length > 1 || (stats.earnedParts.length === 1 && !stats.earnedParts[0].startsWith("₹"))
                ? stats.earnedParts.join(" + ")
                : stats.earned > 0
                  ? "All in ₹"
                  : "Nothing paid yet"}
            </StatCard>
          </StaggerItem>
          <StaggerItem>
            <StatCard
              label="Monthly goal"
              value={`${Math.round(goalPct * 100)}%`}
              highlight={goalPct >= 1}
              bar={goalPct}
            >
              {goalPct >= 1
                ? `Goal reached · ${formatMoney(goal, "INR")}`
                : `${formatMoney(Math.max(0, goal - stats.earned), "INR")} to go of ${formatMoney(goal, "INR")}`}
            </StatCard>
          </StaggerItem>
          <StaggerItem>
            <StatCard label="Pending" value={formatMoney(stats.pending, "INR")}>
              {stats.pendingCount === 0 ? (
                "All clear"
              ) : (
                <>
                  {stats.pendingCount} payment{stats.pendingCount === 1 ? "" : "s"}
                  {stats.overdue > 0 && <span className="text-accent-soft"> · {stats.overdue} overdue</span>}
                </>
              )}
            </StatCard>
          </StaggerItem>
          <StaggerItem>
            <StatCard label="Care plans / month" value={formatMoney(stats.careExpected, "INR")}>
              {stats.careClients > 0
                ? `${stats.careClients} won client${stats.careClients === 1 ? "" : "s"} · ${formatMoney(stats.careReceived, "INR")} received`
                : `${formatMoney(stats.careReceived, "INR")} received this month`}
            </StatCard>
          </StaggerItem>
        </div>

        <div className="mt-5 grid grid-cols-1 items-start gap-5 lg:grid-cols-5">
          {/* ---------- Chart ---------- */}
          <StaggerItem className="lg:col-span-2">
            <IncomeChart months={stats.months} goal={goal} currentKey={thisMonth} />
          </StaggerItem>

          {/* ---------- Payments ---------- */}
          <StaggerItem className="lg:col-span-3">
            <section className="rounded-2xl border border-line bg-card p-5 md:p-6">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold tracking-tight text-ink">Payments</h2>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setPanel({ id: null })}
                  className="flex h-10 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-sm font-semibold text-chiffon transition-colors hover:bg-accent-soft"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden>
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                  Add payment
                </motion.button>
              </div>

              <div className="mt-4 flex rounded-xl border border-line bg-base p-1" role="tablist" aria-label="Payment status">
                {(["all", "pending", "paid"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    role="tab"
                    aria-selected={filter === f}
                    onClick={() => setFilter(f)}
                    className={`relative flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg text-sm font-medium transition-colors ${
                      filter === f ? "text-chiffon" : "text-muted hover:text-ink"
                    }`}
                  >
                    {filter === f && (
                      <motion.span layoutId="payment-filter" transition={spring} className="absolute inset-0 rounded-lg bg-card" />
                    )}
                    <span className="relative">{FILTER_LABEL[f]}</span>
                    <span className="relative text-xs tabular-nums text-muted">{counts[f]}</span>
                  </button>
                ))}
              </div>

              <ul className="mt-4 space-y-2">
                <AnimatePresence initial={false} mode="popLayout">
                  {list.map((p) => (
                    <PaymentRow
                      key={p.id}
                      payment={p}
                      today={today}
                      rates={rates}
                      onOpen={() => setPanel({ id: p.id })}
                      onMarkPaid={() => markPaid(p)}
                    />
                  ))}
                </AnimatePresence>
              </ul>
              {list.length === 0 && (
                <p className="mt-4 rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">
                  {filter === "pending" ? "Nothing pending." : filter === "paid" ? "No paid payments yet." : "No payments yet. Add your first one."}
                </p>
              )}
            </section>
          </StaggerItem>
        </div>
      </Stagger>

      <AnimatePresence>
        {panel && (
          <PaymentPanel
            key={panel.id ?? "new"}
            payment={panelPayment}
            defaultStatus={filter === "paid" ? "paid" : "pending"}
            leads={leads}
            rates={rates}
            today={today}
            onClose={closePanel}
            onSave={save}
            onDelete={remove}
          />
        )}
        {settingsOpen && (
          <SettingsModal
            key="settings"
            settings={settings}
            targetsUpgraded={targetsUpgraded}
            fx={fx}
            onRatesRefreshed={setFx}
            onClose={closeSettings}
            onSave={saveSettings}
          />
        )}
      </AnimatePresence>
    </>
  );
}

function StatCard({
  label,
  value,
  children,
  bar,
  highlight,
}: {
  label: string;
  value: string;
  children: React.ReactNode;
  bar?: number; // 0–1 → animated progress bar
  highlight?: boolean;
}) {
  return (
    <section className="flex h-full flex-col rounded-2xl border border-line bg-card p-4 md:p-5">
      <h2 className="text-xs font-medium text-muted">{label}</h2>
      <motion.p
        key={value}
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        className={`mt-2 truncate text-xl font-semibold tabular-nums tracking-tight md:text-2xl ${
          highlight ? "text-chiffon" : "text-ink"
        }`}
      >
        {value}
      </motion.p>
      {bar !== undefined && (
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={Math.round(bar * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${bar * 100}%` }}
            transition={{ type: "spring", stiffness: 90, damping: 20, delay: 0.2 }}
            className={`h-full rounded-full ${bar >= 1 ? "bg-chiffon" : "bg-accent-soft"}`}
          />
        </div>
      )}
      <p className="mt-auto pt-2 text-xs leading-snug text-muted">{children}</p>
    </section>
  );
}

function PaymentRow({
  payment: p,
  today,
  rates,
  onOpen,
  onMarkPaid,
}: {
  payment: Payment;
  today: string;
  rates: Rates;
  onOpen: () => void;
  onMarkPaid: () => void;
}) {
  const pending = p.status === "pending";
  const overdue = pending && p.due_date !== null && p.due_date < today;
  const inr = inrHint(p.amount, p.currency, rates);
  const when = pending
    ? p.due_date
      ? overdue
        ? `Overdue ${daysBetween(p.due_date, today)}d`
        : p.due_date === today
          ? "Due today"
          : `Due ${shortDate(p.due_date)}`
      : "No due date"
    : p.paid_date
      ? `Paid ${shortDate(p.paid_date)}`
      : "Paid";

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.15 } }}
      transition={{ type: "spring", stiffness: 420, damping: 36 }}
      className="flex items-center gap-2 rounded-xl border border-line bg-base/40 pr-2 transition-colors hover:bg-card-hover"
    >
      <button type="button" onClick={onOpen} className="flex min-h-[60px] min-w-0 flex-1 items-center gap-3 px-4 py-2.5 text-left">
        <span
          aria-hidden
          className={`h-2 w-2 shrink-0 rounded-full ${pending ? (overdue ? "bg-accent-soft" : "bg-muted") : "bg-chiffon"}`}
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-medium text-ink">{p.client_name}</span>
          <span className="block truncate text-xs text-muted">
            {TYPE_LABEL[p.type]} · <span className={overdue ? "text-accent-soft" : ""}>{when}</span>
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className={`block text-[15px] font-semibold tabular-nums ${pending ? "text-ink" : "text-chiffon"}`}>
            {formatMoney(p.amount, p.currency)}
          </span>
          {inr && <span className="block text-[11px] tabular-nums text-muted">{inr}</span>}
        </span>
      </button>
      {pending && (
        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          onClick={onMarkPaid}
          aria-label={`Mark ${p.client_name} as paid`}
          className="h-10 shrink-0 rounded-lg border border-line px-3 text-xs font-semibold text-chiffon transition-colors hover:border-accent hover:bg-accent/15"
        >
          Mark paid
        </motion.button>
      )}
    </motion.li>
  );
}

function shortDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}

function GearIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </svg>
  );
}
