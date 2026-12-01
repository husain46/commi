import { connection } from "next/server";
import { todayISO } from "@/lib/date";
import { LEAD_COLUMNS, type Lead } from "@/lib/leads";
import { createClient } from "@/lib/supabase/server";
import { LeadsBoard } from "./leads-board";

// Server part: loads every lead, then hands them to the interactive board.
// (The board reads ?lead=<id> from the URL itself.)
export async function LeadsSection() {
  await connection();
  const today = todayISO();
  const supabase = await createClient();

  const [claims, leads] = await Promise.all([
    supabase.auth.getClaims(),
    supabase.from("leads").select(LEAD_COLUMNS).order("created_at", { ascending: false }),
  ]);

  return (
    <LeadsBoard
      userId={claims.data?.claims.sub ?? ""}
      today={today}
      initial={(leads.data ?? []) as Lead[]}
      loadError={Boolean(leads.error)}
    />
  );
}

export function LeadsSkeleton() {
  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="h-11 flex-1 rounded-xl bg-line/50" />
        <div className="h-11 w-full rounded-xl bg-line/40 sm:w-56" />
        <div className="h-11 w-full rounded-xl bg-line/60 sm:w-28" />
      </div>
      <div className="mt-5 h-11 rounded-xl bg-line/40 lg:hidden" />
      <div className="mt-5 grid grid-cols-1 gap-3 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className={`rounded-2xl border border-line bg-card p-3 ${i > 0 ? "hidden lg:block" : ""}`}>
            <div className="h-4 w-16 rounded-full bg-line/80" />
            <div className="mt-4 space-y-2.5">
              {Array.from({ length: 3 - (i % 2) }).map((_, j) => (
                <div key={j} className="h-24 rounded-xl bg-line/40" />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
