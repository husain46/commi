import { connection } from "next/server";
import { addDays, todayISO } from "@/lib/date";
import { startOfDayISO } from "@/lib/home";
import { LEAD_COLUMNS, type Lead } from "@/lib/leads";
import { fetchMeetings } from "@/lib/meetings";
import { createClient } from "@/lib/supabase/server";
import { MeetingsBoard } from "./meetings-board";

// Server part of /meetings: the last 30 days + everything coming up, and the leads (for the picker).
export async function MeetingsSection() {
  await connection();
  const now = new Date(); // request time (after connection()) → first paint matches the server
  const today = todayISO(now);
  const supabase = await createClient();
  const [meetings, leads] = await Promise.all([
    fetchMeetings(supabase, startOfDayISO(addDays(today, -30))),
    supabase.from("leads").select(LEAD_COLUMNS).order("created_at", { ascending: false }),
  ]);

  return (
    <MeetingsBoard
      today={today}
      serverNow={now.getTime()}
      meetings={meetings.meetings}
      leads={((leads.data ?? []) as Lead[]).map((l) => ({ ...l, follow_up_count: Number(l.follow_up_count ?? 0) }))}
      missing={meetings.missing}
      loadError={meetings.error || Boolean(leads.error)}
    />
  );
}

export function MeetingsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="skeleton">
      <div className="mb-5 flex items-center justify-between">
        <div className="h-4 w-24 rounded-full bg-line/60" />
        <div className="h-11 w-40 rounded-xl bg-line/60" />
      </div>
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        <div className="space-y-5">
          {[2, 3].map((n, i) => (
            <div key={i} className="rounded-2xl border border-line bg-card p-5 md:p-6">
              <div className="h-5 w-28 rounded-full bg-line/80" />
              <div className="mt-4 space-y-2.5">
                {Array.from({ length: n }).map((_, j) => (
                  <div key={j} className="h-[92px] rounded-xl bg-line/40" />
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="h-72 rounded-2xl border border-line bg-card" />
      </div>
    </div>
  );
}
