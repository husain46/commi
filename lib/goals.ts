// Monthly ₹ goals, one per month (`monthly_goals`). Callers fall back to
// settings.monthly_goal_inr when this month has no row yet (or the table isn't there yet).

import type { SupabaseClient } from "@supabase/supabase-js";

// This month's goal in ₹, or null if none is saved.
export async function loadMonthGoal(supabase: SupabaseClient, month: string): Promise<number | null> {
  const { data, error } = await supabase.from("monthly_goals").select("goal_inr").eq("month", month).maybeSingle();
  if (error || data?.goal_inr == null) return null;
  return Number(data.goal_inr);
}

// Saves this month's goal. Returns false if it couldn't be saved.
export async function saveMonthGoal(supabase: SupabaseClient, userId: string, month: string, goal: number) {
  const { error } = await supabase
    .from("monthly_goals")
    .upsert({ user_id: userId, month, goal_inr: goal }, { onConflict: "user_id,month" });
  return !error;
}
