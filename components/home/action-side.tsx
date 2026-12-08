import { TasksCard } from "@/components/work/tasks-card";
import { ActionBoard } from "./action-board";
import { loadHome } from "./load-home";

// ---------- 1. Now card (today's tasks until Step D's time blocks) ----------
export async function NowSection() {
  const { userId, today, tasks, tasksError } = await loadHome();
  return <TasksCard now userId={userId} today={today} initial={tasks} loadError={tasksError} />;
}

// ---------- 3 + 4. Today's targets + Today's Moves ----------
export async function ActionSection() {
  const d = await loadHome();
  return (
    <ActionBoard
      userId={d.userId}
      today={d.today}
      targets={d.targets}
      logged={d.logged}
      extras={d.extras}
      moves={d.moves}
      templates={d.templates}
      loadError={d.leadsError}
    />
  );
}

export function ActionSkeleton() {
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-line bg-card p-5 md:p-6">
        <div className="h-5 w-32 rounded-full bg-line/80" />
        <div className="mt-5 grid grid-cols-3 gap-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex flex-col items-center gap-2">
              <div className="h-[84px] w-[84px] rounded-full border-[7px] border-line/70" />
              <div className="h-3 w-14 rounded-full bg-line/60" />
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
    </div>
  );
}
