"use client";

import { AnimatePresence, motion } from "framer-motion";
import { openQuickAdd } from "@/components/quick-add-lead";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { LeadBadgeChip } from "@/components/leads/lead-badge";
import { MailIcon, PhoneIcon, WhatsAppIcon } from "@/components/leads/lead-icons";
import {
  followUpCountLabel,
  isRepeatTap,
  lastContactLabel,
  leadBadge,
  logActivity,
  type ActivityType,
} from "@/lib/activity";
import { daysBetween } from "@/lib/date";
import { MESSAGE_TYPES, isDue, sortMoves } from "@/lib/home";
import { countryInfo, mailLink, statusLabel, telLink, whatsappLink, type Lead } from "@/lib/leads";
import { createClient } from "@/lib/supabase/client";
import { pickTemplate, templateLink, type Template } from "@/lib/templates";
import { Ring } from "./animated";
import type { Extras } from "./load-home";

type Props = {
  userId: string;
  today: string;
  targets: { messages: number; calls: number };
  logged: { messages: number; calls: number; cleared: number };
  extras: Extras;
  moves: Lead[];
  templates: Template[];
  loadError: boolean;
};

const SHOW_FIRST = 6;

export function ActionBoard({ userId, today, targets, logged, extras: initialExtras, moves, templates, loadError }: Props) {
  const supabase = useMemo(() => createClient(), []);
  const [leads, setLeads] = useState<Lead[]>(moves);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [counts, setCounts] = useState(logged);
  const [extras, setExtras] = useState<Extras>(initialExtras);
  const [showAll, setShowAll] = useState(false);
  const [error, setError] = useState<string | null>(loadError ? "Couldn't load your leads. Refresh to try again." : null);

  // Fresh server data (after a refresh / coming back to the page) replaces local state.
  const [prev, setPrev] = useState({ moves, logged, initialExtras });
  if (prev.moves !== moves || prev.logged !== logged || prev.initialExtras !== initialExtras) {
    setPrev({ moves, logged, initialExtras });
    setLeads(moves);
    setCounts(logged);
    setExtras(initialExtras);
    setDone(new Set());
  }

  const list = sortMoves(leads.filter((l) => !done.has(l.id) && isDue(l, today)));
  const visible = showAll ? list : list.slice(0, SHOW_FIRST);

  // ---------- one-tap contact ----------
  async function contact(lead: Lead, type: ActivityType, note?: string) {
    if (isRepeatTap(lead, type)) return;
    const wasFollowUp = Boolean(lead.last_contacted_at);
    const bump = (sign: 1 | -1) =>
      setCounts((c) => ({
        messages: c.messages + (MESSAGE_TYPES.includes(type) ? sign : 0),
        calls: c.calls + (type === "call" ? sign : 0),
        cleared: c.cleared + (wasFollowUp ? sign : 0),
      }));
    setError(null);
    setDone((d) => new Set(d).add(lead.id));
    bump(1);
    const res = await logActivity(supabase, lead, type, note ?? null);
    if ("error" in res) {
      bump(-1);
      setDone((d) => {
        const n = new Set(d);
        n.delete(lead.id);
        return n;
      });
      setError(res.error);
      return;
    }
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

  const messages = counts.messages + extras.whatsapps + extras.emails;
  const calls = counts.calls + extras.calls;
  const followUpsTotal = counts.cleared + list.length;

  return (
    <div className="space-y-5">
      <TargetsCard
        messages={messages}
        calls={calls}
        cleared={counts.cleared}
        targets={targets}
        followUpsTotal={followUpsTotal}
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
  messages,
  calls,
  cleared,
  targets,
  followUpsTotal,
  extras,
  onExtra,
}: {
  messages: number;
  calls: number;
  cleared: number;
  targets: { messages: number; calls: number };
  followUpsTotal: number;
  extras: Extras;
  onExtra: (key: keyof Extras, delta: number) => void;
}) {
  const [open, setOpen] = useState(false);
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

      <div className="mt-5 grid grid-cols-3 gap-2">
        <Ring value={messages} max={targets.messages} label="Messages" />
        <Ring value={calls} max={targets.calls} label="Calls" />
        <Ring value={cleared} max={followUpsTotal} label="Follow-ups" />
      </div>
      <p className="mt-3 text-center text-[11px] text-muted/80">Counted from what you log on leads.</p>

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
