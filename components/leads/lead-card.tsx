"use client";

import { motion } from "framer-motion";
import {
  followUpCountLabel,
  lastContactLabel,
  leadBadge,
  suggestLost,
  type ActivityType,
} from "@/lib/activity";
import { daysBetween } from "@/lib/date";
import {
  NO_REPLY_REASON,
  STATUSES,
  countryInfo,
  leadValue,
  mailLink,
  quoteSummary,
  quoteSummaryINR,
  telLink,
  whatsappLink,
  type Lead,
  type LeadStatus,
} from "@/lib/leads";
import { formatMoney, inrHint, type Rates } from "@/lib/money";
import { pickTemplate, templateLink, type Template } from "@/lib/templates";
import { LeadBadgeChip } from "./lead-badge";
import { CalendarIcon, LogIcon, MailIcon, PhoneIcon, WhatsAppIcon } from "./lead-icons";

type Props = {
  lead: Lead;
  today: string;
  onOpen: () => void;
  templates: Template[]; // WhatsApp / Email buttons fill in the right template
  rates: Rates; // live ₹ rates → "≈ ₹…" under foreign prices
  onMove: (status: LeadStatus, extra?: Partial<Lead>) => void;
  onContact: (type: ActivityType, note?: string) => void; // WhatsApp / Call / Email tapped → auto-log
  onLog: () => void; // open the panel's log box
  // Desktop drag + drop (native HTML drag, no library).
  draggable?: boolean;
  dragging?: boolean;
  onDragStart?: () => void;
  onDragEnd?: () => void;
  showMove?: boolean;
  // Board and mobile list each get their own prefix so the two never share a layoutId.
  view: "board" | "list";
};

