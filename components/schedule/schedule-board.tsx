"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useMemo, useState } from "react";
import { Bar } from "@/components/home/animated";
import { Field, Segmented, inputClass } from "@/components/ui/form";
import { PanelFooter, PanelHeader, SlideOver } from "@/components/ui/slide-over";
import type { DayScore } from "@/lib/day-score";
import { PRAYERS, formatTime, type PrayerTimes } from "@/lib/deen";
import {
  BLOCK_COLUMNS,
  CATEGORIES,
  DEFAULT_BLOCKS,
  blockTimeLabel,
  categoryInfo,
  formatDuration,
  isPrayerKey,
  isValidBlockTime,
  placeBlocks,
  type Category,
  type TimeBlock,
} from "@/lib/schedule";
import { createClient } from "@/lib/supabase/client";
import type { Task } from "@/lib/tasks";
import { DayScoreCard } from "./day-score-card";
import { TaskList } from "./task-list";
import { useMidnightRefresh, useNow } from "./use-now";

type Props = {
  userId: string;
  today: string;
  times: PrayerTimes;
  blocks: TimeBlock[];
  blocksSaved: boolean;
  tasks: Task[];
  carry: Task[];
  tasksError: boolean;
  tasksUpgraded: boolean;
  scores: (DayScore | null)[];
  streak: number;
};

export function ScheduleBoard(p: Props) {
  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
      <PlanCard userId={p.userId} today={p.today} times={p.times} initial={p.blocks} saved={p.blocksSaved} />
      <div className="space-y-5">
        <section className="rounded-2xl border border-line bg-card p-5 md:p-6">
          <TaskList
            userId={p.userId}
            today={p.today}
            initial={p.tasks}
            initialCarry={p.carry}
            loadError={p.tasksError}
            upgraded={p.tasksUpgraded}
            variant="full"
          />
        </section>
        <DayScoreCard scores={p.scores} streak={p.streak} />
      </div>
    </div>
  );
}

// ---------- Today's plan (time blocks) ----------

