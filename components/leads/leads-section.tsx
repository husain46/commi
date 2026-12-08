import { connection } from "next/server";
import { todayISO } from "@/lib/date";
import { LEAD_COLUMNS, type Lead } from "@/lib/leads";
import { DEFAULT_SETTINGS } from "@/lib/money";
import { TEMPLATE_COLUMNS, type Template } from "@/lib/templates";
import { createClient } from "@/lib/supabase/server";
import { LeadsBoard } from "./leads-board";

// Server part: loads every lead, your message templates and the currency rates,
// then hands them to the interactive board. (The board reads ?lead= / ?stage= from the URL itself.)
export async function LeadsSection() {
  await connection();
  const today = todayISO();
  const supabase = await createClient();

  const [claims, leads, templates, settings] = await Promise.all([
    supabase.auth.getClaims(),
    supabase.from("leads").select(LEAD_COLUMNS).order("created_at", { ascending: false }),
    supabase.from("message_templates").select(TEMPLATE_COLUMNS).order("created_at", { ascending: true }),
    supabase.from("settings").select("usd_to_inr, cad_to_inr").maybeSingle(),
  ]);
  const rates = {
    usd_to_inr: Number(settings.data?.usd_to_inr ?? DEFAULT_SETTINGS.usd_to_inr),
    cad_to_inr: Number(settings.data?.cad_to_inr ?? DEFAULT_SETTINGS.cad_to_inr),
  };

  return (
    <LeadsBoard
      userId={claims.data?.claims.sub ?? ""}
      today={today}
      initial={(leads.data ?? []) as Lead[]}
      templates={(templates.data ?? []) as Template[]}
      rates={rates}
      loadError={Boolean(leads.error || templates.error)}
    />
  );
}

export function LeadsSkeleton() {
  return (
    <div>
      <div className="flex gap-3">
        <div className="h-11 flex-1 rounded-xl bg-line/50" />
        <div className="h-11 w-11 rounded-xl bg-line/40 sm:w-32" />
        <div className="h-11 w-28 rounded-xl bg-line/60" />
      </div>
      <div className="mt-3 h-10 w-full rounded-xl bg-line/30 sm:w-2/3" />
      <div className="mt-5 h-11 rounded-xl bg-line/40 lg:hidden" />
      <div className="mt-5 grid grid-cols-1 gap-3 lg:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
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
