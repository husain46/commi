// Activity log + smart follow-ups (safe to import from server and client).

import type { SupabaseClient } from "@supabase/supabase-js";
import { TIMEZONE } from "./config";
import { addDays, daysBetween, todayISO } from "./date";
import { LEAD_COLUMNS, type Lead } from "./leads";

export const ACTIVITY_TYPES = [
  { key: "whatsapp", label: "WhatsApp" },
  { key: "call", label: "Call" },
  { key: "email", label: "Email" },
  { key: "demo_sent", label: "Demo sent" },
  { key: "proposal_sent", label: "Proposal sent" },
  { key: "they_replied", label: "They replied" },
  { key: "meeting", label: "Meeting" },
  { key: "note", label: "Note" },
] as const;

export type ActivityType = (typeof ACTIVITY_TYPES)[number]["key"];

export type Activity = {
  id: string;
  lead_id: string;
  type: ActivityType;
  note: string | null;
  created_at: string;
};

export const ACTIVITY_COLUMNS = "id, lead_id, type, note, created_at";

// Days until the next follow-up after the 1st, 2nd and 3rd message.
export const FOLLOW_UP_GAPS = [2, 4, 7];
export const MAX_FOLLOW_UPS = FOLLOW_UP_GAPS.length;

// Things Shahid sends → the ball is in their court.
const OUTREACH: ActivityType[] = ["whatsapp", "call", "email", "demo_sent", "proposal_sent"];

export function activityLabel(type: string | null) {
  return ACTIVITY_TYPES.find((t) => t.key === type)?.label ?? "Contact";
}

// What logging an activity changes on the lead.
export function activityPatch(lead: Lead, type: ActivityType, today: string, nowIso: string): Partial<Lead> {
  if (OUTREACH.includes(type)) {
    const count = lead.follow_up_count + 1;
    const gap = FOLLOW_UP_GAPS[Math.min(count, MAX_FOLLOW_UPS) - 1];
    return {
      last_contacted_at: nowIso,
      last_contact_type: type,
      waiting_on: "them",
      follow_up_count: count,
      next_follow_up: addDays(today, gap),
      // 3 follow-ups and still no reply → gone cold.
      ...(count >= MAX_FOLLOW_UPS ? { temperature: "cold" as const } : {}),
      // Proposal sent → Proposal stage, dated today.
      ...(type === "proposal_sent"
        ? {
            quote_sent_at: today,
            ...(lead.status === "won" || lead.status === "lost" ? {} : { status: "proposal" as const }),
          }
        : {}),
    };
  }
  if (type === "they_replied") {
    return {
      last_contacted_at: nowIso,
      last_contact_type: type,
      waiting_on: "me",
      temperature: "hot",
      follow_up_count: 0,
      next_follow_up: today, // top of today's list
      ...(lead.status === "new" ? { status: "talking" as const } : {}),
    };
  }
  if (type === "meeting") {
    // After a meeting the next step is yours (recap / proposal) → today's Moves.
    return {
      last_contacted_at: nowIso,
      last_contact_type: type,
      waiting_on: "me",
      follow_up_count: 0,
      next_follow_up: today,
    };
  }
  return {}; // a note changes nothing
}

// Save an activity and apply its effect to the lead.
export async function logActivity(
  supabase: SupabaseClient,
  lead: Lead,
  type: ActivityType,
  note: string | null,
): Promise<{ lead: Lead; activity: Activity } | { error: string }> {
  const nowIso = new Date().toISOString();
  const patch = activityPatch(lead, type, todayISO(), nowIso);

  const { data: activity, error } = await supabase
    .from("activities")
    .insert({ lead_id: lead.id, type, note, created_at: nowIso })
    .select(ACTIVITY_COLUMNS)
    .single();
  if (error || !activity) return { error: "Couldn't log that — check your connection." };

  if (Object.keys(patch).length === 0) return { lead, activity: activity as Activity };

  const { data: updated, error: leadError } = await supabase
    .from("leads")
    .update(patch)
    .eq("id", lead.id)
    .select(LEAD_COLUMNS)
    .single();
  if (leadError || !updated) return { error: "Logged, but couldn't update the follow-up. Refresh to try again." };
  return { lead: updated as Lead, activity: activity as Activity };
}

// Same button tapped again within 5 minutes (e.g. reopening WhatsApp) → don't count it twice.
export function isRepeatTap(lead: Pick<Lead, "last_contacted_at" | "last_contact_type">, type: ActivityType) {
  if (!lead.last_contacted_at || lead.last_contact_type !== type) return false;
  return Date.now() - new Date(lead.last_contacted_at).getTime() < 5 * 60_000;
}

// A lead's timeline, newest first.
export async function loadActivities(supabase: SupabaseClient, leadId: string) {
  const { data, error } = await supabase
    .from("activities")
    .select(ACTIVITY_COLUMNS)
    .eq("lead_id", leadId)
    .order("created_at", { ascending: false })
    .limit(100);
  return error ? null : ((data ?? []) as Activity[]);
}

// ---------- labels ----------

// "just now", "5 min ago", "3h ago", "yesterday", "3 days ago", "2 months ago"
export function timeAgo(iso: string, now: Date = new Date()) {
  const mins = Math.floor((now.getTime() - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const days = daysBetween(todayISO(new Date(iso)), todayISO(now));
  if (days <= 0) return `${Math.floor(mins / 60)}h ago`;
  if (days === 1) return "yesterday";
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  return months === 1 ? "1 month ago" : `${months} months ago`;
}

// "5 Dec, 3:42 pm"
export function dateTimeLabel(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: TIMEZONE,
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

// "WhatsApp · 2 days ago" — null if never contacted.
export function lastContactLabel(lead: Pick<Lead, "last_contacted_at" | "last_contact_type">) {
  if (!lead.last_contacted_at) return null;
  return `${activityLabel(lead.last_contact_type)} · ${timeAgo(lead.last_contacted_at)}`;
}

// "Follow-up 2 of 3" — only while waiting on them.
export function followUpCountLabel(lead: Pick<Lead, "follow_up_count" | "waiting_on">) {
  if (lead.waiting_on !== "them" || lead.follow_up_count < 1) return null;
  return lead.follow_up_count > MAX_FOLLOW_UPS
    ? `${lead.follow_up_count} follow-ups`
    : `Follow-up ${lead.follow_up_count} of ${MAX_FOLLOW_UPS}`;
}

export type LeadBadge = "your-move" | "overdue" | "waiting";

export function leadBadge(
  lead: Pick<Lead, "status" | "waiting_on" | "next_follow_up">,
  today: string,
): LeadBadge | null {
  if (lead.status === "won" || lead.status === "lost") return null;
  if (lead.waiting_on === "me") return "your-move";
  if (lead.next_follow_up && lead.next_follow_up < today) return "overdue";
  if (lead.waiting_on === "them") return "waiting";
  return null;
}

// 3 follow-ups, no reply → offer "Move to Lost?".
export function suggestLost(lead: Pick<Lead, "status" | "waiting_on" | "follow_up_count">) {
  return (
    lead.status !== "won" &&
    lead.status !== "lost" &&
    lead.waiting_on === "them" &&
    lead.follow_up_count >= MAX_FOLLOW_UPS
  );
}
