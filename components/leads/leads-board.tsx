"use client";

import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import { useSearchParams } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { Stagger, StaggerItem } from "@/components/motion";
import {
  countryInfo,
  DEFAULT_NICHES,
  DEFAULT_SOURCES,
  LEAD_COLUMNS,
  STATUSES,
  leadValueINR,
  sortLeads,
  statusLabel,
  suggestions,
  type Country,
  type Lead,
  type LeadInput,
  type LeadStatus,
} from "@/lib/leads";
import { isRepeatTap, leadBadge, logActivity, type Activity, type ActivityType } from "@/lib/activity";
import { formatCompactINR, type Rates } from "@/lib/money";
import type { Template } from "@/lib/templates";
import { confetti } from "@/lib/confetti";
import { createClient } from "@/lib/supabase/client";
import { openQuickAdd } from "@/components/quick-add-lead";
import { LeadCard } from "./lead-card";
import { ImportPanel } from "./import-panel";
import { CloseIcon, PlusIcon, SearchIcon, UploadIcon, WhatsAppIcon } from "./lead-icons";
import { LeadPanel } from "./lead-panel";
import { TemplatesPanel } from "./templates-panel";

type Props = {
  userId: string;
  today: string;
  initial: Lead[];
  templates: Template[];
  rates: Rates;
  loadError: boolean;
};

type CountryFilter = "all" | Country;
type Quick = "your-move" | "overdue" | null;
// id null → new lead. focus: jump to the "Log" box / the proposal price.
type PanelState = { id: string | null; status: LeadStatus; focus?: "log" | "proposal" } | null;

const DOT: Record<LeadStatus, string> = {
  new: "bg-muted",
  talking: "bg-chiffon/70",
  demo: "bg-accent-soft",
  proposal: "bg-chiffon",
  won: "bg-chiffon",
  lost: "bg-line",
};

const spring = { type: "spring", stiffness: 420, damping: 34 } as const;
const STATUS_KEYS = STATUSES.map((s) => s.key) as string[];

const chip = (on: boolean) =>
  `flex h-10 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-sm font-medium transition-colors ${
    on ? "border-accent/70 bg-accent/15 text-chiffon" : "border-line bg-card text-muted hover:text-ink"
  }`;