function PlanCard({
  userId,
  today,
  times,
  initial,
  saved,
}: {
  userId: string;
  today: string;
  times: PrayerTimes;
  initial: TimeBlock[];
  saved: boolean;
}) {
  const supabase = useMemo(() => createClient(), []);
  const [blocks, setBlocks] = useState<TimeBlock[]>(initial);
  const [editing, setEditing] = useState<TimeBlock | "new" | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const now = useNow();
  useMidnightRefresh(now, today);

  const [prev, setPrev] = useState(initial);
  if (prev !== initial) {
    setPrev(initial);
    setBlocks(initial);
  }

  const placed = placeBlocks(blocks, today, times);

  async function resetToDefault() {
    if (!confirmReset) {
      setConfirmReset(true);
      setTimeout(() => setConfirmReset(false), 3000);
      return;
    }
    setConfirmReset(false);
    setError(null);
    const ids = blocks.map((b) => b.id);
    if (ids.length) {
      const del = await supabase.from("time_blocks").delete().in("id", ids);
      if (del.error) return setError("Couldn't reset — check your connection.");
    }
    const { data, error } = await supabase
      .from("time_blocks")
      .insert(DEFAULT_BLOCKS.map((b) => ({ ...b, user_id: userId })))
      .select(BLOCK_COLUMNS);
    if (error || !data) {
      setBlocks([]);
      return setError("Couldn't add the default plan — check your connection.");
    }
    setBlocks(data as TimeBlock[]);
  }

  return (
    <section className="rounded-2xl border border-line bg-card p-5 md:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight text-ink">Today&apos;s plan</h2>
        {saved && (
          <button
            type="button"
            onClick={resetToDefault}
            className={`text-xs font-medium transition-colors ${confirmReset ? "text-accent-soft" : "text-muted hover:text-ink"}`}
          >
            {confirmReset ? "Tap again to reset" : "Reset to default"}
          </button>
        )}
      </div>
      <p className="mt-1 text-xs text-muted">Blocks tied to a prayer move when you change the prayer times.</p>

      {!saved && (
        <p className="mt-4 rounded-xl border border-amber/30 bg-amber/[0.06] px-4 py-3 text-sm text-ink">
          Showing the default plan. Run migration <span className="font-mono">005_schedule.sql</span> in Supabase to edit it.
        </p>
      )}

      {placed.length === 0 ? (
        <p className="mt-4 text-sm text-muted">No blocks yet. Add your first one below.</p>
      ) : (
        <ol className="mt-4 space-y-2">
          <AnimatePresence initial={false}>
            {placed.map((b) => {
              const isNow = now !== null && b.start <= now && now < b.end;
              const past = now !== null && b.end <= now;
              const cat = categoryInfo(b.category);
              return (
                <motion.li
                  key={b.id}
                  layout
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <button
                    type="button"
                    disabled={!saved}
                    onClick={() => setEditing(b)}
                    className={`relative flex w-full items-stretch gap-3 rounded-xl border p-3 pl-4 text-left transition-colors enabled:hover:bg-card-hover ${
                      isNow ? "border-accent/60 bg-accent/[0.07]" : "border-line bg-base/40"
                    } ${past ? "opacity-50" : ""}`}
                  >
                    <span className="w-1 shrink-0 rounded-full" style={{ background: cat.color }} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2">
                        <span className="min-w-0 text-[15px] font-medium text-ink">{b.title}</span>
                        {isNow && (
                          <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-chiffon">
                            Now
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 block text-xs tabular-nums text-muted">
                        {blockTimeLabel(b.start_time, times)} → {blockTimeLabel(b.end_time, times)} ·{" "}
                        {formatDuration(b.end - b.start)}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-muted/70">{cat.label}</span>
                      {isNow && now !== null && (
                        <Bar value={(now - b.start) / (b.end - b.start)} className="mt-2 h-1" />
                      )}
                    </span>
                  </button>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ol>
      )}

      {saved && (
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={() => setEditing("new")}
          className="mt-3 h-11 w-full rounded-xl border border-dashed border-line text-sm font-medium text-muted transition-colors hover:border-accent/60 hover:text-ink"
        >
          + Add block
        </motion.button>
      )}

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

      <AnimatePresence>
        {editing && (
          <BlockPanel
            key={editing === "new" ? "new" : editing.id}
            userId={userId}
            block={editing === "new" ? null : editing}
            times={times}
            onClose={() => setEditing(null)}
            onSaved={(b) => {
              setBlocks((list) => (list.some((x) => x.id === b.id) ? list.map((x) => (x.id === b.id ? b : x)) : [...list, b]));
              setEditing(null);
            }}
            onDeleted={(id) => {
              setBlocks((list) => list.filter((x) => x.id !== id));
              setEditing(null);
            }}
          />
        )}
      </AnimatePresence>
    </section>
  );
}

// ---------- Add / edit a block ----------

function BlockPanel({
  userId,
  block,
  times,
  onClose,
  onSaved,
  onDeleted,
}: {
  userId: string;
  block: TimeBlock | null;
  times: PrayerTimes;
  onClose: () => void;
  onSaved: (b: TimeBlock) => void;
  onDeleted: (id: string) => void;
}) {
  const supabase = useMemo(() => createClient(), []);
  const [title, setTitle] = useState(block?.title ?? "");
  const [category, setCategory] = useState<Category>(block?.category ?? "leads");
  const [start, setStart] = useState(block?.start_time ?? "10:00");
  const [end, setEnd] = useState(block?.end_time ?? "11:00");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const valid = title.trim().length > 0 && isValidBlockTime(start) && isValidBlockTime(end) && start !== end;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!valid || saving) return;
    setSaving(true);
    setError(null);
    const row = { title: title.trim(), category, start_time: start, end_time: end };
    const res = block
      ? await supabase.from("time_blocks").update(row).eq("id", block.id).select(BLOCK_COLUMNS).single()
      : await supabase.from("time_blocks").insert({ ...row, user_id: userId }).select(BLOCK_COLUMNS).single();
    setSaving(false);
    if (res.error || !res.data) return setError("Couldn't save — check your connection.");
    onSaved(res.data as TimeBlock);
  }

  async function remove() {
    if (!block) return;
    if (!confirmDelete) return setConfirmDelete(true);
    setSaving(true);
    const { error } = await supabase.from("time_blocks").delete().eq("id", block.id);
    setSaving(false);
    if (error) return setError("Couldn't delete — check your connection.");
    onDeleted(block.id);
  }

  return (
    <SlideOver label={block ? "Edit block" : "New block"} onClose={onClose}>
      <form onSubmit={save} className="flex min-h-0 flex-1 flex-col">
        <PanelHeader title={block ? "Edit block" : "New block"} onClose={onClose} />
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          <Field label="What">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={80}
              placeholder="e.g. US / Canada calls"
              className={inputClass}
              autoFocus={!block}
            />
          </Field>

          <Field label="Category" group>
            <div className="grid grid-cols-3 gap-2">
              {CATEGORIES.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setCategory(c.key)}
                  aria-pressed={category === c.key}
                  className={`flex h-11 items-center justify-center gap-2 rounded-xl border text-sm transition-colors ${
                    category === c.key ? "border-accent bg-accent/10 text-chiffon" : "border-line bg-base text-muted hover:text-ink"
                  }`}
                >
                  <span className="h-2 w-2 rounded-full" style={{ background: c.color }} />
                  {c.label}
                </button>
              ))}
            </div>
          </Field>

          <TimePick id="start" label="Starts" value={start} onChange={setStart} times={times} />
          <TimePick id="end" label="Ends" value={end} onChange={setEnd} times={times} />
          {start === end && <p className="text-xs text-accent-soft">Start and end can&apos;t be the same.</p>}

          {error && (
            <p role="alert" className="rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-chiffon">
              {error}
            </p>
          )}
        </div>
        <PanelFooter
          saving={saving}
          canSave={valid}
          saveLabel={block ? "Save" : "Add block"}
          onCancel={onClose}
          onDelete={block ? remove : undefined}
          confirmDelete={confirmDelete}
        />
      </form>
    </SlideOver>
  );
}

// A time is either a prayer (moves with prayer times) or a fixed clock time.
function TimePick({
  id,
  label,
  value,
  onChange,
  times,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  times: PrayerTimes;
}) {
  const mode = isPrayerKey(value) ? "prayer" : "clock";
  return (
    <Field label={label} group>
      <Segmented
        id={`block-${id}-mode`}
        full
        options={[
          { value: "prayer", label: "At a prayer" },
          { value: "clock", label: "Fixed time" },
        ]}
        value={mode}
        onChange={(m) => {
          if (m === mode) return;
          onChange(m === "prayer" ? "dhuhr" : isPrayerKey(value) ? times[value] : value);
        }}
      />
      <div className="mt-2">
        {mode === "prayer" ? (
          <div className="grid grid-cols-5 gap-1.5">
            {PRAYERS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => onChange(p.key)}
                aria-pressed={value === p.key}
                className={`flex h-14 flex-col items-center justify-center rounded-xl border text-[13px] transition-colors ${
                  value === p.key ? "border-accent bg-accent/10 text-chiffon" : "border-line bg-base text-muted hover:text-ink"
                }`}
              >
                {p.name}
                <span className="font-mono text-[10px] tabular-nums opacity-80">{formatTime(times[p.key])}</span>
              </button>
            ))}
          </div>
        ) : (
          <input
            type="time"
            required
            value={value}
            onChange={(e) => onChange(e.target.value.slice(0, 5))}
            aria-label={`${label} time`}
            className={`${inputClass} font-mono`}
          />
        )}
      </div>
    </Field>
  );
}
