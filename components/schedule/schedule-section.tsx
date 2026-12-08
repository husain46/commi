import { connection } from "next/server";
import { todayISO } from "@/lib/date";
import { loadDay } from "@/lib/day-server";
import { createClient } from "@/lib/supabase/server";
import { ScheduleBoard } from "./schedule-board";

// Server part of /schedule: time blocks, tasks + carry over, Day Scores.
export async function ScheduleSection() {
  await connection();
  const today = todayISO();
  const supabase = await createClient();
  const claims = await supabase.auth.getClaims();
  const userId = claims.data?.claims.sub ?? "";
  const day = await loadDay(supabase, userId, today);

  return (
    <ScheduleBoard
      userId={userId}
      today={today}
      times={day.times}
      blocks={day.blocks}
      blocksSaved={day.blocksSaved}
      tasks={day.tasks}
      carry={day.carry}
      tasksError={day.tasksError}
      tasksUpgraded={day.tasksUpgraded}
      scores={day.scores}
      streak={day.streak}
    />
  );
}

export function ScheduleSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="skeleton grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
      <div className="rounded-2xl border border-line bg-card p-5 md:p-6">
        <div className="h-5 w-32 rounded-full bg-line/80" />
        <div className="mt-5 space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-[74px] rounded-xl bg-line/40" />
          ))}
        </div>
      </div>
      <div className="space-y-5">
        <div className="rounded-2xl border border-line bg-card p-5 md:p-6">
          <div className="h-5 w-20 rounded-full bg-line/80" />
          <div className="mt-4 h-11 rounded-xl bg-line/40" />
          <div className="mt-3 space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-14 rounded-xl bg-line/40" />
            ))}
          </div>
        </div>
        <div className="h-64 rounded-2xl border border-line bg-card" />
      </div>
    </div>
  );
}
