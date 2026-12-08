import { connection } from "next/server";
import { todayISO } from "@/lib/date";
import { createClient } from "@/lib/supabase/server";
import { CountersCard, type Counts, type Targets } from "./counters-card";
import { FollowUpsCard, sortFollowUps, type FollowUp } from "./follow-ups-card";
import { TasksCard, type Task } from "./tasks-card";

const DEFAULT_TARGETS: Targets = { whatsapps: 20, calls: 10, emails: 20 };

// Server part: loads targets, today's counts, follow-ups and tasks.
export async function WorkSection() {
  await connection();
  const today = todayISO();
  const supabase = await createClient();

  const [claims, settings, work, followUps, tasks] = await Promise.all([
    supabase.auth.getClaims(),
    supabase
      .from("settings")
      .select("target_whatsapps, target_calls, target_emails")
      .maybeSingle(),
    supabase
      .from("daily_work")
      .select("whatsapps, calls, emails")
      .eq("date", today)
      .maybeSingle(),
    supabase
      .from("leads")
      .select(
        "id, clinic_name, doctor_name, city, country, status, next_follow_up, waiting_on, last_contacted_at, last_contact_type, follow_up_count",
      )
      // Due today, overdue, or they replied (your move).
      .or(`next_follow_up.lte.${today},waiting_on.eq.me`)
      .not("status", "in", "(won,lost)")
      .order("next_follow_up", { ascending: true })
      .limit(50),
    supabase
      .from("tasks")
      .select("id, title, done, created_at")
      .eq("date", today)
      .order("created_at", { ascending: true }),
  ]);

  const userId = claims.data?.claims.sub ?? "";
  const s = settings.data;
  const targets: Targets = s
    ? { whatsapps: s.target_whatsapps, calls: s.target_calls, emails: s.target_emails }
    : DEFAULT_TARGETS;
  const counts: Counts = {
    whatsapps: work.data?.whatsapps ?? 0,
    calls: work.data?.calls ?? 0,
    emails: work.data?.emails ?? 0,
  };

  return (
    <div className="space-y-5">
      <CountersCard userId={userId} today={today} targets={targets} initial={counts} />
      <FollowUpsCard
        today={today}
        leads={sortFollowUps((followUps.data ?? []) as FollowUp[])}
        error={Boolean(followUps.error)}
      />
      <TasksCard
        userId={userId}
        today={today}
        initial={(tasks.data ?? []) as Task[]}
        loadError={Boolean(tasks.error)}
      />
    </div>
  );
}

export function WorkSkeleton() {
  return (
    <div className="space-y-5">
      {[3, 2, 3].map((rows, i) => (
        <div key={i} className="rounded-2xl border border-line bg-card p-5 md:p-6">
          <div className="h-5 w-24 rounded-full bg-line/80" />
          <div className="mt-5 space-y-2.5">
            {Array.from({ length: rows }).map((_, j) => (
              <div key={j} className="h-14 rounded-xl bg-line/40" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
