// Tasks with optional time + priority (safe to import from server and client).

import type { SupabaseClient } from "@supabase/supabase-js";

export const PRIORITIES = [
  { key: "high", label: "High" },
  { key: "normal", label: "Normal" },
  { key: "low", label: "Low" },
] as const;

export type Priority = (typeof PRIORITIES)[number]["key"];

export type Task = {
  id: string;
  title: string;
  date: string;
  done: boolean;
  created_at: string;
  time: string | null; // "HH:MM"
  priority: Priority;
};

export const TASK_COLUMNS = "id, title, date, done, created_at, time, priority";
// Before migration 005 the time / priority columns don't exist yet.
export const TASK_COLUMNS_OLD = "id, title, date, done, created_at";

export function normalizeTask(row: Record<string, unknown>): Task {
  const p = row.priority as string | undefined;
  return {
    id: String(row.id),
    title: String(row.title ?? ""),
    date: String(row.date),
    done: Boolean(row.done),
    created_at: String(row.created_at),
    time: typeof row.time === "string" && row.time ? row.time.slice(0, 5) : null,
    priority: p === "high" || p === "low" ? p : "normal",
  };
}

const RANK: Record<Priority, number> = { high: 0, normal: 1, low: 2 };

// High first → by time (untimed last) → oldest first. Ticking a task doesn't move it.
export function sortTasks(tasks: Task[]) {
  return [...tasks].sort((a, b) => {
    if (RANK[a.priority] !== RANK[b.priority]) return RANK[a.priority] - RANK[b.priority];
    const at = a.time ?? "99:99";
    const bt = b.time ?? "99:99";
    if (at !== bt) return at < bt ? -1 : 1;
    return a.created_at.localeCompare(b.created_at);
  });
}

// Tasks dated from → to (inclusive). Falls back to the old columns before migration 005.
export async function fetchTasks(supabase: SupabaseClient, from: string, to: string) {
  const run = (cols: string) =>
    supabase.from("tasks").select(cols).gte("date", from).lte("date", to).order("created_at", { ascending: true });
  let res = await run(TASK_COLUMNS);
  let upgraded = true;
  if (res.error) {
    res = await run(TASK_COLUMNS_OLD);
    upgraded = false;
  }
  const rows = (res.data ?? []) as unknown as Record<string, unknown>[];
  return { tasks: rows.map(normalizeTask), error: Boolean(res.error), upgraded };
}
