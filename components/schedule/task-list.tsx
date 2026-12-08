"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useMemo, useState } from "react";
import { Segmented } from "@/components/ui/form";
import { Tick } from "@/components/tick";
import { weekdayShort } from "@/lib/date";
import { formatTime } from "@/lib/deen";
import { createClient } from "@/lib/supabase/client";
import {
  PRIORITIES,
  TASK_COLUMNS,
  TASK_COLUMNS_OLD,
  normalizeTask,
  sortTasks,
  type Priority,
  type Task,
} from "@/lib/tasks";

type Props = {
  userId: string;
  today: string;
  initial: Task[];
  initialCarry: Task[];
  loadError: boolean;
  upgraded: boolean; // time + priority columns exist (migration 005)
  // "now": inside the Command Center Now card (first open task = "Do this now").
  variant: "now" | "full";
};

export function TaskList({ userId, today, initial, initialCarry, loadError, upgraded, variant }: Props) {
  const supabase = useMemo(() => createClient(), []);
  const [tasks, setTasks] = useState<Task[]>(initial);
  const [carry, setCarry] = useState<Task[]>(initialCarry);
  const [title, setTitle] = useState("");
  const [time, setTime] = useState("");
  const [priority, setPriority] = useState<Priority>("normal");
  const [options, setOptions] = useState(false);
  const [carryOpen, setCarryOpen] = useState(variant === "full");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(loadError ? "Couldn't load tasks. Refresh to try again." : null);

  // Fresh server data (new day, coming back to the page) replaces local state.
  const [prev, setPrev] = useState({ initial, initialCarry });
  if (prev.initial !== initial || prev.initialCarry !== initialCarry) {
    setPrev({ initial, initialCarry });
    setTasks(initial);
    setCarry(initialCarry);
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const text = title.trim();
    if (!text || adding) return;
    setAdding(true);
    setError(null);
    const row: Record<string, unknown> = { user_id: userId, date: today, title: text };
    if (upgraded && time) row.time = time;
    if (upgraded && priority !== "normal") row.priority = priority;
    const { data, error } = await supabase
      .from("tasks")
      .insert(row)
      .select(upgraded ? TASK_COLUMNS : TASK_COLUMNS_OLD)
      .single();
    setAdding(false);
    if (error || !data) {
      setError("Couldn't add the task — check your connection.");
      return;
    }
    setTasks((t) => [...t, normalizeTask(data as unknown as Record<string, unknown>)]);
    setTitle("");
    setTime("");
    setPriority("normal");
  }

  async function toggle(task: Task) {
    const done = !task.done;
    setTasks((t) => t.map((x) => (x.id === task.id ? { ...x, done } : x)));
    setError(null);
    const { error } = await supabase.from("tasks").update({ done }).eq("id", task.id);
    if (error) {
      setTasks((t) => t.map((x) => (x.id === task.id ? { ...x, done: !done } : x)));
      setError("Couldn't save — check your connection.");
    }
  }

  async function remove(task: Task, from: "today" | "carry") {
    const set = from === "today" ? setTasks : setCarry;
    set((t) => t.filter((x) => x.id !== task.id));
    setError(null);
    const { error } = await supabase.from("tasks").delete().eq("id", task.id);
    if (error) {
      set((t) => [...t, task]);
      setError("Couldn't delete — check your connection.");
    }
  }

  // Carry over → today (one task or all of them).
  async function moveToToday(list: Task[]) {
    if (!list.length) return;
    const ids = new Set(list.map((t) => t.id));
    setCarry((c) => c.filter((t) => !ids.has(t.id)));
    setTasks((t) => [...t, ...list.map((x) => ({ ...x, date: today }))]);
    setError(null);
    const { error } = await supabase.from("tasks").update({ date: today }).in("id", [...ids]);
    if (error) {
      setTasks((t) => t.filter((x) => !ids.has(x.id)));
      setCarry((c) => [...list, ...c]);
      setError("Couldn't move — check your connection.");
    }
  }

  const sorted = sortTasks(tasks);
  const doneCount = tasks.filter((t) => t.done).length;
  const nowId = variant === "now" ? sorted.find((t) => !t.done)?.id : undefined;

  return (
    <div>
      {variant === "full" && (
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-semibold tracking-tight text-ink">Tasks</h2>
          {tasks.length > 0 && (
            <span className="text-sm tabular-nums text-muted">
              {doneCount}/{tasks.length} done
            </span>
          )}
        </div>
      )}

      {/* ---------- Carry over ---------- */}
      <AnimatePresence initial={false}>
        {carry.length > 0 && (
          <motion.div
            key="carry"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-4 rounded-xl border border-amber/30 bg-amber/[0.06] p-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCarryOpen((o) => !o)}
                  aria-expanded={carryOpen}
                  className="min-w-0 flex-1 px-1 text-left text-sm text-ink"
                >
                  <span className="font-semibold text-amber">Carry over</span>{" "}
                  <span className="text-muted">
                    · {carry.length} unfinished {carry.length === 1 ? "task" : "tasks"} {carryOpen ? "▴" : "▾"}
                  </span>
                </button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => moveToToday(carry)}
                  className="h-9 shrink-0 rounded-lg bg-amber/90 px-3 text-xs font-semibold text-[#0b0b0c] transition-colors hover:bg-amber"
                >
                  {carry.length === 1 ? "Move to today" : "Move all to today"}
                </motion.button>
              </div>
              <AnimatePresence initial={false}>
                {carryOpen && (
                  <motion.ul
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    {carry.map((task) => (
                      <li key={task.id} className="mt-2 flex items-center gap-1 rounded-lg border border-line bg-base/60 pl-3 pr-1">
                        <span className="min-w-0 flex-1 py-2">
                          <span className="block truncate text-sm text-ink">{task.title}</span>
                          <span className="block text-[11px] text-muted">
                            From {weekdayShort(task.date)}
                            {task.time ? ` · ${formatTime(task.time)}` : ""}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => moveToToday([task])}
                          className="h-9 shrink-0 rounded-lg px-2.5 text-xs font-medium text-amber transition-colors hover:bg-amber/10"
                        >
                          Move to today
                        </button>
                        <DeleteButton label={`Drop "${task.title}"`} onClick={() => remove(task, "carry")} />
                      </li>
                    ))}
                  </motion.ul>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ---------- Add ---------- */}
      <form onSubmit={add} className="mt-4">
        <div className="flex gap-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={200}
            placeholder="Add a task for today"
            aria-label="New task"
            className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-base px-4 text-[15px] text-ink outline-none transition placeholder:text-muted/50 focus:border-accent focus:ring-4 focus:ring-accent/15"
          />
          {upgraded && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => setOptions((o) => !o)}
              aria-expanded={options}
              aria-label="Time and priority"
              title="Time and priority"
              className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border transition-colors ${
                options || time || priority !== "normal"
                  ? "border-accent/60 bg-accent/10 text-chiffon"
                  : "border-line text-muted hover:text-ink"
              }`}
            >
              <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" aria-hidden>
                <circle cx="12" cy="12" r="8.5" />
                <path d="M12 7.5V12l3 2" />
              </svg>
            </motion.button>
          )}
          <motion.button
            type="submit"
            whileTap={{ scale: 0.94 }}
            disabled={adding || !title.trim()}
            className="h-11 shrink-0 rounded-xl bg-accent px-4 text-sm font-semibold text-chiffon transition-colors hover:bg-accent-soft disabled:opacity-40"
          >
            {adding ? "Adding…" : "Add"}
          </motion.button>
        </div>
        <AnimatePresence initial={false}>
          {options && upgraded && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="relative">
                  <input
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value.slice(0, 5))}
                    aria-label="Task time (optional)"
                    className="h-11 w-[8.5rem] rounded-xl border border-line bg-base px-3 font-mono text-sm text-ink outline-none transition [color-scheme:dark] focus:border-accent focus:ring-4 focus:ring-accent/15"
                  />
                </span>
                {time && (
                  <button type="button" onClick={() => setTime("")} className="text-xs text-muted hover:text-ink">
                    No time
                  </button>
                )}
                <Segmented
                  id={`task-priority-${variant}`}
                  options={PRIORITIES.map((p) => ({ value: p.key, label: p.label }))}
                  value={priority}
                  onChange={setPriority}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </form>

      {/* ---------- Today's tasks ---------- */}
      {tasks.length === 0 ? (
        <p className="mt-4 text-sm text-muted">
          {variant === "now"
            ? "No tasks yet. Add the one thing you'll do next — or start with Today's Moves."
            : "No tasks yet. Add one above."}
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          <AnimatePresence initial={false}>
            {sorted.map((task) => (
              <motion.li
                key={task.id}
                layout
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0, transition: { duration: 0.2 } }}
                className="overflow-hidden"
              >
                <div
                  className={`flex min-h-14 items-center gap-1 rounded-xl border pr-1 transition-colors ${
                    task.id === nowId ? "border-accent/60 bg-accent/[0.07]" : "border-line bg-base/40"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggle(task)}
                    aria-pressed={task.done}
                    className="flex min-h-14 min-w-0 flex-1 items-center gap-4 rounded-xl px-4 py-2 text-left"
                  >
                    <Tick checked={task.done} size={24} />
                    <span className="min-w-0">
                      {task.id === nowId && (
                        <span className="block text-[11px] font-medium uppercase tracking-wider text-accent-soft">Do this now</span>
                      )}
                      <span
                        className={`block min-w-0 wrap-break-word text-[15px] transition-colors ${
                          task.done ? "text-muted line-through decoration-muted/50" : "text-ink"
                        }`}
                      >
                        {task.title}
                      </span>
                      {(task.time || task.priority !== "normal") && (
                        <span className="mt-0.5 flex items-center gap-1.5 text-[11px]">
                          {task.priority === "high" && (
                            <span className="rounded-full bg-accent/15 px-1.5 py-px font-semibold text-accent-soft">High</span>
                          )}
                          {task.priority === "low" && <span className="text-muted/70">Low</span>}
                          {task.time && <span className="font-mono tabular-nums text-muted">{formatTime(task.time)}</span>}
                        </span>
                      )}
                    </span>
                  </button>
                  <DeleteButton label={`Delete "${task.title}"`} onClick={() => remove(task, "today")} />
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}

      {variant === "now" && tasks.length > 0 && !nowId && (
        <p className="mt-3 text-sm text-chiffon">All tasks done. Next: Today&apos;s Moves ↓</p>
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
    </div>
  );
}

function DeleteButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileTap={{ scale: 0.88 }}
      aria-label={label}
      title={label}
      className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-card-hover hover:text-accent-soft"
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    </motion.button>
  );
}
