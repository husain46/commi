"use client";

import { AnimatePresence, motion } from "framer-motion";
import { openQuickAdd } from "@/components/quick-add-lead";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { LeadBadgeChip } from "@/components/leads/lead-badge";
import { MailIcon, PhoneIcon, WhatsAppIcon } from "@/components/leads/lead-icons";
import { useNow } from "@/components/schedule/use-now";
import {
  activityLabel,
  followUpCountLabel,
  isRepeatTap,
  lastContactLabel,
  leadBadge,
  logActivity,
  type ActivityType,
} from "@/lib/activity";
import { TIMEZONE } from "@/lib/config";
import { daysBetween } from "@/lib/date";
import { MESSAGE_TYPES, OUTREACH_TYPES, isDue, sortMoves, startOfDayISO } from "@/lib/home";
import { countryInfo, mailLink, statusLabel, telLink, whatsappLink, type Lead } from "@/lib/leads";
import { createClient } from "@/lib/supabase/client";
import { PACE_START, RINGS, dayProgress, expectedByNow, isHit, type RingKey, type RingTargets } from "@/lib/targets";
import { pickTemplate, templateLink, type Template } from "@/lib/templates";
import { formatTime } from "@/lib/deen";
import { Ring } from "./animated";
import type { Extras, FeedItem } from "./load-home";

type Props = {
  userId: string;
  today: string;
  targets: RingTargets;
  streaks: RingTargets;
  targetsUpgraded: boolean;
  feed: FeedItem[];
  prior: string[];
  newLeadIds: string[];
  extras: Extras;
  moves: Lead[];
  templates: Template[];
  loadError: boolean;
};

const SHOW_FIRST = 6;
const FEED_FIRST = 6;

