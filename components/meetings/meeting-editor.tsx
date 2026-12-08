"use client";

import { motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { Field, Segmented, areaClass, inputClass } from "@/components/ui/form";
import { SearchSelect } from "@/components/ui/search-select";
import { TIMEZONE } from "@/lib/config";
import { countryInfo, isOpen, normalizeUrl, type Lead } from "@/lib/leads";
import {
  DURATIONS,
  MEETING_COLUMNS,
  countryZone,
  dateParts,
  durationLabel,
  isValidZone,
  meetingTimeLabel,
  zoneAbbr,
  zoneOptions,
  zonedToDate,
  type Meeting,
  type MeetingInput,
} from "@/lib/meetings";
import { createClient } from "@/lib/supabase/client";

type Mode = "ist" | "theirs";

type Props = {
  meeting: Meeting | null; // null → booking a new one
  lead?: Lead | null; // fixed lead (booked from the lead panel)
  leads?: Lead[]; // lead picker (Meetings page)
  defaults?: Partial<MeetingInput>; // e.g. rebook after a no-show
  onSaved: (m: Meeting, isNew: boolean) => void;
  onDeleted?: (id: string) => void;
  onCancel: () => void;
  // Inside another <form> (lead panel) → never submit that one.
  embedded?: boolean;
};

// Next full hour in IST (default time for a new meeting).
function nextHour() {
  const at = new Date(Math.ceil((Date.now() + 5 * 60_000) / 3_600_000) * 3_600_000);
  return dateParts(at, TIMEZONE);
}

const callTitle = (l: Lead | null | undefined) => (l ? `Call with ${l.clinic_name}` : "");

// Book or edit a meeting: lead, title, date + time (in IST or their time), length, their timezone, link, notes.
export function MeetingEditor({ meeting, lead, leads, defaults, onSaved, onDeleted, onCancel, embedded }: Props) {
  const supabase = useMemo(() => createClient(), []);
  const fixedLead = lead ?? null;

  const [leadId, setLeadId] = useState<string>(meeting?.lead_id ?? fixedLead?.id ?? defaults?.lead_id ?? "");
  const pickedLead = fixedLead ?? leads?.find((l) => l.id === leadId) ?? null;

  const startZone = meeting?.client_timezone ?? defaults?.client_timezone ?? countryZone(pickedLead?.country);
  const [zone, setZone] = useState(isValidZone(startZone) ? startZone : TIMEZONE);
  const [mode, setMode] = useState<Mode>("ist");
  const [when, setWhen] = useState(() => (meeting ? dateParts(meeting.starts_at, TIMEZONE) : nextHour()));
  const [title, setTitle] = useState(meeting?.title ?? defaults?.title ?? callTitle(pickedLead));
  const [titleTouched, setTitleTouched] = useState(Boolean(meeting || defaults?.title));
  const [duration, setDuration] = useState(meeting?.duration ?? defaults?.duration ?? 30);
  const [link, setLink] = useState(meeting?.link ?? defaults?.link ?? "");
  const [notes, setNotes] = useState(meeting?.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const confirmTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (confirmTimer.current) clearTimeout(confirmTimer.current);
  }, []);

  const zones = useMemo(() => zoneOptions(), []);
  const leadOptions = useMemo(
    () =>
      (leads ?? [])
        .slice()
        .sort((a, b) => Number(isOpen(b.status)) - Number(isOpen(a.status)) || a.clinic_name.localeCompare(b.clinic_name))
        .map((l) => ({
          value: l.id,
          label: l.clinic_name,
          icon: countryInfo(l.country).flag,
          hint: l.doctor_name ?? undefined,
          search: [l.niche, l.city].filter(Boolean).join(" "),
        })),
    [leads],
  );

  const inputZone = mode === "ist" ? TIMEZONE : zone;
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(when.date) && /^\d{2}:\d{2}$/.test(when.time);
  const startsAt = valid ? zonedToDate(when.date, when.time, inputZone) : null;
  const preview = startsAt ? meetingTimeLabel({ starts_at: startsAt.toISOString(), client_timezone: zone }) : null;
  const same = zone === TIMEZONE;

  function pickLead(id: string) {
    setLeadId(id);
    const l = leads?.find((x) => x.id === id);
    if (!l) return;
    setZone(countryZone(l.country));
    if (!titleTouched) setTitle(callTitle(l));
  }

  // Switching IST ↔ their time keeps the same moment (the boxes change to match).
  function switchMode(next: Mode) {
    if (next === mode) return;
    if (startsAt) setWhen(dateParts(startsAt, next === "ist" ? TIMEZONE : zone));
    setMode(next);
  }

  async function save() {
    if (saving) return;
    if (!title.trim()) return setError("Give the meeting a title.");
    if (!startsAt) return setError("Pick a date and time.");
    setSaving(true);
    setError(null);
    const input: MeetingInput = {
      lead_id: pickedLead?.id ?? null,
      title: title.trim(),
      starts_at: startsAt.toISOString(),
      duration,
      link: normalizeUrl(link) || null,
      client_timezone: zone,
      notes: notes.trim() || null,
    };
    const query = meeting
      ? supabase.from("meetings").update(input).eq("id", meeting.id)
      : supabase.from("meetings").insert(input);
    const { data, error: err } = await query.select(MEETING_COLUMNS).single();
    setSaving(false);
    if (err || !data) {
      setError(
        err?.code === "42P01" || err?.code === "PGRST205"
          ? "Meetings table missing — run supabase/migrations/006_meetings.sql in Supabase."
          : "Couldn't save — check your connection.",
      );
      return;
    }
    onSaved(data as Meeting, !meeting);
  }

  async function remove() {
    if (!meeting) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      confirmTimer.current = setTimeout(() => setConfirmDelete(false), 3000);
      return;
    }
    setSaving(true);
    const { error: err } = await supabase.from("meetings").delete().eq("id", meeting.id);
    setSaving(false);
    if (err) return setError("Couldn't delete — check your connection.");
    onDeleted?.(meeting.id);
  }

  return (
    <div
      className="space-y-4"
      onKeyDown={(e) => {
        // Enter in a box saves this meeting, never the form around it.
        // (The search boxes in the dropdowns handle their own Enter.)
        if (e.key === "Enter" && !e.defaultPrevented && (e.target as HTMLElement).tagName === "INPUT") {
          e.preventDefault();
          void save();
        }
      }}
    >
      {!fixedLead && leads && (
        <Field label="Lead" group>
          <SearchSelect
            label="Lead"
            value={leadId}
            options={[{ value: "", label: "No lead" }, ...leadOptions]}
            onChange={pickLead}
            placeholder="Search leads…"
          />
        </Field>
      )}

      <Field label="Title">
        <input
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            setTitleTouched(true);
          }}
          placeholder="Discovery call"
          maxLength={120}
          className={inputClass}
        />
      </Field>

      <Field label="Their timezone" group>
        <SearchSelect label="Their timezone" value={zone} options={zones} onChange={setZone} placeholder="New York, Toronto, EST…" />
      </Field>

      {!same && (
        <Field label="Time typed in" group>
          <Segmented<Mode>
            id={embedded ? "meeting-mode-panel" : "meeting-mode"}
            full
            options={[
              { value: "ist", label: "IST (mine)" },
              { value: "theirs", label: `${zoneAbbr(zone, startsAt ?? new Date())} (theirs)` },
            ]}
            value={mode}
            onChange={switchMode}
          />
        </Field>
      )}

      <div className="grid grid-cols-[1fr_8rem] gap-3">
        <Field label="Date">
          <input
            type="date"
            value={when.date}
            onChange={(e) => setWhen((w) => ({ ...w, date: e.target.value }))}
            className={inputClass}
          />
        </Field>
        <Field label="Time">
          <input
            type="time"
            value={when.time}
            onChange={(e) => setWhen((w) => ({ ...w, time: e.target.value }))}
            className={`${inputClass} tabular-nums`}
          />
        </Field>
      </div>

      {preview && (
        <p className="rounded-xl border border-line bg-base/60 px-3.5 py-2.5 text-sm tabular-nums text-chiffon">{preview}</p>
      )}

      <Field label="Length" group>
        <div className="flex flex-wrap gap-1.5">
          {DURATIONS.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDuration(d)}
              aria-pressed={duration === d}
              className={`h-9 rounded-full border px-3.5 text-xs font-medium transition-colors ${
                duration === d ? "border-accent bg-accent/15 text-chiffon" : "border-line text-muted hover:text-ink"
              }`}
            >
              {durationLabel(d)}
            </button>
          ))}
        </div>
      </Field>

      <Field label="Meeting link">
        <input
          type="text"
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="meet.google.com/abc-defg-hij"
          maxLength={500}
          className={inputClass}
        />
      </Field>

      <Field label="Notes">
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          maxLength={2000}
          placeholder="What to cover, what to show…"
          className={areaClass}
        />
      </Field>

      {error && (
        <p role="alert" className="rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-chiffon">
          {error}
        </p>
      )}

      <div className="flex items-center gap-2">
        {meeting && (
          <motion.button
            type="button"
            onClick={remove}
            disabled={saving}
            whileTap={{ scale: 0.96 }}
            className={`h-11 rounded-xl px-4 text-sm font-medium transition-colors disabled:opacity-40 ${
              confirmDelete ? "bg-accent/15 text-accent-soft" : "text-muted hover:text-accent-soft"
            }`}
          >
            {confirmDelete ? "Tap again to delete" : "Delete"}
          </motion.button>
        )}
        <div className="ml-auto flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-11 rounded-xl px-4 text-sm text-muted transition-colors hover:text-ink"
          >
            Cancel
          </button>
          <motion.button
            type="button"
            onClick={save}
            whileTap={{ scale: 0.96 }}
            disabled={saving || !title.trim() || !valid}
            className="h-11 rounded-xl bg-accent px-6 text-sm font-semibold text-chiffon transition-colors hover:bg-accent-soft disabled:opacity-40"
          >
            {saving ? "Saving…" : meeting ? "Save" : "Book meeting"}
          </motion.button>
        </div>
      </div>
    </div>
  );
}
