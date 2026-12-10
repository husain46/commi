import { connection } from "next/server";
import { todayISO } from "@/lib/date";
import { DEFAULT_SETTINGS, PAYMENT_COLUMNS, monthOf, type Payment, type Settings } from "@/lib/money";
import { loadRates } from "@/lib/fx";
import { loadMonthGoal } from "@/lib/goals";
import { loadTargetSettings } from "@/lib/targets-data";
import { createClient } from "@/lib/supabase/server";
import { MoneyBoard, type LeadOption } from "./money-board";

// Server part: loads payments, settings, live ₹ rates and leads (for linking a payment to a
// lead + expected care plan income), then hands them to the interactive page.
export async function MoneySection() {
  await connection();
  const today = todayISO();
  const supabase = await createClient();

  const claims = await supabase.auth.getClaims();
  const userId = claims.data?.claims.sub ?? "";
  const [payments, settings, leads, fx, goal, targetInfo] = await Promise.all([
    supabase.from("payments").select(PAYMENT_COLUMNS).order("created_at", { ascending: false }),
    supabase.from("settings").select("monthly_goal_inr").maybeSingle(),
    supabase
      .from("leads")
      .select("id, clinic_name, billing_name, status, quote_amount, quote_currency, care_plan_monthly")
      .order("clinic_name", { ascending: true }),
    loadRates(supabase, userId),
    loadMonthGoal(supabase, monthOf(today)),
    loadTargetSettings(supabase),
  ]);

  const s = settings.data;
  const monthGoal = goal ?? (s ? Number(s.monthly_goal_inr) : DEFAULT_SETTINGS.monthly_goal_inr);
  const t = targetInfo.settings;
  const cleanSettings: Settings = {
    monthly_goal_inr: monthGoal,
    target_whatsapps: t.whatsapps,
    target_calls: t.calls,
    target_emails: t.emails,
    target_new_leads: t.new_leads,
    target_follow_ups: t.follow_ups,
    weekday_targets: t.weekday,
  };

  return (
    <MoneyBoard
      userId={userId}
      today={today}
      initialPayments={((payments.data ?? []) as Payment[]).map((p) => ({ ...p, amount: Number(p.amount) }))}
      initialSettings={cleanSettings}
      targetsUpgraded={targetInfo.upgraded}
      initialFx={{ rates: fx.rates, updatedAt: fx.updatedAt }}
      leads={(leads.data ?? []) as LeadOption[]}
      loadError={Boolean(payments.error || settings.error)}
    />
  );
}

export function MoneySkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="skeleton">
      <div className="mb-5 flex items-center justify-between">
        <div className="h-4 w-32 rounded-full bg-line/70" />
        <div className="h-10 w-28 rounded-xl bg-line/50" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-[132px] rounded-2xl border border-line bg-card p-5">
            <div className="h-3 w-16 rounded-full bg-line/70" />
            <div className="mt-4 h-7 w-24 rounded-full bg-line/60" />
            <div className="mt-4 h-2 w-full rounded-full bg-line/40" />
          </div>
        ))}
      </div>
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-5">
        <div className="h-72 rounded-2xl border border-line bg-card lg:col-span-2" />
        <div className="h-72 rounded-2xl border border-line bg-card lg:col-span-3" />
      </div>
    </div>
  );
}
