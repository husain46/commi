"use client";

import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import { useSearchParams } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { Stagger, StaggerItem } from "@/components/motion";
import {
  LEAD_COLUMNS,
  STATUSES,
  sortLeads,
  statusLabel,
  type Country,
  type Lead,
  type LeadInput,
  type LeadStatus,
} from "@/lib/leads";
import { isRepeatTap, logActivity, type Activity, type ActivityType } from "@/lib/activity";
import { createClient } from "@/lib/supabase/client";
import { LeadCard } from "./lead-card";
import { PlusIcon, SearchIcon } from "./lead-icons";
import { LeadPanel } from "./lead-panel";

type Props = {
  userId: string;
  today: string;
  initial: Lead[];
  loadError: boolean;
};

type CountryFilter = "all" | Country;
// id null → new lead; logOpen → jump straight to the "Log something" box.
type PanelState = { id: string | null; status: LeadStatus; logOpen?: boolean } | null;

const FILTERS: { key: CountryFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "IN", label: "India" },
  { key: "US", label: "US" },
];

const DOT: Record<LeadStatus, string> = {
  new: "bg-muted",
  talking: "bg-chiffon/70",
  demo: "bg-accent-soft",
  won: "bg-chiffon",
  lost: "bg-line",
};

const spring = { type: "spring", stiffness: 420, damping: 34 } as const;

