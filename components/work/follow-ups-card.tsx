import Link from "next/link";
import { LeadBadgeChip } from "@/components/leads/lead-badge";
import { followUpCountLabel, lastContactLabel, leadBadge } from "@/lib/activity";
import { daysBetween } from "@/lib/date";
import type { Lead } from "@/lib/leads";

export type FollowUp = Pick<
  Lead,
  | "id"
  | "clinic_name"
  | "doctor_name"
  | "city"
  | "country"
  | "status"
  | "next_follow_up"
  | "waiting_on"
  | "last_contacted_at"
  | "last_contact_type"
  | "follow_up_count"
>;

const STATUS_LABEL: Record<string, string> = { new: "New", talking: "Talking", demo: "Demo sent", proposal: "Proposal sent" };

// They replied (your move) first, then the oldest overdue, then today's.
export function sortFollowUps(list: FollowUp[]) {
  return [...list].sort((a, b) => {
    const am = a.waiting_on === "me" ? 0 : 1;
    const bm = b.waiting_on === "me" ? 0 : 1;
    if (am !== bm) return am - bm;
    return (a.next_follow_up ?? "") < (b.next_follow_up ?? "") ? -1 : 1;
  });
}

// Leads that replied, are due today or overdue. Tapping one opens it on the Leads page.
export function FollowUpsCard({
  today,
  leads,
  error,
}: {
  today: string;
  leads: FollowUp[];
  error: boolean;
}) {
  return (
    <section className="rounded-2xl border border-line bg-card p-5 md:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight text-ink">Follow-ups today</h2>
        {leads.length > 0 && <span className="text-sm tabular-nums text-muted">{leads.length}</span>}
      </div>

      {error ? (
        <p className="mt-4 text-sm text-accent-soft">Couldn&apos;t load follow-ups. Refresh to try again.</p>
      ) : leads.length === 0 ? (
        <p className="mt-4 text-sm text-muted">Nothing due. Nice and clear.</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {leads.map((lead) => {
            const badge = leadBadge(lead, today);
            const overdue = lead.next_follow_up ? daysBetween(lead.next_follow_up, today) : 0;
            const contact = [lastContactLabel(lead), followUpCountLabel(lead)].filter(Boolean).join(" · ");
            return (
              <li key={lead.id}>
                <Link
                  href={`/leads?lead=${lead.id}`}
                  className="flex min-h-14 items-center gap-3 rounded-xl border border-line bg-base/40 px-4 py-2.5 transition-colors hover:bg-card-hover"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium text-ink">{lead.clinic_name}</span>
                    <span className="block truncate text-xs text-muted">
                      {[lead.doctor_name, lead.city, lead.country].filter(Boolean).join(" · ")}
                      {STATUS_LABEL[lead.status] && ` · ${STATUS_LABEL[lead.status]}`}
                    </span>
                    {contact && <span className="block truncate text-[11px] text-muted/70">Last: {contact}</span>}
                  </span>
                  {badge && badge !== "waiting" ? (
                    <LeadBadgeChip badge={badge} detail={badge === "overdue" ? `${overdue}d` : undefined} />
                  ) : (
                    <span className="shrink-0 rounded-full bg-chiffon/10 px-2.5 py-1 text-[11px] font-medium text-chiffon">
                      Today
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
