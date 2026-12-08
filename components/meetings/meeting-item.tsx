"use client";

import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { useState } from "react";
import { STATUSES, countryInfo, statusLabel, type Lead, type LeadStatus } from "@/lib/leads";
import {
  AFTER_MEETING_STAGES,
  countdownLabel,
  durationLabel,
  meetingDayLabel,
  meetingPhase,
  meetingTimeLabel,
  needsOutcome,
  type Meeting,
  type MeetingOutcome,
} from "@/lib/meetings";

type Props = {
  meeting: Meeting;
  lead: Lead | null;
  now: number | null; // null on first paint
  today: string;
  showDay?: boolean; // "Tomorrow", "Thu, 10 Dec" before the time
  linkLead?: boolean; // tap the lead name → open it on /leads
  onOutcome: (outcome: Exclude<MeetingOutcome, "scheduled">) => Promise<boolean>;
  onStage: (status: LeadStatus) => Promise<boolean>;
  onEdit?: () => void;
  onRebook?: () => void;
};

const spring = { type: "spring", stiffness: 420, damping: 34 } as const;
const ORDER = STATUSES.map((s) => s.key) as LeadStatus[];

// Stages worth offering after a meeting: anything ahead of where the lead is now (+ Lost).
function nextStages(lead: Lead) {
  const at = ORDER.indexOf(lead.status);
  return AFTER_MEETING_STAGES.filter((s) => s !== lead.status && (s === "lost" || ORDER.indexOf(s) > at));
}

