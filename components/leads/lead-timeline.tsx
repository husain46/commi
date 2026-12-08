"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { areaClass } from "@/components/ui/form";
import {
  ACTIVITY_TYPES,
  MAX_FOLLOW_UPS,
  activityLabel,
  dateTimeLabel,
  followUpCountLabel,
  lastContactLabel,
  leadBadge,
  loadActivities,
  suggestLost,
  timeAgo,
  type Activity,
  type ActivityType,
} from "@/lib/activity";
import { daysBetween } from "@/lib/date";
import { NO_REPLY_REASON, type Lead, type LeadStatus } from "@/lib/leads";
import { createClient } from "@/lib/supabase/client";
import { LeadBadgeChip } from "./lead-badge";
import { ReplyIcon } from "./lead-icons";

export type LogFn = (type: ActivityType, note: string | null) => Promise<{ activity: Activity | null; error: string | null }>;

// Types that can be logged by hand ("They replied" has its own big button).
const LOG_TYPES = ACTIVITY_TYPES.filter((t) => t.key !== "they_replied");

const DOT: Record<ActivityType, string> = {
  whatsapp: "bg-[#25D366]",
  call: "bg-chiffon",
  email: "bg-muted",
  demo_sent: "bg-accent-soft",
  proposal_sent: "bg-chiffon",
  they_replied: "bg-accent",
  meeting: "bg-chiffon/70",
  note: "bg-line",
};

