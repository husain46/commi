"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Stagger, StaggerItem } from "@/components/motion";
import { useNow } from "@/components/schedule/use-now";
import { PanelHeader, SlideOver } from "@/components/ui/slide-over";
import { todayISO } from "@/lib/date";
import type { Lead } from "@/lib/leads";
import { meetingDayLabel, meetingEnd, needsOutcome, type Meeting, type MeetingInput } from "@/lib/meetings";
import { MeetingEditor } from "./meeting-editor";
import { MeetingItem } from "./meeting-item";
import { useMeetings } from "./use-meetings";

type Props = {
  today: string;
  serverNow: number; // so the first paint matches the server
  meetings: Meeting[];
  leads: Lead[];
  missing: boolean; // migration 006 not run yet
  loadError: boolean;
};

type EditorState = { meeting: Meeting | null; defaults?: Partial<MeetingInput> } | null;

const card = "rounded-2xl border border-line bg-card p-5 md:p-6";
const PAST_SHOWN = 10;

export function MeetingsBoard({ today, serverNow, meetings: initial, leads: initialLeads, missing, loadError }: Props) {
  const router = useRouter();
  const tick = useNow(10_000);
  const now = tick ?? serverNow;
  const { meetings, leads, leadOf, outcome, stage, upsert, remove, error } = useMeetings(initial, initialLeads);
  const [editor, setEditor] = useState<EditorState>(null);
  const [allPast, setAllPast] = useState(false);

  // /meetings?rebook=<meeting id> (No-show on Home) · /meetings?book=<lead id>
  const params = useSearchParams();
  const urlKey = params.toString();
  const [prevUrlKey, setPrevUrlKey] = useState<string | null>(null);
  if (urlKey !== prevUrlKey) {
    setPrevUrlKey(urlKey);
    const rebook = initial.find((m) => m.id === params.get("rebook"));
    const book = params.get("book");
    if (rebook) {
      setEditor({
        meeting: null,
        defaults: {
          lead_id: rebook.lead_id,
          title: rebook.title,
          duration: rebook.duration,
          link: rebook.link,
          client_timezone: rebook.client_timezone,
        },
      });
    } else if (book && initialLeads.some((l) => l.id === book)) {
      setEditor({ meeting: null, defaults: { lead_id: book } });
    }
  }

  function closeEditor() {
    setEditor(null);
    if (params.get("rebook") || params.get("book")) router.replace("/meetings", { scroll: false });
  }

  const day = todayISO(new Date(now));
  const waiting = meetings.filter((m) => needsOutcome(m, now));
  const todays = meetings.filter((m) => todayISO(new Date(m.starts_at)) === day && !needsOutcome(m, now));
  const upcoming = meetings.filter((m) => todayISO(new Date(m.starts_at)) > day);
  const past = meetings
    .filter((m) => todayISO(new Date(m.starts_at)) < day && m.outcome !== "scheduled")
    .sort((a, b) => (a.starts_at < b.starts_at ? 1 : -1));

  // Upcoming grouped by day: "Tomorrow", "Thu, 10 Dec"…
  const groups: { label: string; items: Meeting[] }[] = [];
  for (const m of upcoming) {
    const label = meetingDayLabel(m.starts_at, today);
    const g = groups.at(-1);
    if (g && g.label === label) g.items.push(m);
    else groups.push({ label, items: [m] });
  }

  const item = (m: Meeting, showDay = false) => (
    <MeetingItem
      key={m.id}
      meeting={m}
      lead={leadOf(m)}
      now={tick}
      today={today}
      showDay={showDay}
      linkLead
      onOutcome={(o) => outcome(m, o)}
      onStage={(s) => stage(m, s)}
      onEdit={() => setEditor({ meeting: m })}
      onRebook={() =>
        setEditor({
          meeting: null,
          defaults: {
            lead_id: m.lead_id,
            title: m.title,
            duration: m.duration,
            link: m.link,
            client_timezone: m.client_timezone,
          },
        })
      }
    />
  );

  const nothing = waiting.length + todays.length + upcoming.length === 0;

  return (
    <>
      <div className="mb-5 flex items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {upcoming.length + todays.filter((m) => m.outcome === "scheduled" && meetingEnd(m) > now).length} coming up
        </p>
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={() => setEditor({ meeting: null })}
          disabled={missing}
          className="flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-chiffon shadow-[0_8px_24px_-12px_rgba(184,17,4,0.8)] transition-colors hover:bg-accent-soft disabled:opacity-40"
        >
          <span className="text-lg leading-none">+</span> Book meeting
        </motion.button>
      </div>

      {missing && (
        <p className="mb-5 rounded-2xl border border-chiffon/30 bg-chiffon/5 px-5 py-4 text-sm text-chiffon">
          One-time setup: paste <span className="font-mono text-xs">supabase/migrations/006_meetings.sql</span> into the
          Supabase SQL editor and Run. Then refresh.
        </p>
      )}
      {(loadError || error) && (
        <p role="alert" className="mb-5 rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-chiffon">
          {error ?? "Couldn't load your meetings. Refresh to try again."}
        </p>
      )}

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        <Stagger className="space-y-5">
          {waiting.length > 0 && (
            <StaggerItem>
              <section className={`${card} border-chiffon/25`}>
                <h2 className="text-lg font-semibold tracking-tight text-ink">How did it go?</h2>
                <p className="mt-1 text-sm text-muted">Log the outcome and move the lead in one tap.</p>
                <div className="mt-4 space-y-2.5">
                  <AnimatePresence initial={false}>{waiting.map((m) => item(m, true))}</AnimatePresence>
                </div>
              </section>
            </StaggerItem>
          )}

          <StaggerItem>
            <section className={card}>
              <h2 className="text-lg font-semibold tracking-tight text-ink">Today</h2>
              <div className="mt-4 space-y-2.5">
                <AnimatePresence initial={false}>{todays.map((m) => item(m))}</AnimatePresence>
                {todays.length === 0 && (
                  <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
                    No meetings today.
                  </p>
                )}
              </div>
            </section>
          </StaggerItem>

          <StaggerItem>
            <section className={card}>
              <h2 className="text-lg font-semibold tracking-tight text-ink">Coming up</h2>
              {groups.length === 0 ? (
                <p className="mt-4 rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
                  {nothing ? "Nothing booked. Open a lead → Meetings → Book, or tap + Book meeting." : "Nothing after today yet."}
                </p>
              ) : (
                <div className="mt-4 space-y-5">
                  {groups.map((g) => (
                    <div key={g.label}>
                      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">{g.label}</h3>
                      <div className="space-y-2.5">
                        <AnimatePresence initial={false}>{g.items.map((m) => item(m))}</AnimatePresence>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </StaggerItem>
        </Stagger>

        <Stagger className="space-y-5">
          <StaggerItem>
            <section className={card}>
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="text-lg font-semibold tracking-tight text-ink">Past 30 days</h2>
                {past.length > 0 && (
                  <span className="text-xs tabular-nums text-muted">
                    {past.filter((m) => m.outcome === "done").length} done ·{" "}
                    {past.filter((m) => m.outcome === "no_show").length} no-show
                  </span>
                )}
              </div>
              <div className="mt-4 space-y-2.5">
                {(allPast ? past : past.slice(0, PAST_SHOWN)).map((m) => item(m, true))}
                {past.length === 0 && (
                  <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
                    Finished meetings show up here.
                  </p>
                )}
                {past.length > PAST_SHOWN && !allPast && (
                  <button
                    type="button"
                    onClick={() => setAllPast(true)}
                    className="h-10 w-full rounded-xl text-sm font-medium text-muted transition-colors hover:text-ink"
                  >
                    Show all {past.length}
                  </button>
                )}
              </div>
            </section>
          </StaggerItem>
        </Stagger>
      </div>

      <AnimatePresence>
        {editor && (
          <SlideOver key="meeting" label={editor.meeting ? "Edit meeting" : "Book meeting"} onClose={closeEditor}>
            <PanelHeader title={editor.meeting ? "Edit meeting" : "Book meeting"} onClose={closeEditor} />
            <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5">
              <MeetingEditor
                meeting={editor.meeting}
                leads={leads}
                defaults={editor.defaults}
                onSaved={(m) => {
                  upsert(m);
                  closeEditor();
                }}
                onDeleted={(id) => {
                  remove(id);
                  closeEditor();
                }}
                onCancel={closeEditor}
              />
            </div>
          </SlideOver>
        )}
      </AnimatePresence>
    </>
  );
}