export function LeadCard({
  lead,
  today,
  templates,
  rates,
  onOpen,
  onMove,
  onContact,
  onLog,
  draggable,
  dragging,
  onDragStart,
  onDragEnd,
  showMove,
  view,
}: Props) {
  const place = [lead.doctor_name, lead.niche, lead.city].filter(Boolean).join(" · ");
  const followUp = lead.status === "won" || lead.status === "lost" ? null : lead.next_follow_up;
  const value = leadValue(lead);
  // Proposal price if there is one, else "~₹25,000" (estimate).
  const quoted = quoteSummary(lead);
  const quote = quoted ?? (value ? `~${formatMoney(value.amount, value.currency)}` : null);
  const quoteINR = quoted ? quoteSummaryINR(lead, rates) : value ? inrHint(value.amount, value.currency, rates) : null;
  const flag = countryInfo(lead.country);
  // WhatsApp / Email open with the next template already typed (if one is saved).
  const waLink = lead.phone ? templateFor("whatsapp") : null;
  const mailTpl = lead.email ? templateFor("email") : null;
  function templateFor(channel: "whatsapp" | "email") {
    const t = pickTemplate(templates, lead, channel);
    const link = t ? templateLink(t, lead) : null;
    return t && link ? { ...link, name: t.name } : null;
  }
  const badge = leadBadge(lead, today);
  const overdueDays = followUp ? daysBetween(followUp, today) : 0;
  const contact =
    lead.status === "lost" && lead.lost_reason
      ? `Lost · ${lead.lost_reason}`
      : [lastContactLabel(lead), followUpCountLabel(lead)].filter(Boolean).join(" · ");
  const hot = lead.temperature === "hot" && lead.status !== "won" && lead.status !== "lost";

  return (
    <motion.div
      layout
      layoutId={`${view}-${lead.id}`}
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: dragging ? 0.4 : 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.15 } }}
      transition={{ type: "spring", stiffness: 420, damping: 36 }}
    >
      <div
        draggable={draggable}
        onDragStart={(e) => {
          e.dataTransfer.setData("text/plain", lead.id);
          e.dataTransfer.effectAllowed = "move";
          onDragStart?.();
        }}
        onDragEnd={onDragEnd}
        className={`group rounded-xl border border-line bg-base/50 transition-colors hover:border-[#2e2e33] hover:bg-card-hover ${
          draggable ? "cursor-grab active:cursor-grabbing" : ""
        }`}
      >
        <button type="button" onClick={onOpen} className="block w-full px-3.5 pb-2 pt-3 text-left">
          <span className="flex items-start justify-between gap-2">
            <span className="line-clamp-2 text-[15px] font-medium leading-snug text-ink lg:text-sm">
              {lead.clinic_name}
            </span>
            <span className="mt-0.5 shrink-0 text-sm leading-none" title={flag.label} aria-label={flag.label}>
              {flag.flag}
            </span>
          </span>
          {place && <span className="mt-1 block truncate text-xs text-muted">{place}</span>}
          <span className="mt-1.5 block truncate text-xs text-muted/80">{contact || "Not contacted yet"}</span>
          {(badge || followUp || quote || hot) && (
            <span className="mt-2.5 flex flex-wrap gap-1.5">
              {badge && (
                <LeadBadgeChip badge={badge} detail={badge === "overdue" ? `${overdueDays}d` : undefined} />
              )}
              {hot && (
                <span className="inline-flex items-center rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-medium text-accent-soft">
                  Hot
                </span>
              )}
              {followUp && badge !== "overdue" && <FollowUpChip date={followUp} today={today} />}
              {quote && (
                <span className="inline-flex items-center rounded-full bg-chiffon/[0.07] px-2 py-0.5 text-[11px] font-medium tabular-nums text-chiffon/90">
                  {quote}
                </span>
              )}
            </span>
          )}
          {quoteINR && <span className="mt-1 block truncate text-[11px] tabular-nums text-muted">{quoteINR}</span>}
        </button>

        {suggestLost(lead) && (
          <div className="px-2 pb-1">
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => onMove("lost", { lost_reason: NO_REPLY_REASON })}
              className="flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-dashed border-line px-3 text-left text-xs text-muted transition-colors hover:border-accent/50 hover:text-ink"
            >
              <span className="truncate">Cold · no reply after 3</span>
              <span className="shrink-0 font-semibold text-accent-soft">Move to Lost?</span>
            </motion.button>
          </div>
        )}

        <div className="flex items-center gap-1 px-2 pb-2">
          {lead.phone && (
            <QuickLink
              href={waLink?.href ?? whatsappLink(lead.phone, lead.country)}
              label={waLink ? `WhatsApp ${lead.clinic_name}: ${waLink.name}` : `WhatsApp ${lead.clinic_name}`}
              onClick={() => onContact("whatsapp", waLink?.note)}
              external
              filled={Boolean(waLink)}
            >
              <WhatsAppIcon />
            </QuickLink>
          )}
          {lead.phone && (
            <QuickLink
              href={telLink(lead.phone, lead.country)}
              label={`Call ${lead.clinic_name}`}
              onClick={() => onContact("call")}
            >
              <PhoneIcon />
            </QuickLink>
          )}
          {lead.email && (
            <QuickLink
              href={mailTpl?.href ?? mailLink(lead.email)}
              label={mailTpl ? `Email ${lead.clinic_name}: ${mailTpl.name}` : `Email ${lead.clinic_name}`}
              onClick={() => onContact("email", mailTpl?.note)}
              filled={Boolean(mailTpl)}
            >
              <MailIcon />
            </QuickLink>
          )}
          <motion.button
            type="button"
            onClick={onLog}
            aria-label={`Log activity for ${lead.clinic_name}`}
            title="Log something"
            whileTap={{ scale: 0.88 }}
            className="grid h-10 w-10 place-items-center rounded-lg text-muted transition-colors hover:bg-base hover:text-chiffon lg:h-8 lg:w-8"
          >
            <LogIcon />
          </motion.button>
          {showMove && (
            <label className="ml-auto">
              <span className="sr-only">Move {lead.clinic_name} to</span>
              <select
                value={lead.status}
                onChange={(e) => onMove(e.target.value as LeadStatus)}
                className="h-10 rounded-lg border border-line bg-card px-2.5 text-xs font-medium text-ink outline-none [color-scheme:dark] focus:border-accent"
              >
                {STATUSES.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.short}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </div>
    </motion.div>
  );
}

function QuickLink({
  href,
  label,
  external,
  onClick,
  filled,
  children,
}: {
  href: string;
  label: string;
  external?: boolean;
  onClick?: () => void;
  filled?: boolean; // a template is ready → small dot
  children: React.ReactNode;
}) {
  return (
    <motion.a
      href={href}
      onClick={onClick}
      aria-label={label}
      title={label}
      whileTap={{ scale: 0.88 }}
      draggable={false}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className="relative grid h-10 w-10 place-items-center rounded-lg text-muted transition-colors hover:bg-base hover:text-chiffon lg:h-8 lg:w-8"
    >
      {children}
      {filled && <span aria-hidden className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-accent-soft lg:right-1 lg:top-1" />}
    </motion.a>
  );
}

export function FollowUpChip({ date, today }: { date: string; today: string }) {
  const diff = daysBetween(date, today); // >0 → overdue
  const [y, m, d] = date.split("-").map(Number);
  const label =
    diff > 0
      ? `Overdue ${diff}d`
      : diff === 0
        ? "Today"
        : diff === -1
          ? "Tomorrow"
          : new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }).format(
              new Date(Date.UTC(y, m - 1, d)),
            );
  const tone =
    diff > 0
      ? "bg-accent/15 text-accent-soft"
      : diff === 0
        ? "bg-chiffon/10 text-chiffon"
        : "bg-line/70 text-muted";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${tone}`}>
      <CalendarIcon />
      {label}
    </span>
  );
}
