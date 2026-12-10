import { notFound } from "next/navigation";
import { connection } from "next/server";
import type { ActivityType } from "@/lib/activity";
import { AUDIT_COLUMNS, type AuditEntry } from "@/lib/audit";
import { addDays, todayISO } from "@/lib/date";
import { SCORE_COLUMNS, computeDayScore, type DayScore } from "@/lib/day-score";
import { PRAYERS, prayersDone } from "@/lib/deen";
import { loadRates } from "@/lib/fx";
import { startOfDayISO } from "@/lib/home";
import { isOpen, type LeadStatus } from "@/lib/leads";
import { fetchMeetings } from "@/lib/meetings";
import { PAYMENT_COLUMNS, toINR, type Payment } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { ringTargets, targetsFor } from "@/lib/targets";
import { loadDayCounts, loadSnapshots, loadTargetSettings } from "@/lib/targets-data";
import { fetchTasks } from "@/lib/tasks";
import { DayView, FutureDay, type DayAct } from "./day-view";

const ISO = /^\d{4}-\d{2}-\d{2}$/;

// Server part of /calendar/[day]: everything that happened on one day.
export async function DaySection({ params }: { params: Promise<{ day: string }> }) {
  await connection();
  const { day } = await params;
  if (!ISO.test(day) || Number.isNaN(Date.parse(day))) notFound();
  const today = todayISO();
  if (day > today) return <FutureDay date={day} today={today} />;

  const start = startOfDayISO(day);
  const end = startOfDayISO(addDays(day, 1));
  const supabase = await createClient();
  const claims = await supabase.auth.getClaims();
  const userId = claims.data?.claims.sub ?? "";

  const [deen, tasks, acts, counts, targetInfo, snapshots, meetings, payments, leads, audit, saved, fx] = await Promise.all([
    supabase.from("deen_log").select("fajr, dhuhr, asr, maghrib, isha, quran, quran_note").eq("date", day).maybeSingle(),
    fetchTasks(supabase, day, day),
    supabase
      .from("activities")
      .select("id, lead_id, type, note, created_at, leads(clinic_name)")
      .gte("created_at", start)
      .lt("created_at", end)
      .order("created_at", { ascending: true })
      .limit(2000),
    loadDayCounts(supabase, [day]),
    loadTargetSettings(supabase),
    loadSnapshots(supabase, day, day),
    fetchMeetings(supabase, start, end),
    supabase.from("payments").select(PAYMENT_COLUMNS).eq("status", "paid").eq("paid_date", day),
    supabase.from("leads").select("id, clinic_name, status, next_follow_up, created_at, niche, country"),
    supabase.from("audit_log").select(AUDIT_COLUMNS).gte("created_at", start).lt("created_at", end).order("created_at", { ascending: true }),
    supabase.from("day_scores").select(SCORE_COLUMNS).eq("date", day).maybeSingle(),
    loadRates(supabase, userId),
  ]);

  // Wins that day (needs migration 007 — skipped quietly before it).
  const winsRes = await supabase.from("leads").select("id, clinic_name, won_at").gte("won_at", start).lt("won_at", end);

  type LeadLite = { id: string; clinic_name: string; status: LeadStatus; next_follow_up: string | null; created_at: string; niche: string | null; country: string };
  const allLeads = (leads.data ?? []) as LeadLite[];
  const nameOf = new Map(allLeads.map((l) => [l.id, l.clinic_name]));

  type Row = Omit<DayAct, "lead_name" | "follow_up"> & { leads: { clinic_name: string } | { clinic_name: string }[] | null };
  const actList: DayAct[] = ((acts.data ?? []) as unknown as Row[]).map(({ leads: l, ...a }) => ({
    ...a,
    type: a.type as ActivityType,
    lead_name: (Array.isArray(l) ? l[0]?.clinic_name : l?.clinic_name) ?? nameOf.get(a.lead_id) ?? null,
    follow_up: counts.seenBefore.has(a.lead_id) && ["whatsapp", "call", "email", "demo_sent", "proposal_sent"].includes(a.type),
  }));

  const c = counts.counts.get(day)!;
  const targets = ringTargets(snapshots.get(day) ?? targetsFor(day, targetInfo.settings));
  const dayTasks = tasks.tasks;
  const d = (deen.data ?? {}) as Record<string, unknown>;
  const touched = new Set(actList.map((a) => a.lead_id));

  // Day Score: the saved one, else worked out now (today = so far).
  let score = (saved.data as DayScore | null) ?? null;
  const scoreLive = !score;
  if (!score) {
    const missed = allLeads.filter(
      (l) =>
        isOpen(l.status) &&
        l.next_follow_up !== null &&
        l.next_follow_up <= day &&
        todayISO(new Date(l.created_at)) <= day &&
        !touched.has(l.id),
    ).length;
    score = computeDayScore(day, {
      prayers: prayersDone(d as Record<string, boolean>),
      messages: c.messages,
      calls: c.calls,
      targets: { messages: targets.messages, calls: targets.calls },
      tasksDone: dayTasks.filter((t) => t.done).length,
      tasksTotal: dayTasks.length,
      cleared: c.follow_ups,
      missed,
    });
  }

  const paid = ((payments.data ?? []) as Payment[]).map((p) => ({ ...p, amount: Number(p.amount) }));
  const auditReady = !audit.error;
  const entries = (audit.data ?? []) as AuditEntry[];
  const dayStartMs = new Date(start).getTime();
  const dayEndMs = new Date(end).getTime();

  return (
    <DayView
      date={day}
      today={today}
      score={score}
      scoreLive={scoreLive}
      targets={targets}
      counts={c}
      prayers={PRAYERS.map((p) => ({ key: p.key, name: p.name, done: Boolean(d[p.key]) }))}
      quran={{ done: Boolean(d.quran), note: (d.quran_note as string | null) ?? null }}
      tasks={dayTasks}
      acts={actList}
      meetings={meetings.meetings.map((m) => ({ ...m, lead_name: m.lead_id ? (nameOf.get(m.lead_id) ?? null) : null }))}
      payments={paid}
      paidINR={paid.reduce((n, p) => n + toINR(p.amount, p.currency, fx.rates), 0)}
      rates={fx.rates}
      newLeads={allLeads
        .filter((l) => {
          const t = new Date(l.created_at).getTime();
          return t >= dayStartMs && t < dayEndMs;
        })
        .map((l) => ({ id: l.id, name: l.clinic_name, niche: l.niche, country: l.country }))}
      wins={((winsRes.error ? [] : winsRes.data) ?? []).map((w) => ({ id: w.id as string, name: w.clinic_name as string }))}
      stageChanges={entries.filter((e) => e.action === "stage_changed")}
      changes={entries.filter((e) => e.action !== "stage_changed")}
      auditReady={auditReady}
    />
  );
}
