"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useMemo, useState } from "react";
import { Tick } from "@/components/tick";
import { createClient } from "@/lib/supabase/client";

export type Task = { id: string; title: string; done: boolean; created_at: string };

type Props = {
  userId: string;
  today: string;
  initial: Task[];
  loadError: boolean;
  // "Now" card on the Command Center: the first open task is marked as what to do right now.
  now?: boolean;
};

export function TasksCard({ userId, today, initial, loadError, now }: Props) {
  const supabase = useMemo(() => createClient(), []);
  const [tasks, setTasks] = useState<Task[]>(initial);
  const [title, setTitle] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(
    loadError ? "Couldn't load tasks. Refresh to try again." : null,
  );

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const text = title.trim();
    if (!text || adding) return;
    setAdding(true);
    setError(null);
    const { data, error } = await supabase
      .from("tasks")
      .insert({ user_id: userId, date: today, title: text })
      .select("id, title, done, created_at")
      .single();
    setAdding(false);
    if (error || !data) {
      setError("Couldn't add the task — check your connection.");
      return;
    }
    setTasks((t) => [...t, data as Task]);
    setTitle("");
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

  async function remove(task: Task) {
    const index = tasks.findIndex((x) => x.id === task.id);
    setTasks((t) => t.filter((x) => x.id !== task.id));
    setError(null);
    const { error } = await supabase.from("tasks").delete().eq("id", task.id);
    if (error) {
      setTasks((t) => {
        const copy = [...t];
        copy.splice(Math.min(index, copy.length), 0, task);
        return copy;
      });
      setError("Couldn't delete — check your connection.");
    }
  }

  const doneCount = tasks.filter((t) => t.done).length;
  const nowId = now ? tasks.find((t) => !t.done)?.id : undefined;

  return (
    <section
      className={`rounded-2xl border bg-card p-5 md:p-6 ${now ? "border-accent/40 shadow-[0_0_40px_-20px_rgba(184,17,4,0.8)]" : "border-line"}`}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight text-ink">{now ? "Now" : "Tasks"}</h2>
        {tasks.length > 0 && (
          <span className="text-sm tabular-nums text-muted">
            {doneCount}/{tasks.length} done
          </span>
        )}
      </div>

      <form onSubmit={add} className="mt-4 flex gap-2">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={200}
          placeholder="Add a task for today"
          aria-label="New task"
          className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-base px-4 text-[15px] text-ink outline-none transition placeholder:text-muted/50 focus:border-accent focus:ring-4 focus:ring-accent/15"
        />
        <motion.button
          type="submit"
          whileTap={{ scale: 0.94 }}
          disabled={adding || !title.trim()}
          className="h-11 shrink-0 rounded-xl bg-accent px-4 text-sm font-semibold text-chiffon transition-colors hover:bg-accent-soft disabled:opacity-40"
        >
          {adding ? "Adding…" : "Add"}
        </motion.button>
      </form>

      {tasks.length === 0 ? (
        <p className="mt-4 text-sm text-muted">
          {now ? "No tasks yet. Add the one thing you'll do next — or start with Today's Moves." : "No tasks yet. Add one above."}
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          <AnimatePresence initial={false}>
            {tasks.map((task) => (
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
                    </span>
                  </button>
                  <motion.button
                    type="button"
                    onClick={() => remove(task)}
                    whileTap={{ scale: 0.88 }}
                    aria-label={`Delete "${task.title}"`}
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-card-hover hover:text-accent-soft"
                  >
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                      <path d="M6 6l12 12M18 6L6 18" />
                    </svg>
                  </motion.button>
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}

      {now && tasks.length > 0 && !nowId && (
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
    </section>
  );
}