export function ActionBoard({
  userId,
  today,
  targets,
  streaks,
  targetsUpgraded,
  feed: initialFeed,
  prior: initialPrior,
  newLeadIds: initialNewLeads,
  extras: initialExtras,
  moves,
  templates,
  loadError,
}: Props) {
  const supabase = useMemo(() => createClient(), []);
  const [leads, setLeads] = useState<Lead[]>(moves);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [feed, setFeed] = useState<FeedItem[]>(initialFeed);
  const [prior, setPrior] = useState<Set<string>>(() => new Set(initialPrior));
  const [newLeads, setNewLeads] = useState<Set<string>>(() => new Set(initialNewLeads));
  const [extras, setExtras] = useState<Extras>(initialExtras);
  const [showAll, setShowAll] = useState(false);
  const [live, setLive] = useState(false);
  const [error, setError] = useState<string | null>(loadError ? "Couldn't load your leads. Refresh to try again." : null);

  // Fresh server data (after a refresh / coming back to the page) replaces local state.
  const [prev, setPrev] = useState({ moves, initialFeed, initialExtras });
  if (prev.moves !== moves || prev.initialFeed !== initialFeed || prev.initialExtras !== initialExtras) {
    setPrev({ moves, initialFeed, initialExtras });
    setLeads(moves);
    setFeed(initialFeed);
    setPrior(new Set(initialPrior));
    setNewLeads(new Set(initialNewLeads));
    setExtras(initialExtras);
    setDone(new Set());
  }

  const list = sortMoves(leads.filter((l) => !done.has(l.id) && isDue(l, today)));
  const visible = showAll ? list : list.slice(0, SHOW_FIRST);

  // ---------- live: activities + new leads from any device (Supabase Realtime) ----------
  const dayStartMs = useMemo(() => new Date(startOfDayISO(today)).getTime(), [today]);
  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`home-live-${userId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "activities", filter: `user_id=eq.${userId}` },
        (payload) => {
          const row = payload.new as Omit<FeedItem, "lead_name">;
          if (new Date(row.created_at).getTime() < dayStartMs) return;
          let known = false;
          setFeed((f) => {
            if (f.some((x) => x.id === row.id)) {
              known = true;
              return f;
            }
            // Logged on this device a moment ago → swap the placeholder for the real row.
            const temp = f.findIndex((x) => x.id.startsWith("temp-") && x.lead_id === row.lead_id && x.type === row.type);
            if (temp >= 0) {
              known = true;
              return f.map((x, i) => (i === temp ? { ...x, id: row.id, created_at: row.created_at } : x));
            }
            return [{ ...row, lead_name: f.find((x) => x.lead_id === row.lead_id)?.lead_name ?? null }, ...f];
          });
          if (known) return;
          // From another device: fill in the name + whether it's a follow-up.
          void (async () => {
            const [lead, before] = await Promise.all([
              supabase.from("leads").select("clinic_name").eq("id", row.lead_id).maybeSingle(),
              supabase
                .from("activities")
                .select("id")
                .eq("lead_id", row.lead_id)
                .lt("created_at", new Date(dayStartMs).toISOString())
                .limit(1),
            ]);
            const name = (lead.data?.clinic_name as string | undefined) ?? null;
            if (name) setFeed((f) => f.map((x) => (x.lead_id === row.lead_id && !x.lead_name ? { ...x, lead_name: name } : x)));
            if ((before.data ?? []).length) setPrior((p) => (p.has(row.lead_id) ? p : new Set(p).add(row.lead_id)));
          })();
        },
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "leads", filter: `user_id=eq.${userId}` },
        (payload) => {
          const row = payload.new as { id: string; created_at: string };
          if (new Date(row.created_at).getTime() < dayStartMs) return;
          setNewLeads((s) => (s.has(row.id) ? s : new Set(s).add(row.id)));
        },
      )
      .subscribe((status) => setLive(status === "SUBSCRIBED"));
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [supabase, userId, dayStartMs]);

  // ---------- one-tap contact ----------
  const tempId = useRef(0);
  async function contact(lead: Lead, type: ActivityType, note?: string) {
    if (isRepeatTap(lead, type)) return;
    const id = `temp-${++tempId.current}`;
    setError(null);
    setDone((d) => new Set(d).add(lead.id));
    setFeed((f) => [
      { id, lead_id: lead.id, type, note: note ?? null, created_at: new Date().toISOString(), lead_name: lead.clinic_name },
      ...f,
    ]);
    if (lead.last_contacted_at && new Date(lead.last_contacted_at).getTime() < dayStartMs) {
      setPrior((p) => new Set(p).add(lead.id));
    }
    const res = await logActivity(supabase, lead, type, note ?? null);
    if ("error" in res) {
      setFeed((f) => f.filter((x) => x.id !== id));
      setDone((d) => {
        const n = new Set(d);
        n.delete(lead.id);
        return n;
      });
      setError(res.error);
      return;
    }
    const real = res.activity;
    setFeed((f) =>
      f.some((x) => x.id === real.id)
        ? f.filter((x) => x.id !== id)
        : f.map((x) => (x.id === id ? { ...x, id: real.id, created_at: real.created_at } : x)),
    );
    setLeads((ls) => ls.map((l) => (l.id === lead.id ? res.lead : l)));
  }

  // ---------- manual extras (logged outside the app) ----------
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(initialExtras);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  function changeExtra(key: keyof Extras, delta: number) {
    const value = Math.max(0, extras[key] + delta);
    if (value === extras[key]) return;
    const next = { ...extras, [key]: value };
    latest.current = next;
    setExtras(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const snapshot = latest.current;
      queue.current = queue.current.then(async () => {
        const { error } = await supabase
          .from("daily_work")
          .upsert({ user_id: userId, date: today, ...snapshot }, { onConflict: "user_id,date" });
        if (error) setError("Couldn't save — check your connection.");
      });
    }, 400);
  }

  // ---------- today's numbers, worked out from the live activity list ----------
  const followUpIds = new Set(feed.filter((a) => OUTREACH_TYPES.includes(a.type) && prior.has(a.lead_id)).map((a) => a.lead_id));
  const values: RingTargets = {
    messages: feed.filter((a) => MESSAGE_TYPES.includes(a.type)).length + extras.whatsapps + extras.emails,
    calls: feed.filter((a) => a.type === "call").length + extras.calls,
    follow_ups: followUpIds.size,
    new_leads: newLeads.size,
  };

  return (
    <div className="space-y-5">
      <TargetsCard
        today={today}
        values={values}
        targets={targets}
        streaks={streaks}
        stillDue={list.length}
        upgraded={targetsUpgraded}
        extras={extras}
        onExtra={changeExtra}
      />

      <section className="rounded-2xl border border-line bg-card p-5 md:p-6">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-semibold tracking-tight text-ink">Today&apos;s Moves</h2>
          <span className="text-sm tabular-nums text-muted">
            {list.length > 0 ? `${list.length} to do` : ""}
            {done.size > 0 && <span className="text-chiffon">{list.length > 0 ? " · " : ""}{done.size} done</span>}
          </span>
        </div>

        {list.length === 0 ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted">
              {done.size > 0 ? "All moves done. Go find new leads 🚀" : "Nothing due. Add new leads or message a cold one below."}
            </p>
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={openQuickAdd}
              className="h-10 shrink-0 rounded-xl border border-line px-4 text-sm font-medium text-chiffon transition-colors hover:border-accent/60"
            >
              + Add lead
            </motion.button>
          </motion.div>
        ) : (
          <ul className="mt-4 space-y-2">
            <AnimatePresence initial={false}>
              {visible.map((lead) => (
                <motion.li
                  key={lead.id}
                  layout
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, x: 40, height: 0, transition: { duration: 0.25 } }}
                  className="overflow-hidden"
                >
                  <MoveRow lead={lead} today={today} templates={templates} onContact={(t, n) => contact(lead, t, n)} />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}

        {list.length > SHOW_FIRST && (
          <button
            type="button"
            onClick={() => setShowAll((s) => !s)}
            className="mt-3 h-10 w-full rounded-xl border border-line text-sm font-medium text-muted transition-colors hover:text-ink"
          >
            {showAll ? "Show less" : `Show all ${list.length}`}
          </button>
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

      <ActivityFeed feed={feed} prior={prior} live={live} />
    </div>
  );
}

// ---------- Today's targets ----------

const EXTRA_ROWS: { key: keyof Extras; label: string }[] = [
  { key: "whatsapps", label: "WhatsApps" },
  { key: "calls", label: "Calls" },
  { key: "emails", label: "Emails" },
];

function TargetsCard({
  today,
  values,
  targets,
  streaks,
  stillDue,
  upgraded,
  extras,
  onExtra,
}: {
  today: string;
  values: RingTargets;
  targets: RingTargets;
  streaks: RingTargets;
  stillDue: number;
  upgraded: boolean;
  extras: Extras;
  onExtra: (key: keyof Extras, delta: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const now = useNow(60_000);
  const progress = now === null ? null : dayProgress(now, today);
  const rings = upgraded ? RINGS : RINGS.filter((r) => r.key === "messages" || r.key === "calls" || r.key === "follow_ups");

  return (
    <section className="rounded-2xl border border-line bg-card p-5 md:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight text-ink">Today&apos;s targets</h2>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="text-xs font-medium text-muted transition-colors hover:text-ink"
        >
          {open ? "Done" : "+ Add extra"}
        </button>
      </div>

      <div className={`mt-5 grid gap-x-2 gap-y-5 ${rings.length === 4 ? "grid-cols-2" : "grid-cols-3"}`}>
        {rings.map(({ key, label }) => (
          <div key={key} className="flex min-w-0 flex-col items-center">
            <Ring value={values[key]} max={targets[key]} label={label} />
            <Pace
              ringKey={key}
              value={values[key]}
              target={targets[key]}
              progress={progress}
              streak={streaks[key] + (isHit(values[key], targets[key]) ? 1 : 0)}
              stillDue={key === "follow_ups" ? stillDue : 0}
            />
          </div>
        ))}
      </div>
      <p className="mt-4 text-center text-[11px] text-muted/80">
        Counted live from what you log on leads. Pace = share of your day ({formatTime(PACE_START)} on).
        {!upgraded && " Run migration 008 for New leads + per-day targets."}
      </p>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="mt-4 rounded-xl border border-line bg-base/60 p-3">
              <p className="px-1 text-xs text-muted">Sent outside the app? Add them here.</p>
              <ul className="mt-2 space-y-1.5">
                {EXTRA_ROWS.map(({ key, label }) => (
                  <li key={key} className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate px-1 text-sm text-ink">{label}</span>
                    <Step label={`One less extra ${label}`} onClick={() => onExtra(key, -1)} disabled={extras[key] === 0}>
                      −
                    </Step>
                    <span className="w-7 text-center text-sm font-semibold tabular-nums text-ink">{extras[key]}</span>
                    <Step label={`One more extra ${label}`} onClick={() => onExtra(key, 1)} primary>
                      +
                    </Step>
                  </li>
                ))}
              </ul>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

// "By now you should be at 15 — you're at 18, ahead" + streak, under each ring.
function Pace({
  ringKey,
  value,
  target,
  progress,
  streak,
  stillDue,
}: {
  ringKey: RingKey;
  value: number;
  target: number;
  progress: number | null;
  streak: number;
  stillDue: number;
}) {
  const hit = isHit(value, target);
  let line1: string | null = null;
  let line2: React.ReactNode = null;
  if (target <= 0) {
    line2 = <span className="text-muted">Day off</span>;
  } else if (hit) {
    line2 = <span className="font-medium text-hit">Target hit ✓</span>;
  } else if (progress !== null) {
    if (progress <= 0) {
      line2 = <span className="text-muted">Pace starts {formatTime(PACE_START)}</span>;
    } else {
      const should = expectedByNow(target, progress);
      const diff = value - should;
      line1 = `By now you should be at ${should}`;
      line2 =
        diff > 0 ? (
          <span className="font-medium text-chiffon">You&apos;re at {value}, ahead by {diff}</span>
        ) : diff === 0 ? (
          <span className="font-medium text-chiffon">You&apos;re at {value}, on pace</span>
        ) : (
          <span className="font-medium text-accent-soft">You&apos;re at {value}, behind by {-diff}</span>
        );
    }
  }

  return (
    <div className="mt-2 min-h-[44px] w-full text-center text-[11px] leading-snug">
      {line1 && <p className="text-muted">{line1}</p>}
      {line2 && (
        <motion.p key={`${ringKey}-${hit}`} initial={{ opacity: 0, y: 3 }} animate={{ opacity: 1, y: 0 }} className="tabular-nums">
          {line2}
        </motion.p>
      )}
      {streak > 0 && (
        <p className="mt-0.5 font-medium text-hit/90">
          🔥 {streak} day{streak === 1 ? "" : "s"} in a row
        </p>
      )}
      {stillDue > 0 && !hit && <p className="mt-0.5 text-muted/80">{stillDue} still due</p>}
    </div>
  );
}

// ---------- Today's activity (live) ----------

function clock(iso: string) {
  return new Intl.DateTimeFormat("en-IN", { timeZone: TIMEZONE, hour: "numeric", minute: "2-digit" }).format(new Date(iso));
}

function ActivityFeed({ feed, prior, live }: { feed: FeedItem[]; prior: Set<string>; live: boolean }) {
  const [all, setAll] = useState(false);
  const shown = all ? feed : feed.slice(0, FEED_FIRST);
  return (
    <section className="rounded-2xl border border-line bg-card p-5 md:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight text-ink">Today&apos;s activity</h2>
        <span className="flex items-center gap-1.5 text-[11px] text-muted">
          <span
            aria-hidden
            className={`h-1.5 w-1.5 rounded-full ${live ? "bg-hit shadow-[0_0_8px_rgba(74,222,128,0.8)]" : "bg-line"}`}
          />
          {live ? "Live" : "Connecting…"}
        </span>
      </div>
      {feed.length === 0 ? (
        <p className="mt-3 text-sm text-muted">Nothing logged yet today. Every WhatsApp, call and email shows up here.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line/70">
          <AnimatePresence initial={false}>
            {shown.map((a) => (
              <motion.li
                key={a.id.startsWith("temp-") ? `${a.lead_id}-${a.type}-${a.created_at}` : a.id}
                layout
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="flex items-center gap-3 py-2.5"
              >
                <span className="w-16 shrink-0 text-xs tabular-nums text-muted">{clock(a.created_at)}</span>
                <Link href={`/leads?lead=${a.lead_id}`} className="min-w-0 flex-1 truncate text-sm text-ink hover:text-chiffon">
                  {a.lead_name ?? "Lead"}
                </Link>
                <span className="shrink-0 text-xs text-muted">
                  {activityLabel(a.type)}
                  {OUTREACH_TYPES.includes(a.type) && prior.has(a.lead_id) && (
                    <span className="ml-1 rounded-full bg-chiffon/10 px-1.5 py-0.5 text-[10px] text-chiffon">Follow-up</span>
                  )}
                </span>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
      {feed.length > FEED_FIRST && (
        <button
          type="button"
          onClick={() => setAll((v) => !v)}
          className="mt-2 h-10 w-full rounded-xl border border-line text-sm font-medium text-muted transition-colors hover:text-ink"
        >
          {all ? "Show less" : `Show all ${feed.length}`}
        </button>
      )}
    </section>
  );
}

function Step({
  children,
  label,
  onClick,
  disabled,
  primary,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  primary?: boolean;
}) {
  return (
    <motion.button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      whileTap={{ scale: 0.88 }}
      className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg border text-lg leading-none transition-colors disabled:opacity-30 ${
        primary ? "border-accent bg-accent text-chiffon hover:bg-accent-soft" : "border-line bg-card text-ink hover:bg-card-hover"
      }`}
    >
      {children}
    </motion.button>
  );
}

