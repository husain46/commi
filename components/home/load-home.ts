import { connection } from "next/server";
import { cache } from "react";
import type { ActivityType } from "@/lib/activity";
import { addDays, todayISO } from "@/lib/date";
import { loadDay } from "@/lib/day-server";
import { loadRates } from "@/lib/fx";
import { loadMonthGoal } from "@/lib/goals";
import { MESSAGE_TYPES, OUTREACH_TYPES, isDue, startOfDayISO } from "@/lib/home";
import { LEAD_COLUMNS, type Lead } from "@/lib/leads";
import { fetchMeetings } from "@/lib/meetings";
import { DEFAULT_SETTINGS, PAYMENT_COLUMNS, monthOf, type Payment } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { TEMPLATE_COLUMNS, type Template } from "@/lib/templates";

export type Extras = { whatsapps: number; calls: number; emails: number };

// Everything the Command Center needs, loaded once per request (each section calls this).
export const loadHome = cache(async () => {
  await connection();
  const today = todayISO();
  const dayStart = startOfDayISO(today);
  const supabase = await createClient();
  const claims = await supabase.auth.getClaims();
  const userId = claims.data?.claims.sub ?? "";

  const [settings, work, day, leads, payments, todayActs, templates, fx, monthGoal, meetings] = await Promise.all([
    supabase
      .from("settings")
      .select("monthly_goal_inr, target_whatsapps, target_calls, target_emails")
      .maybeSingle(),
    supabase.from("daily_work").select("whatsapps, calls, emails").eq("date", today).maybeSingle(),
    loadDay(supabase, userId, today),
    supabase.from("leads").select(LEAD_COLUMNS).order("created_at", { ascending: false }),
    supabase.from("payments").select(PAYMENT_COLUMNS),
    supabase.from("activities").select("lead_id, type").gte("created_at", dayStart),
    supabase.from("message_templates").select(TEMPLATE_COLUMNS).order("created_at", { ascending: true }),
    loadRates(supabase, userId),
    loadMonthGoal(supabase, monthOf(today)),
    // Today's meetings + the last week's (for any still waiting for an outcome).
    fetchMeetings(supabase, startOfDayISO(addDays(today, -7)), startOfDayISO(addDays(today, 1))),
  ]);

  const s = settings.data;
  const acts = (todayActs.data ?? []) as { lead_id: string; type: ActivityType }[];
  const allLeads = ((leads.data ?? []) as Lead[]).map((l) => ({
    ...l,
    follow_up_count: Number(l.follow_up_count ?? 0),
  }));

  // Follow-ups cleared today = leads you contacted today that you had contacted before
  // (a brand-new first message isn't a follow-up).
  const touched = [...new Set(acts.filter((a) => OUTREACH_TYPES.includes(a.type)).map((a) => a.lead_id))];
  let cleared = 0;
  if (touched.length) {
    const { data } = await supabase
      .from("activities")
      .select("lead_id")
      .in("lead_id", touched)
      .lt("created_at", dayStart)
      .limit(1000);
    cleared = new Set((data ?? []).map((r) => r.lead_id as string)).size;
  }

  const extras: Extras = {
    whatsapps: work.data?.whatsapps ?? 0,
    calls: work.data?.calls ?? 0,
    emails: work.data?.emails ?? 0,
  };

  return {
    userId,
    today,
    rates: fx.rates,
    goal: monthGoal ?? (s ? Number(s.monthly_goal_inr) : DEFAULT_SETTINGS.monthly_goal_inr),
    targets: {
      messages: (s?.target_whatsapps ?? DEFAULT_SETTINGS.target_whatsapps) + (s?.target_emails ?? DEFAULT_SETTINGS.target_emails),
      calls: s?.target_calls ?? DEFAULT_SETTINGS.target_calls,
    },
    // From the activity log (extras are added on the client so the steppers stay live).
    logged: {
      messages: acts.filter((a) => MESSAGE_TYPES.includes(a.type)).length,
      calls: acts.filter((a) => a.type === "call").length,
      cleared,
    },
    extras,
    day,
    leads: allLeads,
    leadsError: Boolean(leads.error),
    moves: allLeads.filter((l) => isDue(l, today)),
    payments: ((payments.data ?? []) as Payment[]).map((p) => ({ ...p, amount: Number(p.amount) })),
    templates: (templates.data ?? []) as Template[],
    meetings: meetings.meetings,
  };
});

export type HomeData = Awaited<ReturnType<typeof loadHome>>;