export function LeadsBoard({ userId, today, initial, loadError }: Props) {
  const supabase = useMemo(() => createClient(), []);

  const [leads, setLeads] = useState<Lead[]>(initial);
  const [country, setCountry] = useState<CountryFilter>("all");
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<LeadStatus>("new");
  const [panel, setPanel] = useState<PanelState>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<LeadStatus | null>(null);
  const [error, setError] = useState<string | null>(
    loadError ? "Couldn't load your leads. Refresh to try again." : null,
  );

  // Next.js keeps this page alive (hidden) when you visit another page, so
  // state survives the trip. Two things must still follow the server / URL:

  // 1) Fresh leads from the server each time you come back.
  const [prevInitial, setPrevInitial] = useState(initial);
  if (initial !== prevInitial) {
    setPrevInitial(initial);
    setLeads(initial);
  }

  // 2) /leads?lead=<id> (tapping a follow-up on Today) opens that lead.
  const urlLeadId = useSearchParams().get("lead");
  const [prevUrlLeadId, setPrevUrlLeadId] = useState<string | null>(null);
  if (urlLeadId !== prevUrlLeadId) {
    setPrevUrlLeadId(urlLeadId);
    const target = urlLeadId
      ? (initial.find((l) => l.id === urlLeadId) ?? leads.find((l) => l.id === urlLeadId))
      : undefined;
    if (target) {
      setPanel({ id: target.id, status: target.status });
      setTab(target.status);
    }
  }

  // ---------- filtering ----------
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return leads
      .filter((l) => country === "all" || l.country === country)
      .filter(
        (l) =>
          !q ||
          l.clinic_name.toLowerCase().includes(q) ||
          (l.city ?? "").toLowerCase().includes(q),
      )
      .sort(sortLeads);
  }, [leads, country, query]);

  const byStatus = useMemo(() => {
    const map = Object.fromEntries(STATUSES.map((s) => [s.key, [] as Lead[]])) as Record<LeadStatus, Lead[]>;
    for (const l of visible) map[l.status].push(l);
    return map;
  }, [visible]);

  // ---------- saving ----------
  async function move(id: string, status: LeadStatus) {
    const before = leads.find((l) => l.id === id);
    if (!before || before.status === status) return;
    setError(null);
    setLeads((ls) => ls.map((l) => (l.id === id ? { ...l, status } : l)));
    const { error } = await supabase.from("leads").update({ status }).eq("id", id);
    if (error) {
      setLeads((ls) => ls.map((l) => (l.id === id ? { ...l, status: before.status } : l)));
      setError(`Couldn't move ${before.clinic_name} — check your connection.`);
    }
  }

  // WhatsApp / Call / Email tapped, "They replied", or something logged by hand.
  async function log(
    id: string,
    type: ActivityType,
    note: string | null = null,
  ): Promise<{ activity: Activity | null; error: string | null }> {
    const before = leads.find((l) => l.id === id);
    if (!before) return { activity: null, error: null };
    // Tapping the same contact button twice in a row only counts once.
    if (!note && isRepeatTap(before, type)) return { activity: null, error: null };
    setError(null);
    const res = await logActivity(supabase, before, type, note);
    if ("error" in res) {
      setError(res.error);
      return { activity: null, error: res.error };
    }
    setLeads((ls) => ls.map((l) => (l.id === id ? res.lead : l)));
    if (res.lead.status !== before.status) setTab(res.lead.status);
    return { activity: res.activity, error: null };
  }

  async function save(input: LeadInput): Promise<string | null> {
    if (!panel) return null;
    if (panel.id) {
      const { data, error } = await supabase
        .from("leads")
        .update(input)
        .eq("id", panel.id)
        .select(LEAD_COLUMNS)
        .single();
      if (error || !data) return "Couldn't save — check your connection.";
      setLeads((ls) => ls.map((l) => (l.id === panel.id ? (data as Lead) : l)));
    } else {
      const { data, error } = await supabase
        .from("leads")
        .insert({ user_id: userId, ...input })
        .select(LEAD_COLUMNS)
        .single();
      if (error || !data) return "Couldn't add the lead — check your connection.";
      setLeads((ls) => [data as Lead, ...ls]);
    }
    setTab(input.status);
    closePanel();
    return null;
  }

  async function remove(): Promise<string | null> {
    if (!panel?.id) return null;
    const id = panel.id;
    const { error } = await supabase.from("leads").delete().eq("id", id);
    if (error) return "Couldn't delete — check your connection.";
    setLeads((ls) => ls.filter((l) => l.id !== id));
    closePanel();
    return null;
  }

  // ---------- panel ----------
  const closePanel = useCallback(() => {
    setPanel(null);
    // Drop ?lead=<id> so a refresh doesn't reopen it.
    if (window.location.search.includes("lead=")) window.history.replaceState(null, "", "/leads");
  }, []);

  const panelLead = panel?.id ? (leads.find((l) => l.id === panel.id) ?? null) : null;
  const filtering = query.trim() !== "" || country !== "all";

  return (
    <>
      <Stagger>
        {/* ---------- Toolbar ---------- */}
        <StaggerItem className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search leads</span>
            <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search business or city"
              className="h-11 w-full rounded-xl border border-line bg-card pl-10 pr-4 text-[15px] text-ink outline-none transition placeholder:text-muted/50 focus:border-accent focus:ring-4 focus:ring-accent/15"
            />
          </label>
          <div className="flex gap-3">
            <div className="flex h-11 flex-1 rounded-xl border border-line bg-card p-1 sm:flex-none" role="group" aria-label="Country">
              {FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setCountry(f.key)}
                  aria-pressed={country === f.key}
                  className={`relative flex-1 rounded-lg px-3.5 text-sm font-medium transition-colors sm:flex-none ${
                    country === f.key ? "text-chiffon" : "text-muted hover:text-ink"
                  }`}
                >
                  {country === f.key && (
                    <motion.span layoutId="country-filter" transition={spring} className="absolute inset-0 rounded-lg bg-base" />
                  )}
                  <span className="relative">{f.label}</span>
                </button>
              ))}
            </div>
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={() => setPanel({ id: null, status: tab })}
              className="flex h-11 shrink-0 items-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-chiffon shadow-[0_8px_24px_-12px_rgba(184,17,4,0.8)] transition-colors hover:bg-accent-soft"
            >
              <PlusIcon />
              Add lead
            </motion.button>
          </div>
        </StaggerItem>

        <AnimatePresence>
          {error && (
            <motion.p
              role="alert"
              initial={{ opacity: 0, height: 0, marginTop: 0 }}
              animate={{ opacity: 1, height: "auto", marginTop: 16 }}
              exit={{ opacity: 0, height: 0, marginTop: 0 }}
              className="overflow-hidden rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-chiffon"
            >
              {error}
            </motion.p>
          )}
        </AnimatePresence>

        {/* ---------- Mobile / tablet: status tabs + list ---------- */}
        <StaggerItem className="mt-5 lg:hidden">
          <div className="-mx-5 overflow-x-auto px-5 [scrollbar-width:none]">
            <div className="flex w-max gap-1 rounded-xl border border-line bg-card p-1" role="tablist" aria-label="Lead status">
              {STATUSES.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  role="tab"
                  aria-selected={tab === s.key}
                  onClick={() => setTab(s.key)}
                  className={`relative flex h-10 items-center gap-1.5 rounded-lg px-3.5 text-sm font-medium transition-colors ${
                    tab === s.key ? "text-chiffon" : "text-muted"
                  }`}
                >
                  {tab === s.key && (
                    <motion.span layoutId="status-tab" transition={spring} className="absolute inset-0 rounded-lg bg-base" />
                  )}
                  <span className="relative">{s.label}</span>
                  <span className="relative text-xs tabular-nums text-muted">{byStatus[s.key].length}</span>
                </button>
              ))}
            </div>
          </div>

          <LayoutGroup id="list">
            <div className="mt-4 space-y-2.5">
              <AnimatePresence mode="popLayout" initial={false}>
                {byStatus[tab].map((lead) => (
                  <LeadCard
                    key={lead.id}
                    view="list"
                    lead={lead}
                    today={today}
                    onOpen={() => setPanel({ id: lead.id, status: lead.status })}
                    onMove={(s) => move(lead.id, s)}
                    onContact={(type) => void log(lead.id, type)}
                    onLog={() => setPanel({ id: lead.id, status: lead.status, logOpen: true })}
                    showMove
                  />
                ))}
              </AnimatePresence>
              {byStatus[tab].length === 0 && (
                <EmptyNote>
                  {filtering ? "No matches here." : `No leads in ${statusLabel(tab)} yet.`}
                </EmptyNote>
              )}
            </div>
          </LayoutGroup>
        </StaggerItem>

        {/* ---------- Desktop: board with drag + drop ---------- */}
        <StaggerItem className="mt-5 hidden lg:block">
          <LayoutGroup id="board">
            <div className="grid grid-cols-5 gap-3">
              {STATUSES.map((s) => {
                const items = byStatus[s.key];
                const isOver = overCol === s.key && dragId !== null;
                return (
                  <section
                    key={s.key}
                    aria-label={s.label}
                    onDragOver={(e) => {
                      if (!dragId) return;
                      e.preventDefault();
                      e.dataTransfer.dropEffect = "move";
                      if (overCol !== s.key) setOverCol(s.key);
                    }}
                    onDragLeave={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOverCol(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      const id = e.dataTransfer.getData("text/plain") || dragId;
                      setOverCol(null);
                      setDragId(null);
                      if (id) move(id, s.key);
                    }}
                    className={`flex min-h-[420px] min-w-0 flex-col rounded-2xl border p-2.5 transition-colors ${
                      isOver ? "border-accent/60 bg-accent/[0.06]" : "border-line bg-card"
                    }`}
                  >
                    <header className="flex items-center justify-between px-1.5 pb-3 pt-1">
                      <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                        <span className={`h-2 w-2 rounded-full ${DOT[s.key]}`} />
                        {s.label}
                      </span>
                      <span className="text-xs tabular-nums text-muted">{items.length}</span>
                    </header>
                    <div className="flex flex-1 flex-col gap-2">
                      <AnimatePresence mode="popLayout" initial={false}>
                        {items.map((lead) => (
                          <LeadCard
                            key={lead.id}
                            view="board"
                            lead={lead}
                            today={today}
                            onOpen={() => setPanel({ id: lead.id, status: lead.status })}
                            onMove={(st) => move(lead.id, st)}
                            onContact={(type) => void log(lead.id, type)}
                            onLog={() => setPanel({ id: lead.id, status: lead.status, logOpen: true })}
                            draggable
                            dragging={dragId === lead.id}
                            onDragStart={() => setDragId(lead.id)}
                            onDragEnd={() => {
                              setDragId(null);
                              setOverCol(null);
                            }}
                          />
                        ))}
                      </AnimatePresence>
                      {items.length === 0 && (
                        <div
                          className={`grid flex-1 place-items-center rounded-xl border border-dashed px-2 text-center text-xs transition-colors ${
                            isOver ? "border-accent/50 text-chiffon" : "border-line text-muted/60"
                          }`}
                        >
                          {dragId ? "Drop here" : filtering ? "No matches" : "Empty"}
                        </div>
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          </LayoutGroup>
        </StaggerItem>
      </Stagger>

      <AnimatePresence>
        {panel && (
          <LeadPanel
            key={panel.id ?? "new"}
            lead={panelLead}
            defaultStatus={panel.status}
            today={today}
            logOpen={panel.logOpen ?? false}
            onClose={closePanel}
            onSave={save}
            onDelete={remove}
            onLog={(type, note) => log(panel.id!, type, note)}
            onMove={(s) => panel.id && move(panel.id, s)}
          />
        )}
      </AnimatePresence>
    </>
  );
}

function EmptyNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-2xl border border-dashed border-line px-5 py-10 text-center text-sm text-muted">
      {children}
    </p>
  );
}