// Follow-up status, "They replied", the log box and the timeline for one lead.
export function LeadFollowUp({
  lead,
  today,
  logOpen,
  onLog,
  onMove,
  newActivity,
}: {
  lead: Lead;
  today: string;
  logOpen: boolean;
  onLog: LogFn;
  onMove: (status: LeadStatus, extra?: Partial<Lead>) => void;
  newActivity: Activity | null; // logged from the panel's WhatsApp/Call/Email buttons
}) {
  const supabase = useMemo(() => createClient(), []);
  const [items, setItems] = useState<Activity[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [showLog, setShowLog] = useState(logOpen);
  const [logType, setLogType] = useState<ActivityType>("note");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    loadActivities(supabase, lead.id).then((list) => {
      if (!alive) return;
      if (list) setItems(list);
      else setLoadFailed(true);
    });
    return () => {
      alive = false;
    };
  }, [supabase, lead.id]);

  // Add activities logged elsewhere in the panel to the top of the timeline.
  const [prevNew, setPrevNew] = useState<Activity | null>(null);
  if (newActivity && newActivity !== prevNew) {
    setPrevNew(newActivity);
    setItems((list) => (list && !list.some((a) => a.id === newActivity.id) ? [newActivity, ...list] : list));
  }

  useEffect(() => {
    if (logOpen) logRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [logOpen]);

  async function submit(type: ActivityType, text: string | null) {
    if (busy) return;
    setBusy(true);
    setError(null);
    const res = await onLog(type, text);
    setBusy(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    if (res.activity) setItems((list) => [res.activity!, ...(list ?? [])]);
    if (type !== "they_replied") {
      setNote("");
      setShowLog(false);
    }
  }

  const closed = lead.status === "won" || lead.status === "lost";
  const badge = leadBadge(lead, today);
  const overdueDays = lead.next_follow_up ? daysBetween(lead.next_follow_up, today) : 0;
  const last = lastContactLabel(lead);
  const count = followUpCountLabel(lead);

  return (
    <section className="space-y-3">
      {/* Where things stand */}
      {!closed && (
        <div className="rounded-xl border border-line bg-base/60 p-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {badge ? (
              <LeadBadgeChip badge={badge} detail={badge === "overdue" ? `${overdueDays}d` : undefined} />
            ) : (
              <span className="text-xs text-muted">Not contacted yet</span>
            )}
            {lead.temperature === "hot" && (
              <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-medium text-accent-soft">Hot</span>
            )}
            {lead.temperature === "cold" && (
              <span className="rounded-full bg-line/80 px-2 py-0.5 text-[11px] font-medium text-muted">Cold</span>
            )}
          </div>
          {(last || count) && (
            <p className="mt-2 text-xs text-muted">
              {last && <>Last: {last}</>}
              {last && count && " · "}
              {count}
            </p>
          )}

          <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              disabled={busy}
              onClick={() => submit("they_replied", null)}
              className="flex h-12 items-center justify-center gap-2 rounded-xl bg-accent text-[15px] font-semibold text-chiffon shadow-[0_8px_24px_-12px_rgba(184,17,4,0.8)] transition-colors hover:bg-accent-soft disabled:opacity-60"
            >
              <ReplyIcon className="h-5 w-5" />
              They replied
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={() => setShowLog((v) => !v)}
              aria-expanded={showLog}
              className={`h-12 rounded-xl border px-4 text-sm font-medium transition-colors ${
                showLog ? "border-accent/60 text-chiffon" : "border-line text-ink hover:border-accent/50"
              }`}
            >
              Log
            </motion.button>
          </div>

          {suggestLost(lead) && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => onMove("lost", { lost_reason: NO_REPLY_REASON })}
              className="mt-2 flex h-11 w-full items-center justify-between gap-2 rounded-xl border border-dashed border-line px-3.5 text-left text-xs text-muted transition-colors hover:border-accent/50 hover:text-ink"
            >
              <span>Cold · no reply after {MAX_FOLLOW_UPS} follow-ups</span>
              <span className="font-semibold text-accent-soft">Move to Lost</span>
            </motion.button>
          )}
        </div>
      )}

      {/* Log something done outside the app */}
      <AnimatePresence initial={false}>
        {(showLog || closed) && (
          <motion.div
            ref={logRef}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="space-y-2.5 rounded-xl border border-line bg-base/60 p-3.5">
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="What happened">
                {LOG_TYPES.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setLogType(t.key)}
                    aria-pressed={logType === t.key}
                    className={`h-8 rounded-full border px-3 text-xs font-medium transition-colors ${
                      logType === t.key
                        ? "border-accent bg-accent/15 text-chiffon"
                        : "border-line text-muted hover:text-ink"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <textarea
                aria-label="Note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                maxLength={1000}
                placeholder={logType === "note" ? "What happened?" : "Optional note, e.g. called from personal phone"}
                className={areaClass}
              />
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                disabled={busy || (logType === "note" && !note.trim())}
                onClick={() => submit(logType, note.trim() || null)}
                className="h-10 w-full rounded-xl bg-card text-sm font-semibold text-ink ring-1 ring-line transition-colors hover:text-chiffon hover:ring-accent/60 disabled:opacity-50"
              >
                {busy ? "Saving…" : `Log ${activityLabel(logType)}`}
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {error && (
        <p role="alert" className="rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-chiffon">
          {error}
        </p>
      )}

      {/* Timeline */}
      <div>
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Timeline</h3>
        {loadFailed ? (
          <p className="text-sm text-accent-soft">Couldn&apos;t load the timeline. Refresh to try again.</p>
        ) : items === null ? (
          <div className="space-y-2">
            {[0, 1].map((i) => (
              <div key={i} className="h-10 rounded-lg bg-line/40" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <p className="text-sm text-muted">Nothing yet. Tap WhatsApp, Call or Email and it shows up here.</p>
        ) : (
          <ol className="relative space-y-3 border-l border-line pl-4">
            <AnimatePresence initial={false}>
              {items.map((a) => (
                <motion.li
                  key={a.id}
                  layout
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="relative"
                >
                  <span className={`absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-card ${DOT[a.type]}`} />
                  <p className="text-sm text-ink">
                    <span className="font-medium">{activityLabel(a.type)}</span>
                    <span className="text-muted"> · {timeAgo(a.created_at)}</span>
                  </p>
                  <p className="text-[11px] tabular-nums text-muted/70">{dateTimeLabel(a.created_at)}</p>
                  {a.note && <p className="mt-1 whitespace-pre-wrap text-sm text-muted">{a.note}</p>}
                </motion.li>
              ))}
            </AnimatePresence>
          </ol>
        )}
      </div>
    </section>
  );
}
