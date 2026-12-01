import Link from "next/link";
import { daysBetween } from "@/lib/date";

export type FollowUp = {
  id: string;
  clinic_name: string;
  doctor_name: string | null;
  city: string | null;
  country: "IN" | "US";
  status: string;
  next_follow_up: string;
};

const STATUS_LABEL: Record<string, string> = { new: "New", talking: "Talking", demo: "Demo" };

// Leads due today or overdue. Tapping one opens it on the Leads page.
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
        {leads.length > 0 && (
          <span className="text-sm tabular-nums text-muted">{leads.length}</span>
        )}
      </div>

      {error ? (
        <p className="mt-4 text-sm text-accent-soft">Couldn&apos;t load follow-ups. Refresh to try again.</p>
      ) : leads.length === 0 ? (
        <p className="mt-4 text-sm text-muted">Nothing due. Nice and clear.</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {leads.map((lead) => {
            const overdue = daysBetween(lead.next_follow_up, today);
            return (
              <li key={lead.id}>
                <Link
                  href={`/leads?lead=${lead.id}`}
                  className="flex min-h-14 items-center gap-3 rounded-xl border border-line bg-base/40 px-4 py-2.5 transition-colors hover:bg-card-hover"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium text-ink">
                      {lead.clinic_name}
                    </span>
                    <span className="block truncate text-xs text-muted">
                      {[lead.doctor_name, lead.city, lead.country === "US" ? "US" : "India"]
                        .filter(Boolean)
                        .join(" · ")}
                      {STATUS_LABEL[lead.status] && ` · ${STATUS_LABEL[lead.status]}`}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium ${
                      overdue > 0 ? "bg-accent/15 text-accent-soft" : "bg-chiffon/10 text-chiffon"
                    }`}
                  >
                    {overdue > 0 ? `${overdue}d overdue` : "Today"}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
