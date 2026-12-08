// Day Score 0–100 (safe to import from server and client).
// Prayers 30 · targets 40 (messages 20 + calls 20) · tasks 20 · follow-ups cleared 10.

export const SCORE_DAYS = 7;
// A day at or above this keeps the streak going.
export const GOOD_DAY = 70;

export type DayScore = {
  date: string;
  score: number;
  prayers_pts: number;
  targets_pts: number;
  tasks_pts: number;
  follow_ups_pts: number;
};

export const SCORE_COLUMNS = "date, score, prayers_pts, targets_pts, tasks_pts, follow_ups_pts";

export const SCORE_PARTS = [
  { key: "prayers_pts", label: "Prayers", max: 30 },
  { key: "targets_pts", label: "Targets", max: 40 },
  { key: "tasks_pts", label: "Tasks", max: 20 },
  { key: "follow_ups_pts", label: "Follow-ups", max: 10 },
] as const;

export type ScoreInput = {
  prayers: number; // 0–5
  messages: number;
  calls: number;
  targets: { messages: number; calls: number };
  tasksDone: number;
  tasksTotal: number;
  cleared: number; // follow-ups done
  missed: number; // follow-ups that were due and not done
};

const share = (done: number, target: number) => (target <= 0 ? 1 : Math.min(1, done / target));

export function computeDayScore(date: string, x: ScoreInput): DayScore {
  const prayers_pts = Math.round((Math.min(5, x.prayers) / 5) * 30);
  const targets_pts = Math.round(20 * share(x.messages, x.targets.messages) + 20 * share(x.calls, x.targets.calls));
  // No tasks planned = no points: planning the day is part of the score.
  const tasks_pts = x.tasksTotal > 0 ? Math.round((x.tasksDone / x.tasksTotal) * 20) : 0;
  // Nothing was due = nothing missed.
  const due = x.cleared + x.missed;
  const follow_ups_pts = due === 0 ? 10 : Math.round((x.cleared / due) * 10);
  return {
    date,
    score: Math.min(100, prayers_pts + targets_pts + tasks_pts + follow_ups_pts),
    prayers_pts,
    targets_pts,
    tasks_pts,
    follow_ups_pts,
  };
}

// Days in a row (ending yesterday) scoring GOOD_DAY or more. `days` newest first.
export function scoreStreak(days: (DayScore | null)[]) {
  let n = 0;
  for (const d of days) {
    if (!d || d.score < GOOD_DAY) break;
    n++;
  }
  return n;
}

export function scoreWord(score: number) {
  if (score >= 85) return "Great day";
  if (score >= GOOD_DAY) return "Good day";
  if (score >= 50) return "Okay day";
  return "Rough day";
}