export function LeadsBoard({ userId, today, initial, templates: initialTemplates, rates, loadError }: Props) {
  const supabase = useMemo(() => createClient(), []);

  const [leads, setLeads] = useState<Lead[]>(initial);
  const [templates, setTemplates] = useState<Template[]>(initialTemplates);
  const [country, setCountry] = useState<CountryFilter>("all");
  const [niche, setNiche] = useState("all");
  const [stage, setStage] = useState<"all" | LeadStatus>("all"); // desktop; phone uses the tabs
  const [quick, setQuick] = useState<Quick>(null);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<LeadStatus>("new");
  const [panel, setPanel] = useState<PanelState>(null);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<LeadStatus | null>(null);
  const [error, setError] = useState<string | null>(
    loadError ? "Couldn't load your leads. Refresh to try again." : null,
  );

  // Next.js keeps this page alive (hidden) when you visit another page, so
  // state survives the trip. Things that must still follow the server / URL:

  // 1) Fresh leads + templates from the server each time you come back.
  const [prevInitial, setPrevInitial] = useState({ initial, initialTemplates });
  if (initial !== prevInitial.initial || initialTemplates !== prevInitial.initialTemplates) {
    setPrevInitial({ initial, initialTemplates });
    setLeads(initial);
    setTemplates(initialTemplates);
  }

  // 2) /leads?lead=<id> opens that lead. /leads?stage=proposal and ?filter=overdue|your-move
  //    filter the list (used by links on the Command Center).
  const params = useSearchParams();
  const urlKey = params.toString();
  const [prevUrlKey, setPrevUrlKey] = useState<string | null>(null);
  if (urlKey !== prevUrlKey) {
    setPrevUrlKey(urlKey);
    const leadId = params.get("lead");
    const target = leadId
      ? (initial.find((l) => l.id === leadId) ?? leads.find((l) => l.id === leadId))
      : undefined;
    if (target) {
      setPanel({ id: target.id, status: target.status });
      setTab(target.status);
    }
    const st = params.get("stage");
    if (st && STATUS_KEYS.includes(st)) {
      setStage(st as LeadStatus);
      setTab(st as LeadStatus);
    }
    const f = params.get("filter");
    if (f === "your-move" || f === "overdue") setQuick(f);
  }

  // ---------- suggestions + counts ----------
  const niches = useMemo(() => suggestions(leads.map((l) => l.niche), DEFAULT_NICHES), [leads]);
  const sources = useMemo(() => suggestions(leads.map((l) => l.source), DEFAULT_SOURCES), [leads]);
  // Only niches actually used go in the filter.
  const usedNiches = useMemo(() => suggestions(leads.map((l) => l.niche), []), [leads]);
  // Only countries actually used go in the filter (most leads first).
  const usedCountries = useMemo(() => {
    const counts = new Map<string, number>();
    for (const l of leads) counts.set(l.country, (counts.get(l.country) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([key]) => countryInfo(key));
  }, [leads]);

  // ---------- filtering ----------
  // Everything except the stage → counts per stage and the quick-filter numbers.
  const base = useMemo(() => {
    const q = query.trim().toLowerCase();
    const n = niche.toLowerCase();
    return leads.filter(
      (l) =>
        (country === "all" || l.country === country) &&
        (niche === "all" || (l.niche ?? "").trim().toLowerCase() === n) &&
        (!q ||
          [l.clinic_name, l.doctor_name, l.city, l.niche, l.source, l.phone, l.email, l.notes, l.lost_reason]
            .some((v) => v?.toLowerCase().includes(q))),
    );
  }, [leads, country, niche, query]);

  const quickCounts = useMemo(() => {
    let me = 0;
    let overdue = 0;
    for (const l of base) {
      const b = leadBadge(l, today);
      if (b === "your-move") me++;
      if (b === "overdue") overdue++;
    }
    return { "your-move": me, overdue };
  }, [base, today]);

  const visible = useMemo(
    () => base.filter((l) => !quick || leadBadge(l, today) === quick).sort(sortLeads),
    [base, quick, today],
  );

  const byStatus = useMemo(() => {
    const map = Object.fromEntries(STATUSES.map((s) => [s.key, [] as Lead[]])) as Record<LeadStatus, Lead[]>;
    for (const l of visible) map[l.status].push(l);
    return map;
  }, [visible]);

  // ₹ value per stage (proposal price, else deal estimate), all in INR.
  const valueByStatus = useMemo(() => {
    const map = Object.fromEntries(STATUSES.map((s) => [s.key, 0])) as Record<LeadStatus, number>;
    for (const l of visible) map[l.status] += leadValueINR(l, rates);
    return map;
  }, [visible, rates]);

  // ---------- saving ----------
  async function move(id: string, status: LeadStatus, extra: Partial<Lead> = {}) {
    const before = leads.find((l) => l.id === id);
    if (!before || before.status === status) return;
    // Proposal sent → logged (sets the date + next follow-up). No price yet → ask for it.
    if (status === "proposal") {
      const res = await log(id, "proposal_sent", null, false);
      if (res.activity && before.quote_amount == null) setPanel({ id, status, focus: "proposal" });
      return;
    }
    setError(null);
    const patch = { status, ...extra };
    if (status === "won") confetti();
    setLeads((ls) => ls.map((l) => (l.id === id ? { ...l, ...patch } : l)));
    const { error } = await supabase.from("leads").update(patch).eq("id", id);
    if (error) {
      setLeads((ls) => ls.map((l) => (l.id === id ? before : l)));
      setError(`Couldn't move ${before.clinic_name} — check your connection.`);
    }
  }

  // WhatsApp / Call / Email tapped, a template sent, "They replied", or something logged by hand.
  // dedupe → the same button tapped twice within 5 min only counts once.
  async function log(
    id: string,
    type: ActivityType,
    note: string | null = null,
    dedupe = !note,
  ): Promise<{ activity: Activity | null; error: string | null }> {
    const before = leads.find((l) => l.id === id);
    if (!before) return { activity: null, error: null };
    if (dedupe && isRepeatTap(before, type)) return { activity: null, error: null };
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
      const before = leads.find((l) => l.id === panel.id);
      const { data, error } = await supabase
        .from("leads")
        .update(input)
        .eq("id", panel.id)
        .select(LEAD_COLUMNS)
        .single();
      if (error || !data) return "Couldn't save — check your connection.";
      let saved = data as Lead;
      // Moved to Proposal from the form → log it on the timeline too (keeps the date typed in the form).
      if (before && before.status !== "proposal" && saved.status === "proposal") {
        const res = await logActivity(supabase, saved, "proposal_sent", null);
        if (!("error" in res)) {
          saved = res.lead;
          if (input.quote_sent_at && input.quote_sent_at !== saved.quote_sent_at) {
            await supabase.from("leads").update({ quote_sent_at: input.quote_sent_at }).eq("id", saved.id);
            saved = { ...saved, quote_sent_at: input.quote_sent_at };
          }
        }
      }
      setLeads((ls) => ls.map((l) => (l.id === panel.id ? saved : l)));
      if (before && before.status !== "won" && saved.status === "won") confetti();
    } else {
      const { data, error } = await supabase
        .from("leads")
        .insert({ user_id: userId, ...input })
        .select(LEAD_COLUMNS)
        .single();
      if (error || !data) return "Couldn't add the lead — check your connection.";
      setLeads((ls) => [data as Lead, ...ls]);
      if (input.status === "won") confetti();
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
  const closeTemplates = useCallback(() => setTemplatesOpen(false), []);
  const closeImport = useCallback(() => setImportOpen(false), []);
  // Imported leads go straight onto the board (New).
  const addImported = useCallback((added: Lead[]) => {
    setLeads((ls) => [...added, ...ls.filter((l) => !added.some((a) => a.id === l.id))]);
    setTab("new");
  }, []);

  function clearFilters() {
    setCountry("all");
    setNiche("all");
    setStage("all");
    setQuick(null);
    setQuery("");
    if (window.location.search) window.history.replaceState(null, "", "/leads");
  }

  const panelLead = panel?.id ? (leads.find((l) => l.id === panel.id) ?? null) : null;
  const filtering = query.trim() !== "" || country !== "all" || niche !== "all" || quick !== null;

  const cardProps = (lead: Lead) => ({
    lead,
    today,
    templates,
    rates,
    onOpen: () => setPanel({ id: lead.id, status: lead.status }),
    onMove: (s: LeadStatus, extra?: Partial<Lead>) => void move(lead.id, s, extra),
    onContact: (type: ActivityType, note?: string) => void log(lead.id, type, note ?? null, true),
    onLog: () => setPanel({ id: lead.id, status: lead.status, focus: "log" }),
  });

  return (
    <>
      <Stagger>
        {/* ---------- Search + actions ---------- */}
        <StaggerItem className="flex gap-2 sm:gap-3">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search leads</span>
            <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, niche, city, phone…"
              className="h-11 w-full rounded-xl border border-line bg-card pl-10 pr-4 text-[15px] text-ink outline-none transition placeholder:text-muted/50 focus:border-accent focus:ring-4 focus:ring-accent/15"
            />
          </label>
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={() => setTemplatesOpen(true)}
            aria-label="Message templates"
            title="Message templates"
            className="flex h-11 shrink-0 items-center gap-2 rounded-xl border border-line bg-card px-3 text-sm font-medium text-muted transition-colors hover:text-ink sm:px-4"
          >
            <WhatsAppIcon />
            <span className="hidden sm:inline">Templates</span>
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={() => setImportOpen(true)}
            aria-label="Import leads from CSV"
            title="Import leads from CSV"
            className="flex h-11 shrink-0 items-center gap-2 rounded-xl border border-line bg-card px-3 text-sm font-medium text-muted transition-colors hover:text-ink sm:px-4"
          >
            <UploadIcon />
            <span className="hidden sm:inline">Import</span>
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={() => setPanel({ id: null, status: stage === "all" ? tab : stage })}
            className="flex h-11 shrink-0 items-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-chiffon shadow-[0_8px_24px_-12px_rgba(184,17,4,0.8)] transition-colors hover:bg-accent-soft"
          >
            <PlusIcon />
            <span className="hidden min-[380px]:inline">Add lead</span>
          </motion.button>
        </StaggerItem>

        {/* ---------- Filters (one swipeable row on phones) ---------- */}
        <StaggerItem className="-mx-5 mt-3 overflow-x-auto px-5 [scrollbar-width:none] md:mx-0 md:px-0">
          <div className="flex w-max gap-2 md:w-auto md:flex-wrap">
            {usedCountries.length > 1 && (
            <div className="flex h-10 shrink-0 rounded-xl border border-line bg-card p-1" role="group" aria-label="Country">
              {[{ key: "all", flag: "", label: "All" }, ...usedCountries].map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setCountry(c.key)}
                  aria-pressed={country === c.key}
                  title={c.label}
                  className={`relative rounded-lg px-2.5 text-sm font-medium transition-colors ${
                    country === c.key ? "text-chiffon" : "text-muted hover:text-ink"
                  }`}
                >
                  {country === c.key && (
                    <motion.span layoutId="country-filter" transition={spring} className="absolute inset-0 rounded-lg bg-base" />
                  )}
                  <span className="relative">{c.flag || c.label}</span>
                </button>
              ))}
            </div>
            )}

            {usedNiches.length > 0 && (
              <label className="shrink-0">
                <span className="sr-only">Niche</span>
                <select
                  value={niche}
                  onChange={(e) => setNiche(e.target.value)}
                  className={`${chip(niche !== "all")} max-w-44 appearance-none pr-3 outline-none [color-scheme:dark]`}
                >
                  <option value="all">All niches</option>
                  {usedNiches.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="hidden shrink-0 lg:block">
              <span className="sr-only">Stage</span>
              <select
                value={stage}
                onChange={(e) => {
                  const v = e.target.value as "all" | LeadStatus;
                  setStage(v);
                  if (v !== "all") setTab(v);
                }}
                className={`${chip(stage !== "all")} appearance-none pr-3 outline-none [color-scheme:dark]`}
              >
                <option value="all">All stages</option>
                {STATUSES.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>

            {(["your-move", "overdue"] as const).map((q) => (
              <motion.button
                key={q}
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => setQuick((v) => (v === q ? null : q))}
                aria-pressed={quick === q}
                className={chip(quick === q)}
              >
                {q === "your-move" ? "Your move" : "Overdue"}
                <span className={`text-xs tabular-nums ${quickCounts[q] && q === "overdue" ? "text-accent-soft" : "text-muted"}`}>
                  {quickCounts[q]}
                </span>
              </motion.button>
            ))}

            {(filtering || stage !== "all") && (
              <button type="button" onClick={clearFilters} className="flex h-10 shrink-0 items-center gap-1 px-2 text-sm text-muted hover:text-ink">
                <CloseIcon className="h-3.5 w-3.5" />
                Clear
              </button>
            )}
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

        {/* ---------- First run: no leads at all ---------- */}
        {leads.length === 0 && !loadError && (
          <StaggerItem className="mt-5">
            <div className="rounded-2xl border border-dashed border-line bg-card/60 px-5 py-8 text-center">
              <p className="text-base font-semibold text-ink">No leads yet</p>
              <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted">
                Add your first one in 10 seconds — name, phone, country, niche. Its first message shows up in Today&apos;s Moves.
              </p>
              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={openQuickAdd}
                className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-chiffon transition-colors hover:bg-accent-soft"
              >
                <PlusIcon />
                Quick add lead
              </motion.button>
            </div>
          </StaggerItem>
        )}

        {/* ---------- Mobile / tablet: status tabs + list ---------- */}
        <StaggerItem className="mt-4 lg:hidden">
          <div className="-mx-5 overflow-x-auto px-5 [scrollbar-width:none]">
            <div className="flex w-max gap-1 rounded-xl border border-line bg-card p-1" role="tablist" aria-label="Lead stage">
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
                  <span className="relative">{s.short}</span>
                  <span className="relative text-xs tabular-nums text-muted">{byStatus[s.key].length}</span>
                </button>
              ))}
            </div>
          </div>

          {valueByStatus[tab] > 0 && (
            <p className="mt-3 text-xs text-muted">
              {statusLabel(tab)} · <span className="tabular-nums text-chiffon/90">{formatCompactINR(valueByStatus[tab])}</span>
            </p>
          )}

          <LayoutGroup id="list">
            <div className="mt-3 space-y-2.5">
              <AnimatePresence mode="popLayout" initial={false}>
                {byStatus[tab].map((lead) => (
                  <LeadCard key={lead.id} view="list" {...cardProps(lead)} showMove />
                ))}
              </AnimatePresence>
              {byStatus[tab].length === 0 && leads.length > 0 && (
                <EmptyNote>
                  {filtering ? "No matches here." : `No leads in ${statusLabel(tab)} yet.`}
                </EmptyNote>
              )}
            </div>
          </LayoutGroup>
        </StaggerItem>

        {/* ---------- Desktop: board with drag + drop ---------- */}
        <StaggerItem className="mt-5 hidden lg:block">
          {stage !== "all" ? (
            // One stage picked → a roomy grid instead of a lone narrow column.
            <section aria-label={statusLabel(stage)}>
              <header className="mb-3 flex items-center gap-2 text-sm">
                <span className={`h-2 w-2 rounded-full ${DOT[stage]}`} />
                <span className="font-semibold text-ink">{statusLabel(stage)}</span>
                <span className="tabular-nums text-muted">
                  {byStatus[stage].length}
                  {valueByStatus[stage] > 0 && ` · ${formatCompactINR(valueByStatus[stage])}`}
                </span>
              </header>
              <LayoutGroup id="stage-grid">
                <div className="grid grid-cols-3 gap-3">
                  <AnimatePresence mode="popLayout" initial={false}>
                    {byStatus[stage].map((lead) => (
                      <LeadCard key={lead.id} view="board" {...cardProps(lead)} showMove />
                    ))}
                  </AnimatePresence>
                </div>
              </LayoutGroup>
              {byStatus[stage].length === 0 && (
                <EmptyNote>{filtering ? "No matches here." : `No leads in ${statusLabel(stage)} yet.`}</EmptyNote>
              )}
            </section>
          ) : (
            <LayoutGroup id="board">
              <div className="grid grid-cols-6 gap-2">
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
                        if (id) void move(id, s.key);
                      }}
                      className={`flex min-h-[420px] min-w-0 flex-col rounded-2xl border p-2 transition-colors ${
                        isOver ? "border-accent/60 bg-accent/[0.06]" : "border-line bg-card"
                      }`}
                    >
                      <header className="px-1.5 pb-3 pt-1">
                        <span className="flex items-center justify-between gap-1">
                          <span className="flex min-w-0 items-center gap-2 text-sm font-semibold text-ink">
                            <span className={`h-2 w-2 shrink-0 rounded-full ${DOT[s.key]}`} />
                            <span className="truncate">{s.short}</span>
                          </span>
                          <span className="text-xs tabular-nums text-muted">{items.length}</span>
                        </span>
                        <span className="mt-0.5 block h-4 pl-4 text-[11px] tabular-nums text-muted/80">
                          {valueByStatus[s.key] > 0 ? formatCompactINR(valueByStatus[s.key]) : ""}
                        </span>
                      </header>
                      <div className="flex flex-1 flex-col gap-2">
                        <AnimatePresence mode="popLayout" initial={false}>
                          {items.map((lead) => (
                            <LeadCard
                              key={lead.id}
                              view="board"
                              {...cardProps(lead)}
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
          )}
        </StaggerItem>
      </Stagger>

      <AnimatePresence>
        {panel && (
          <LeadPanel
            key={panel.id ?? "new"}
            lead={panelLead}
            defaultStatus={panel.status}
            today={today}
            focus={panel.focus}
            onClose={closePanel}
            onSave={save}
            onDelete={remove}
            onLog={(type, note) => log(panel.id!, type, note)}
            onSendTemplate={(type, note) => log(panel.id!, type, note, true)}
            onMove={(s, extra) => panel.id && void move(panel.id, s, extra)}
            templates={templates}
            onManageTemplates={() => setTemplatesOpen(true)}
            niches={niches}
            sources={sources}
            rates={rates}
          />
        )}
        {templatesOpen && (
          <TemplatesPanel
            key="templates"
            userId={userId}
            templates={templates}
            onChange={setTemplates}
            onClose={closeTemplates}
          />
        )}
        {importOpen && (
          <ImportPanel
            key="import"
            existing={leads}
            today={today}
            rates={rates}
            onImported={addImported}
            onClose={closeImport}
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