// ---------- one lead in Today's Moves ----------

function MoveRow({
  lead,
  today,
  templates,
  onContact,
}: {
  lead: Lead;
  today: string;
  templates: Template[];
  onContact: (type: ActivityType, note?: string) => void;
}) {
  const badge = leadBadge(lead, today);
  const overdue = lead.next_follow_up ? daysBetween(lead.next_follow_up, today) : 0;
  const meta = [lead.doctor_name, lead.niche, lead.city, statusLabel(lead.status)].filter(Boolean).join(" · ");
  const contact = [lastContactLabel(lead), followUpCountLabel(lead)].filter(Boolean).join(" · ");
  const flag = countryInfo(lead.country);

  const tpl = (channel: "whatsapp" | "email") => {
    const t = pickTemplate(templates, lead, channel);
    const link = t ? templateLink(t, lead) : null;
    return link ? { ...link, name: t!.name } : null;
  };
  const wa = lead.phone ? tpl("whatsapp") : null;
  const mail = lead.email ? tpl("email") : null;

  return (
    <div className="rounded-xl border border-line bg-base/40">
      <Link href={`/leads?lead=${lead.id}`} className="block px-4 pb-2 pt-3">
        <span className="flex items-start justify-between gap-3">
          <span className="min-w-0 truncate text-[15px] font-medium text-ink">
            <span className="mr-1.5" aria-label={flag.label}>
              {flag.flag}
            </span>
            {lead.clinic_name}
          </span>
          {badge === "your-move" ? (
            <LeadBadgeChip badge="your-move" />
          ) : overdue > 0 ? (
            <LeadBadgeChip badge="overdue" detail={`${overdue}d`} />
          ) : (
            <span className="shrink-0 rounded-full bg-chiffon/10 px-2 py-0.5 text-[11px] font-medium text-chiffon">Today</span>
          )}
        </span>
        {meta && <span className="mt-0.5 block truncate text-xs text-muted">{meta}</span>}
        <span className="mt-0.5 block truncate text-[11px] text-muted/70">
          {contact ? `Last: ${contact}` : "Not contacted yet"}
        </span>
      </Link>

      {(lead.phone || lead.email) && (
        <div className="flex gap-1.5 px-2 pb-2">
          {lead.phone && (
            <Action
              href={wa?.href ?? whatsappLink(lead.phone, lead.country)}
              external
              label={wa ? `WhatsApp ${lead.clinic_name}: ${wa.name}` : `WhatsApp ${lead.clinic_name}`}
              onClick={() => onContact("whatsapp", wa?.note)}
              primary
              ready={Boolean(wa)}
            >
              <WhatsAppIcon />
              WhatsApp
            </Action>
          )}
          {lead.phone && (
            <Action href={telLink(lead.phone, lead.country)} label={`Call ${lead.clinic_name}`} onClick={() => onContact("call")}>
              <PhoneIcon />
              Call
            </Action>
          )}
          {lead.email && (
            <Action
              href={mail?.href ?? mailLink(lead.email)}
              label={mail ? `Email ${lead.clinic_name}: ${mail.name}` : `Email ${lead.clinic_name}`}
              onClick={() => onContact("email", mail?.note)}
              primary={!lead.phone}
              ready={Boolean(mail)}
            >
              <MailIcon />
              Email
            </Action>
          )}
        </div>
      )}
    </div>
  );
}

function Action({
  href,
  label,
  onClick,
  external,
  primary,
  ready,
  children,
}: {
  href: string;
  label: string;
  onClick: () => void;
  external?: boolean;
  primary?: boolean;
  ready?: boolean; // a template is filled in → small dot
  children: React.ReactNode;
}) {
  return (
    <motion.a
      href={href}
      onClick={onClick}
      aria-label={label}
      title={label}
      whileTap={{ scale: 0.94 }}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className={`relative flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg text-[13px] font-medium transition-colors ${
        primary ? "bg-accent text-chiffon hover:bg-accent-soft" : "border border-line text-ink hover:bg-card-hover"
      }`}
    >
      {children}
      {ready && <span aria-hidden className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-chiffon/80" />}
    </motion.a>
  );
}
