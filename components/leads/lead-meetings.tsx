"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { MeetingEditor } from "@/components/meetings/meeting-editor";
import { MeetingItem } from "@/components/meetings/meeting-item";
import { useNow } from "@/components/schedule/use-now";
import type { Lead, LeadStatus } from "@/lib/leads";
import { MEETING_COLUMNS, meetingEnd, sortMeetings, type Meeting, type MeetingInput } from "@/lib/meetings";
import { createClient } from "@/lib/supabase/client";
import type { LogFn } from "./lead-timeline";

type EditorState = { meeting: Meeting | null; defaults?: Partial<MeetingInput> } | null;

// Lead panel → Meetings: this lead's meetings, Book (inline), outcome + stage after it ends.
export function LeadMeetings({
  lead,
  today,
  onLog,
  onMove,
}: {
  lead: Lead;
  today: string;
  onLog: LogFn; // logs on the timeline + updates the lead
  onMove: (status: LeadStatus) => void;
}) {
  const supabase = useMemo(() => createClient(), []);
  const now = useNow(15_000);
  const [items, setItems] = useState<Meeting[] | null>(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editor, setEditor] = useState<EditorState>(null);
  const [showOld, setShowOld] = useState(false);

  useEffect(() => {
    let alive = true;
    supabase
      .from("meetings")
      .select(MEETING_COLUMNS)
      .eq("lead_id", lead.id)
      .order("starts_at", { ascending: true })
      .limit(100)
      .then(({ data, error: err }) => {
        if (!alive) return;
        if (err) {
          setMissing(err.code === "42P01" || err.code === "PGRST205");
          setItems([]);
          return;
        }
        setItems(((data ?? []) as Meeting[]).map((m) => ({ ...m, duration: Number(m.duration) })));
      });
    return () => {
      alive = false;
    };
  }, [supabase, lead.id]);

  async function outcome(m: Meeting, o: "done" | "no_show") {
    setError(null);
    const { error: err } = await supabase.from("meetings").update({ outcome: o }).eq("id", m.id);
    if (err) {
      setError("Couldn't save the outcome — check your connection.");
      return false;
    }
    setItems((list) => (list ?? []).map((x) => (x.id === m.id ? { ...x, outcome: o } : x)));
    await onLog(o === "done" ? "meeting" : "note", o === "done" ? `Meeting done: ${m.title}` : `No-show: ${m.title}`);
    return true;
  }

  const list = items ?? [];
  // Still to come or waiting for an outcome → always shown. Finished ones → last 2 (tap for more).
  const active = list.filter((m) => m.outcome === "scheduled");
  const finished = list.filter((m) => m.outcome !== "scheduled").reverse();
  const shownFinished = showOld ? finished : finished.slice(0, 2);
  const lastZone = list.at(-1)?.client_timezone; // reuse their timezone next time

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Meetings</h3>
        {!editor && !missing && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={() => setEditor({ meeting: null, defaults: lastZone ? { client_timezone: lastZone } : undefined })}
            className="h-8 rounded-full border border-accent/60 bg-accent/10 px-3.5 text-xs font-semibold text-chiffon transition-colors hover:bg-accent/20"
          >
            + Book meeting
          </motion.button>
        )}
      </div>

      {missing && (
        <p className="text-xs text-muted">
          Run <span className="font-mono">supabase/migrations/006_meetings.sql</span> in Supabase to book meetings.
        </p>
      )}

      <AnimatePresence initial={false}>
        {editor && (
          <motion.div
            key="editor"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="rounded-xl border border-accent/40 bg-base/60 p-3.5">
              <MeetingEditor
                embedded
                meeting={editor.meeting}
                lead={lead}
                defaults={editor.defaults}
                onSaved={(m) => {
                  setItems((l) => sortMeetings([...(l ?? []).filter((x) => x.id !== m.id), m]));
                  setEditor(null);
                }}
                onDeleted={(id) => {
                  setItems((l) => (l ?? []).filter((x) => x.id !== id));
                  setEditor(null);
                }}
                onCancel={() => setEditor(null)}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {items === null ? (
        <div className="h-[92px] rounded-xl bg-line/40" />
      ) : (
        <div className="space-y-2.5">
          <AnimatePresence initial={false}>
            {[...active, ...shownFinished].map((m) => (
              <MeetingItem
                key={m.id}
                meeting={m}
                lead={lead}
                now={now}
                today={today}
                showDay
                onOutcome={(o) => outcome(m, o)}
                onStage={async (s) => {
                  onMove(s);
                  return true;
                }}
                onEdit={() => setEditor({ meeting: m })}
                onRebook={() =>
                  setEditor({
                    meeting: null,
                    defaults: { title: m.title, duration: m.duration, link: m.link, client_timezone: m.client_timezone },
                  })
                }
              />
            ))}
          </AnimatePresence>
          {list.length === 0 && !editor && !missing && (
            <p className="text-sm text-muted">No meetings yet.</p>
          )}
          {finished.length > 2 && !showOld && (
            <button
              type="button"
              onClick={() => setShowOld(true)}
              className="h-9 w-full rounded-xl text-xs font-medium text-muted transition-colors hover:text-ink"
            >
              Show {finished.length - 2} older
            </button>
          )}
          {now !== null && active.some((m) => meetingEnd(m) > now) && (
            <p className="text-[11px] text-muted/70">Shows on Home on the day, with a Join button.</p>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-chiffon">
          {error}
        </p>
      )}
    </section>
  );
}
