"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Tick } from "@/components/tick";
import { addDays, todayISO, weekdayShort } from "@/lib/date";
import {
  PRAYERS,
  formatTime,
  prayerInstant,
  prayersDone,
  type DeenLog,
  type PrayerKey,
  type PrayerTimes,
} from "@/lib/deen";
import { createClient } from "@/lib/supabase/client";

export type DayDots = { date: string; prayers: number };

type Props = {
  userId: string;
  today: string;
  initialTimes: PrayerTimes;
  initial: DeenLog;
  pastDays: DayDots[]; // newest first, starting yesterday
  loadError: string | null;
};

type SaveState = "idle" | "saving" | "saved" | "error";

export function DeenCard({ userId, today, initialTimes, initial, pastDays, loadError }: Props) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [log, setLog] = useState<DeenLog>(initial);
  const [error, setError] = useState<string | null>(loadError);
  const [noteState, setNoteState] = useState<SaveState>("idle");
  const [times, setTimes] = useState<PrayerTimes>(initialTimes);
  const [editing, setEditing] = useState(false);
  const now = useNow();

  // Saves run one after another so fast double-taps land in the right order.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  function save(patch: Partial<DeenLog>) {
    const run = queue.current.then(async () => {
      const { error } = await supabase
        .from("deen_log")
        .upsert({ user_id: userId, date: today, ...patch }, { onConflict: "user_id,date" });
      return error;
    });
    queue.current = run.catch(() => null);
    return run;
  }

  async function toggle(key: PrayerKey | "quran") {
    const value = !log[key];
    setLog((l) => ({ ...l, [key]: value }));
    setError(null);
    const err = await save({ [key]: value }).catch((e: Error) => e);
    if (err) {
      setLog((l) => ({ ...l, [key]: !value }));
      setError("Couldn't save — check your connection.");
    }
  }

  // Quran note: saves 0.7s after you stop typing (and on blur).
  const noteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savedNote = useRef(initial.quran_note);
  async function saveNote(text: string) {
    if (noteTimer.current) clearTimeout(noteTimer.current);
    const note = text.trim();
    if (note === savedNote.current) return;
    setNoteState("saving");
    const err = await save({ quran_note: note }).catch((e: Error) => e);
    if (err) {
      setNoteState("error");
    } else {
      savedNote.current = note;
      setNoteState("saved");
    }
  }
  function onNoteChange(text: string) {
    setLog((l) => ({ ...l, quran_note: text }));
    if (noteTimer.current) clearTimeout(noteTimer.current);
    noteTimer.current = setTimeout(() => saveNote(text), 700);
  }

  // New day while the page is open → reload with fresh data.
  useEffect(() => {
    if (now !== null && todayISO(new Date(now)) !== today) router.refresh();
  }, [now, today, router]);

  async function saveTimes(nextTimes: PrayerTimes) {
    const previous = times;
    setTimes(nextTimes);
    setEditing(false);
    setError(null);
    const { error } = await supabase.from("settings").upsert(
      {
        user_id: userId,
        ...Object.fromEntries(PRAYERS.map((p) => [`${p.key}_time`, nextTimes[p.key]])),
      },
      { onConflict: "user_id" },
    );
    if (error) {
      setTimes(previous);
      setError("Couldn't save prayer times — check your connection.");
    }
  }

  const next = nextPrayer(now, today, times);

  const doneToday = prayersDone(log);
  const week: DayDots[] = [
    ...pastDays.slice(0, 6).reverse(),
    { date: today, prayers: doneToday },
  ];
  const streak = countStreak(doneToday, pastDays);

  return (
    <section className="rounded-2xl border border-line bg-card p-5 md:p-6">
      {/* Header */}
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight text-ink">Deen</h2>
        <span className="text-sm tabular-nums text-muted">
          <motion.span
            key={doneToday}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-block font-semibold text-chiffon"
          >
            {doneToday}
          </motion.span>
          /5 prayed
        </span>
      </div>

      {/* 7-day streak row */}
      <div className="mt-4 flex items-end justify-between gap-4">
        <ol className="flex gap-2.5" aria-label="Last 7 days">
          {week.map((d) => (
            <li key={d.date} className="flex flex-col items-center gap-1.5">
              <Dot prayers={d.prayers} isToday={d.date === today} />
              <span
                className={`text-[10px] ${d.date === today ? "text-chiffon" : "text-muted/70"}`}
              >
                {weekdayShort(d.date).slice(0, 1)}
              </span>
              <span className="sr-only">
                {d.date}: {d.prayers} of 5
              </span>
            </li>
          ))}
        </ol>
        <p className="text-right text-xs text-muted">
          {streak > 0 ? (
            <>
              <span className="font-semibold text-chiffon">{streak >= pastDays.length ? `${streak}+` : streak}</span>
              -day streak
            </>
          ) : (
            "Pray all 5 to start a streak"
          )}
        </p>
      </div>

      {/* Next prayer + edit times */}
      <div className="mt-5 flex items-center gap-2">
        <div className="flex h-11 min-w-0 flex-1 items-center justify-between rounded-xl border border-line bg-base/60 px-4 text-sm">
          {next ? (
            <>
              <span className="min-w-0 truncate text-muted">
                {/* on the narrowest phones keep the prayer name, drop the "Next ·" */}
                <span className="hidden min-[400px]:inline">Next · </span>
                <span className="font-medium text-ink">
                  {next.name}
                  {next.tomorrow && " (tomorrow)"}
                </span>
              </span>
              <span className="shrink-0 font-mono text-[13px] tabular-nums text-chiffon">
                in {formatCountdown(next.at - (now ?? next.at))}
              </span>
            </>
          ) : (
            <span>&nbsp;</span>
          )}
        </div>
        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          onClick={() => setEditing((e) => !e)}
          aria-expanded={editing}
          className={`h-11 shrink-0 rounded-xl border px-3.5 text-sm font-medium transition-colors ${
            editing
              ? "border-accent bg-accent/10 text-chiffon"
              : "border-line bg-base/60 text-muted hover:text-ink"
          }`}
        >
          {editing ? "Close" : "Edit times"}
        </motion.button>
      </div>

      <AnimatePresence initial={false}>
        {editing && (
          <motion.div
            key="edit-times"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <EditTimes times={times} onSave={saveTimes} onCancel={() => setEditing(false)} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Prayers */}
      <ul className="mt-3 space-y-2">
        {PRAYERS.map((p) => {
          const isNext = next !== null && !next.tomorrow && next.key === p.key;
          const checked = log[p.key];
          return (
            <li key={p.key}>
              <button
                type="button"
                onClick={() => toggle(p.key)}
                aria-pressed={checked}
                className={`relative flex h-[60px] w-full items-center gap-4 rounded-xl border px-4 text-left transition-colors ${
                  isNext
                    ? "border-accent/60 bg-accent/[0.07]"
                    : "border-line bg-base/40 hover:bg-card-hover"
                }`}
              >
                {isNext && (
                  <motion.span
                    layoutId="next-prayer-glow"
                    className="pointer-events-none absolute inset-0 rounded-xl shadow-[0_0_28px_-8px_rgba(184,17,4,0.7)]"
                    transition={{ type: "spring", stiffness: 300, damping: 30 }}
                  />
                )}
                <Tick checked={checked} />
                <span className="flex-1">
                  <span
                    className={`block text-[15px] font-medium transition-colors ${
                      checked ? "text-muted line-through decoration-muted/50" : "text-ink"
                    }`}
                  >
                    {p.name}
                  </span>
                  {isNext && (
                    <span className="block text-[11px] font-medium uppercase tracking-wider text-accent-soft">
                      Next
                    </span>
                  )}
                </span>
                <span
                  className={`font-mono text-sm tabular-nums ${isNext ? "text-chiffon" : "text-muted"}`}
                >
                  {formatTime(times[p.key])}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {/* Quran */}
      <div className="mt-4 rounded-xl border border-line bg-base/40">
        <button
          type="button"
          onClick={() => toggle("quran")}
          aria-pressed={log.quran}
          className="flex h-[60px] w-full items-center gap-4 rounded-xl px-4 text-left"
        >
          <Tick checked={log.quran} />
          <span
            className={`flex-1 text-[15px] font-medium transition-colors ${
              log.quran ? "text-muted line-through decoration-muted/50" : "text-ink"
            }`}
          >
            Quran
          </span>
          <AnimatePresence>
            {noteState !== "idle" && (
              <motion.span
                key={noteState}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className={`text-xs ${noteState === "error" ? "text-accent-soft" : "text-muted"}`}
              >
                {noteState === "saving" ? "Saving…" : noteState === "saved" ? "Saved" : "Not saved"}
              </motion.span>
            )}
          </AnimatePresence>
        </button>
        <div className="px-4 pb-4">
          <input
            type="text"
            value={log.quran_note}
            maxLength={200}
            onChange={(e) => onNoteChange(e.target.value)}
            onBlur={(e) => saveNote(e.target.value)}
            placeholder="Note (optional) — e.g. Surah Kahf, 2 pages"
            aria-label="Quran note"
            className="h-10 w-full rounded-lg border border-line bg-base px-3 text-sm text-ink outline-none transition placeholder:text-muted/50 focus:border-accent focus:ring-4 focus:ring-accent/15"
          />
        </div>
      </div>

      <AnimatePresence>
        {error && (
          <motion.p
            role="alert"
            initial={{ opacity: 0, height: 0, marginTop: 0 }}
            animate={{ opacity: 1, height: "auto", marginTop: 12 }}
            exit={{ opacity: 0, height: 0, marginTop: 0 }}
            className="overflow-hidden rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-chiffon"
          >
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </section>
  );
}

// Panel with one time picker per prayer. Saves to `settings`, so every
// device uses the same times.
function EditTimes({
  times,
  onSave,
  onCancel,
}: {
  times: PrayerTimes;
  onSave: (times: PrayerTimes) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<PrayerTimes>(times);
  const valid = PRAYERS.every((p) => /^\d{2}:\d{2}$/.test(draft[p.key]));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) onSave(draft);
      }}
      className="mt-3 rounded-xl border border-line bg-base/60 p-4"
    >
      <p className="text-xs text-muted">Set the namaz times. They stay until you change them again.</p>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {PRAYERS.map((p) => (
          <label key={p.key} className="block">
            <span className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-muted">
              {p.name}
            </span>
            <input
              type="time"
              required
              value={draft[p.key]}
              onChange={(e) => setDraft((d) => ({ ...d, [p.key]: e.target.value.slice(0, 5) }))}
              className="h-11 w-full rounded-lg border border-line bg-base px-3 font-mono text-sm text-ink outline-none transition [color-scheme:dark] focus:border-accent focus:ring-4 focus:ring-accent/15"
            />
          </label>
        ))}
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="h-10 rounded-xl px-4 text-sm text-muted transition-colors hover:text-ink"
        >
          Cancel
        </button>
        <motion.button
          type="submit"
          whileTap={{ scale: 0.96 }}
          disabled={!valid}
          className="h-10 rounded-xl bg-accent px-5 text-sm font-semibold text-chiffon transition-colors hover:bg-accent-soft disabled:opacity-40"
        >
          Save times
        </motion.button>
      </div>
    </form>
  );
}

function Dot({ prayers, isToday }: { prayers: number; isToday: boolean }) {
  const full = prayers === 5;
  return (
    <motion.span
      initial={false}
      animate={{ scale: full && isToday ? [1, 1.35, 1] : 1 }}
      transition={{ duration: 0.4 }}
      className={`relative block h-3 w-3 overflow-hidden rounded-full ${
        isToday ? "ring-2 ring-chiffon/30 ring-offset-2 ring-offset-card" : ""
      } ${full ? "bg-accent" : "bg-line"}`}
    >
      {/* partial days fill from the bottom */}
      {!full && prayers > 0 && (
        <motion.span
          initial={false}
          animate={{ height: `${(prayers / 5) * 100}%` }}
          className="absolute inset-x-0 bottom-0 bg-accent/60"
        />
      )}
    </motion.span>
  );
}

// The next prayer from `now` — after Isha it's tomorrow's Fajr.
function nextPrayer(
  now: number | null,
  today: string,
  times: PrayerTimes,
) {
  if (now === null) return null;
  for (const p of PRAYERS) {
    const at = prayerInstant(today, times[p.key]);
    if (at > now) return { key: p.key, name: p.name, at, tomorrow: false };
  }
  return {
    key: "fajr" as PrayerKey,
    name: "Fajr",
    at: prayerInstant(addDays(today, 1), times.fajr),
    tomorrow: true,
  };
}

// Days in a row with all 5 prayers. Today only counts once it's complete.
function countStreak(doneToday: number, pastDays: DayDots[]) {
  let streak = doneToday === 5 ? 1 : 0;
  for (const d of pastDays) {
    if (d.prayers < 5) break;
    streak++;
  }
  return streak;
}

function formatCountdown(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}h ${pad(m)}m` : `${m}m ${pad(s)}s`;
}

// Current time, ticking every second. null on the server / first paint
// so server and browser render the same HTML.
function useNow() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    const first = setTimeout(() => setNow(Date.now()), 0);
    return () => {
      clearInterval(id);
      clearTimeout(first);
    };
  }, []);
  return now;
}
