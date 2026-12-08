"use client";

import { AnimatePresence } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useNow } from "@/components/schedule/use-now";
import { todayISO } from "@/lib/date";
import type { Lead } from "@/lib/leads";
import { meetingPhase, type Meeting } from "@/lib/meetings";
import { MeetingItem } from "./meeting-item";
import { useMeetings } from "./use-meetings";

type Props = { today: string; meetings: Meeting[]; leads: Lead[] };

// Command Center: today's meetings (countdown + Join) and any past ones still waiting for an outcome.
// Hidden when there's nothing to show.
export function MeetingsToday({ today, meetings: initial, leads: initialLeads }: Props) {
  const router = useRouter();
  const now = useNow(10_000);
  const { meetings, leadOf, outcome, stage, error } = useMeetings(initial, initialLeads);

  const isToday = (m: Meeting) => todayISO(new Date(m.starts_at)) === today;
  const list = meetings.filter((m) => isToday(m) || m.outcome === "scheduled");
  if (list.length === 0) return null;

  const next = now === null ? null : list.find((m) => m.outcome === "scheduled" && meetingPhase(m, now) !== "ended");
  const hot = next && now !== null && meetingPhase(next, now) !== "upcoming";

  return (
    <section
      className={`rounded-2xl border bg-card p-5 md:p-6 ${
        hot ? "border-accent/50 shadow-[0_0_40px_-20px_rgba(184,17,4,0.8)]" : "border-line"
      }`}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight text-ink">
          Meetings today{" "}
          <span className="text-sm font-normal tabular-nums text-muted">{list.filter(isToday).length}</span>
        </h2>
        <Link href="/meetings" className="text-xs font-medium text-muted transition-colors hover:text-ink">
          All meetings →
        </Link>
      </div>
      <div className="mt-4 space-y-2.5">
        <AnimatePresence initial={false}>
          {list.map((m) => (
            <MeetingItem
              key={m.id}
              meeting={m}
              lead={leadOf(m)}
              now={now}
              today={today}
              showDay={!isToday(m)}
              linkLead
              onOutcome={async (o) => {
                const ok = await outcome(m, o);
                if (ok) router.refresh(); // lead now in Today's Moves
                return ok;
              }}
              onStage={async (s) => {
                const ok = await stage(m, s);
                if (ok) router.refresh(); // pipeline + money waiting follow
                return ok;
              }}
              onRebook={() => router.push(`/meetings?rebook=${m.id}`)}
            />
          ))}
        </AnimatePresence>
      </div>
      {error && (
        <p role="alert" className="mt-3 rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-chiffon">
          {error}
        </p>
      )}
    </section>
  );
}
