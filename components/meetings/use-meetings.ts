"use client";

import { useMemo, useState } from "react";
import type { Lead, LeadStatus } from "@/lib/leads";
import { confetti } from "@/lib/confetti";
import { moveStage, saveOutcome, sortMeetings, type Meeting, type MeetingOutcome } from "@/lib/meetings";
import { createClient } from "@/lib/supabase/client";

// Meetings + their leads on the client: outcome, stage moves, add / edit / delete.
export function useMeetings(initialMeetings: Meeting[], initialLeads: Lead[]) {
  const supabase = useMemo(() => createClient(), []);
  const [meetings, setMeetings] = useState(() => sortMeetings(initialMeetings));
  const [leads, setLeads] = useState(initialLeads);
  const [error, setError] = useState<string | null>(null);

  // Fresh data from the server (router.refresh / coming back to the page).
  const [prev, setPrev] = useState({ initialMeetings, initialLeads });
  if (prev.initialMeetings !== initialMeetings || prev.initialLeads !== initialLeads) {
    setPrev({ initialMeetings, initialLeads });
    setMeetings(sortMeetings(initialMeetings));
    setLeads(initialLeads);
  }

  const leadById = useMemo(() => new Map(leads.map((l) => [l.id, l])), [leads]);
  const leadOf = (m: Meeting) => (m.lead_id ? (leadById.get(m.lead_id) ?? null) : null);

  const putLead = (l: Lead) => setLeads((ls) => ls.map((x) => (x.id === l.id ? l : x)));

  async function outcome(m: Meeting, o: Exclude<MeetingOutcome, "scheduled">) {
    setError(null);
    const res = await saveOutcome(supabase, m, o, leadOf(m));
    if ("error" in res) {
      setError(res.error);
      return false;
    }
    setMeetings((ms) => ms.map((x) => (x.id === m.id ? res.meeting : x)));
    if (res.lead) putLead(res.lead);
    return true;
  }

  async function stage(m: Meeting, s: LeadStatus) {
    const lead = leadOf(m);
    if (!lead) return false;
    setError(null);
    const res = await moveStage(supabase, lead, s);
    if ("error" in res) {
      setError(res.error);
      return false;
    }
    putLead(res.lead);
    if (s === "won" && lead.status !== "won") confetti();
    return true;
  }

  function upsert(m: Meeting) {
    setMeetings((ms) => sortMeetings([...ms.filter((x) => x.id !== m.id), m]));
  }

  function remove(id: string) {
    setMeetings((ms) => ms.filter((x) => x.id !== id));
  }

  return { meetings, leads, leadOf, outcome, stage, upsert, remove, error };
}