export function MeetingItem({ meeting, lead, now, today, showDay, linkLead, onOutcome, onStage, onEdit, onRebook }: Props) {
  const [busy, setBusy] = useState(false);
  const [askStage, setAskStage] = useState(false); // just marked Done → "Move lead to…"

  const phase = now === null ? "upcoming" : meetingPhase(meeting, now);
  const ask = now !== null && needsOutcome(meeting, now);
  const open = meeting.outcome === "scheduled";
  const hot = open && (phase === "soon" || phase === "live");
  const joinable = open && meeting.link && phase !== "ended";
  const stages = lead && askStage ? nextStages(lead) : [];

  async function outcome(o: Exclude<MeetingOutcome, "scheduled">) {
    if (busy) return;
    setBusy(true);
    const ok = await onOutcome(o);
    setBusy(false);
    if (ok && o === "done" && lead) setAskStage(true);
  }

  async function stage(s: LeadStatus) {
    if (busy) return;
    setBusy(true);
    const ok = await onStage(s);
    setBusy(false);
    if (ok) setAskStage(false);
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -16 }}
      className={`rounded-xl border p-3.5 transition-colors ${
        hot ? "border-accent/60 bg-accent/[0.06]" : ask ? "border-chiffon/30 bg-base/60" : "border-line bg-base/60"
      } ${!open && !askStage ? "opacity-70" : ""}`}
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            {onEdit ? (
              <button
                type="button"
                onClick={onEdit}
                className="min-w-0 truncate text-left text-[15px] font-semibold text-ink transition-colors hover:text-chiffon"
              >
                {meeting.title}
              </button>
            ) : (
              <p className="min-w-0 truncate text-[15px] font-semibold text-ink">{meeting.title}</p>
            )}
            {meeting.outcome === "done" && (
              <span className="shrink-0 rounded-full bg-chiffon/10 px-2 py-0.5 text-[11px] font-medium text-chiffon">Done</span>
            )}
            {meeting.outcome === "no_show" && (
              <span className="shrink-0 rounded-full bg-line px-2 py-0.5 text-[11px] font-medium text-muted">No-show</span>
            )}
          </div>

          {lead && (
            <p className="mt-0.5 truncate text-xs text-muted">
              {countryInfo(lead.country).flag}{" "}
              {linkLead ? (
                <Link href={`/leads?lead=${lead.id}`} className="text-ink/80 underline-offset-4 hover:text-chiffon hover:underline">
                  {lead.clinic_name}
                </Link>
              ) : (
                <span className="text-ink/80">{lead.clinic_name}</span>
              )}
              {lead.doctor_name && <> · {lead.doctor_name}</>}
              {" · "}
              {statusLabel(lead.status)}
            </p>
          )}

          <p className="mt-1.5 text-[13px] tabular-nums text-ink">
            {showDay && <span className="font-medium text-chiffon">{meetingDayLabel(meeting.starts_at, today)} · </span>}
            {meetingTimeLabel(meeting)}
          </p>
          <p className="mt-0.5 text-xs tabular-nums text-muted">
            {durationLabel(meeting.duration)}
            {open && now !== null && (
              <>
                {" · "}
                <span className={hot ? "font-semibold text-accent-soft" : ask ? "text-chiffon" : undefined}>
                  {countdownLabel(meeting, now)}
                </span>
              </>
            )}
          </p>
          {meeting.notes && <p className="mt-1.5 line-clamp-2 whitespace-pre-wrap text-xs text-muted">{meeting.notes}</p>}
        </div>

        {joinable && (
          <motion.a
            href={meeting.link!}
            target="_blank"
            rel="noopener noreferrer"
            whileTap={{ scale: 0.95 }}
            className={`grid h-10 shrink-0 place-items-center rounded-xl px-4 text-sm font-semibold transition-colors ${
              hot
                ? "bg-accent text-chiffon shadow-[0_8px_24px_-12px_rgba(184,17,4,0.9)] hover:bg-accent-soft"
                : "border border-line text-ink hover:border-accent/60 hover:text-chiffon"
            }`}
          >
            Join
          </motion.a>
        )}
      </div>

      <AnimatePresence initial={false}>
        {/* Ended → how did it go? */}
        {ask && !askStage && (
          <motion.div
            key="ask"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3">
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                disabled={busy}
                onClick={() => outcome("done")}
                className="flex h-11 items-center justify-center gap-2 rounded-xl bg-accent text-sm font-semibold text-chiffon transition-colors hover:bg-accent-soft disabled:opacity-60"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
                It happened
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                disabled={busy}
                onClick={() => outcome("no_show")}
                className="h-11 rounded-xl border border-line text-sm font-medium text-ink transition-colors hover:border-accent/50 disabled:opacity-60"
              >
                No-show
              </motion.button>
            </div>
          </motion.div>
        )}

        {/* Done → move the lead's stage in one tap */}
        {askStage && lead && (
          <motion.div
            key="stage"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-3 border-t border-line pt-3">
              <p className="text-xs text-muted">
                Move <span className="text-ink">{lead.clinic_name}</span> to:
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {stages.map((s) => (
                  <motion.button
                    key={s}
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    transition={spring}
                    disabled={busy}
                    onClick={() => stage(s)}
                    className={`h-9 rounded-full border px-3.5 text-xs font-semibold transition-colors disabled:opacity-60 ${
                      s === "lost"
                        ? "border-line text-muted hover:text-ink"
                        : "border-accent/60 bg-accent/10 text-chiffon hover:bg-accent/20"
                    }`}
                  >
                    {statusLabel(s)}
                  </motion.button>
                ))}
                <button
                  type="button"
                  onClick={() => setAskStage(false)}
                  className="h-9 rounded-full px-3 text-xs font-medium text-muted transition-colors hover:text-ink"
                >
                  Keep {statusLabel(lead.status)}
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {/* No-show → book again */}
        {meeting.outcome === "no_show" && onRebook && (
          <motion.div
            key="rebook"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <button
              type="button"
              onClick={onRebook}
              className="mt-3 flex h-10 w-full items-center justify-center rounded-xl border border-dashed border-line text-sm font-medium text-ink transition-colors hover:border-accent/50 hover:text-chiffon"
            >
              Book again
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
