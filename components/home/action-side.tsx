import { DayScoreCard } from "@/components/schedule/day-score-card";
import { MeetingsToday } from "@/components/meetings/meetings-today";
import { NowCard } from "@/components/schedule/now-card";
import { ActionBoard } from "./action-board";
import { loadHome } from "./load-home";

// ---------- 1. Now card: current time block, what's next, today's tasks + carry over ----------
export async function NowSection() {
  const { userId, today, day } = await loadHome();
  return (
    <NowCard
      userId={userId}
      today={today}
      times={day.times}
      blocks={day.blocks}
      tasks={day.tasks}
      carry={day.carry}
      tasksError={day.tasksError}
      tasksUpgraded={day.tasksUpgraded}
    />
  );
}

// ---------- Meetings today (countdown, Join, outcome) — renders nothing when there are none ----------
export async function MeetingsSection() {
  const { today, meetings, leads } = await loadHome();
  if (meetings.length === 0) return null;
  const ids = new Set(meetings.map((m) => m.lead_id));
  return <MeetingsToday today={today} meetings={meetings} leads={leads.filter((l) => ids.has(l.id))} />;
}

// ---------- Day Score (yesterday + last 7 days) ----------
export async function DayScoreSection() {
  const { day } = await loadHome();
  return <DayScoreCard scores={day.scores} streak={day.streak} />;
}

// ---------- 3 + 4. Today's targets + Today's Moves ----------
export async function ActionSection() {
  const d = await loadHome();
  return (
    <ActionBoard
      userId={d.userId}
      today={d.today}
      targets={d.targets}
      streaks={d.streaks}
      targetsUpgraded={d.targetsUpgraded}
      feed={d.feed}
      prior={d.prior}
      newLeadIds={d.newLeadIds}
      extras={d.extras}
      moves={d.moves}
      templates={d.templates}
      loadError={d.leadsError}
    />
  );
}

export function ActionSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="skeleton space-y-5">
      <div className="rounded-2xl border border-line bg-card p-5 md:p-6">
        <div className="h-5 w-32 rounded-full bg-line/80" />
        <div className="mt-5 grid grid-cols-2 gap-x-2 gap-y-5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex flex-col items-center gap-2">
              <div className="h-[84px] w-[84px] rounded-full border-[7px] border-line/70" />
              <div className="h-3 w-14 rounded-full bg-line/60" />
              <div className="h-[44px] w-28 rounded-lg bg-line/30" />
            </div>
          ))}
        </div>
      </div>
      <div className="rounded-2xl border border-line bg-card p-5 md:p-6">
        <div className="h-5 w-32 rounded-full bg-line/80" />
        <div className="mt-5 space-y-2.5">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-28 rounded-xl bg-line/40" />
          ))}
        </div>
      </div>
      <div className="h-48 rounded-2xl border border-line bg-card" />
    </div>
  );
}
