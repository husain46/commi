import { connection } from "next/server";
import { cache } from "react";
import type { ActivityType } from "@/lib/activity";
import { addDays, todayISO } from "@/lib/date";
import { loadDay } from "@/lib/day-server";
import { loadRates } from "@/lib/fx";
import { loadMonthGoal } from "@/lib/goals";
import { OUTREACH_TYPES, isDue, startOfDayISO } from "@/lib/home";
import { LEAD_COLUMNS, type Lead } from "@/lib/leads";
import { fetchMeetings } from "@/lib/meetings";
import { DEFAULT_SETTINGS, PAYMENT_COLUMNS, monthOf, type Payment } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { TEMPLATE_COLUMNS, type Template } from "@/lib/templates";
import { dateList, hitStreaks, ringTargets } from "@/lib/targets";
import { loadDayCounts, loadSnapshots, loadTargetSettings, targetsByDate, todayTargets } from "@/lib/targets-data";

export type Extras = { whatsapps: number; calls: number; emails: number };

// One line in "Today's activity".
export type FeedItem = { id: string; lead_id: string; type: ActivityType; note: string | null; created_at: string; lead_name: string | null };

// How far back the "days in a row" streaks look.
const STREAK_DAYS = 30;

// Everything the Command Center needs, loaded once per request (each section calls this).
export const loadHome = cache(async () => {
  await connection();
  const today = todayISO();
  const dayStart = startOfDayISO(today);
  const supabase = await createClient();
  const claims = await supabase.auth.getClaims();
  const userId = claims.data?.claims.sub ?? "";

  const historyDates = dateList(addDays(today, -STREAK_DAYS), addDays(today, -1));
  const [settings, work, day, leads, payments, todayActs, templates, fx, monthGoal, meetings, targetInfo, history, snapshots] = await Promise.all([
    supabase.from("settings").select("monthly_goal_inr").maybeSingle(),
    supabase.from("daily_work").select("whatsapps, calls, emails").eq("date", today).maybeSingle(),
    loadDay(supabase, userId, today),
    supabase.from("leads").select(LEAD_COLUMNS).order("created_at", { ascending: false }),
    supabase.from("payments").select(PAYMENT_COLUMNS),
    supabase
      .from("activities")
      .select("id, lead_id, type, note, created_at, leads(clinic_name)")
      .gte("created_at", dayStart)
      .order("created_at", { ascending: false })
      .limit(500),
    supabase.from("message_templates").select(TEMPLATE_COLUMNS).order("created_at", { ascending: true }),
    loadRates(supabase, userId),
    loadMonthGoal(supabase, monthOf(today)),
    // Today's meetings + the last week's (for any still waiting for an outcome).
    fetchMeetings(supabase, startOfDayISO(addDays(today, -7)), startOfDayISO(addDays(today, 1))),
    loadTargetSettings(supabase),
    loadDayCounts(supabase, historyDates),
    loadSnapshots(supabase, historyDates[0], today),
  ]);

  const s = settings.data;
  type ActWithLead = Omit<FeedItem, "lead_name"> & { leads: { clinic_name: string } | { clinic_name: string }[] | null };
  const feed: FeedItem[] = ((todayActs.data ?? []) as unknown as ActWithLead[]).map(({ leads: l, ...a }) => ({
    ...a,
    lead_name: (Array.isArray(l) ? l[0]?.clinic_name : l?.clinic_name) ?? null,
  }));
  const acts = feed;
  const allLeads = ((leads.data ?? []) as Lead[]).map((l) => ({
    ...l,
    follow_up_count: Number(l.follow_up_count ?? 0),
  }));

  // Follow-ups cleared today = leads you contacted today that you had contacted before
  // (a brand-new first message isn't a follow-up).
  const touched = [...new Set(acts.filter((a) => OUTREACH_TYPES.includes(a.type)).map((a) => a.lead_id))];
  let prior: string[] = [];
  if (touched.length) {
    const { data } = await supabase
      .from("activities")
      .select("lead_id")
      .in("lead_id", touched)
      .lt("created_at", dayStart)
      .limit(1000);
    prior = [...new Set((data ?? []).map((r) => r.lead_id as string))];
  }

  // Targets: today's snapshot (saved once a day), past days judged against their own snapshot.
  const targetsToday = await todayTargets(supabase, userId, today, targetInfo.settings, targetInfo.upgraded);
  const pastTargets = targetsByDate(historyDates, snapshots, targetInfo.settings);
  const streaks = hitStreaks(
    [...historyDates].reverse().map((d) => ({
      counts: history.counts.get(d)!,
      targets: ringTargets(pastTargets.get(d)!),
    })),
  );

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
    targets: ringTargets(targetsToday),
    targetsUpgraded: targetInfo.upgraded,
    streaks,
    // Today's activity log (newest first) — counts are worked out from it on the client, live.
    feed,
    prior, // leads contacted before today → contacting them today is a follow-up
    newLeadIds: allLeads.filter((l) => new Date(l.created_at).getTime() >= new Date(dayStart).getTime()).map((l) => l.id),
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
