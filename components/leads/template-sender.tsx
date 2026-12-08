"use client";

import { motion } from "framer-motion";
import type { ActivityType } from "@/lib/activity";
import type { Lead } from "@/lib/leads";
import { TEMPLATE_KINDS, pickTemplate, templateLink, type Template } from "@/lib/templates";
import { MailIcon, WhatsAppIcon } from "./lead-icons";

// On a lead: one tap opens WhatsApp / email with the message already filled in, and logs it.
export function TemplateSender({
  lead,
  templates,
  onSend,
  onManage,
}: {
  lead: Lead;
  templates: Template[];
  onSend: (type: ActivityType, note: string) => void;
  onManage: () => void;
}) {
  const usable = templates
    .filter((t) => (t.channel === "whatsapp" ? Boolean(lead.phone) : Boolean(lead.email)))
    .sort(
      (a, b) =>
        TEMPLATE_KINDS.findIndex((k) => k.key === a.kind) - TEMPLATE_KINDS.findIndex((k) => k.key === b.kind) ||
        b.channel.localeCompare(a.channel), // WhatsApp before email
    );

  if (!lead.phone && !lead.email) return null;

  // The one that fits where this lead is (first message, follow-up 2, proposal follow-up…).
  const best = pickTemplate(usable, lead, "whatsapp") ?? pickTemplate(usable, lead, "email");
  const rest = usable.filter((t) => t.id !== best?.id);

  return (
    <section className="rounded-xl border border-line bg-base/60 p-3.5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Send a message</h3>
        <button type="button" onClick={onManage} className="text-xs font-medium text-muted transition-colors hover:text-chiffon">
          {templates.length ? "Edit templates" : "Set up templates"}
        </button>
      </div>

      {usable.length === 0 ? (
        <p className="mt-2 text-sm text-muted">
          Save your first message and follow-ups once — then one tap sends them, filled in for each lead.
        </p>
      ) : (
        <>
          {best && <SendLink template={best} lead={lead} onSend={onSend} primary />}
          {rest.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {rest.map((t) => (
                <SendLink key={t.id} template={t} lead={lead} onSend={onSend} />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}

function SendLink({
  template,
  lead,
  onSend,
  primary,
}: {
  template: Template;
  lead: Lead;
  onSend: (type: ActivityType, note: string) => void;
  primary?: boolean;
}) {
  const link = templateLink(template, lead);
  if (!link) return null;
  const Icon = template.channel === "whatsapp" ? WhatsAppIcon : MailIcon;
  const external = template.channel === "whatsapp";

  return (
    <motion.a
      href={link.href}
      onClick={() => onSend(link.type, link.note)}
      whileTap={{ scale: 0.96 }}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className={
        primary
          ? "mt-2.5 flex h-12 items-center gap-2.5 rounded-xl border border-accent/60 bg-accent/10 px-3.5 text-[15px] font-medium text-chiffon transition-colors hover:bg-accent/20"
          : "inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3 text-xs font-medium text-ink transition-colors hover:border-accent/50 hover:text-chiffon"
      }
    >
      <Icon className={primary ? "h-5 w-5 shrink-0" : "h-3.5 w-3.5 shrink-0"} />
      <span className="min-w-0 flex-1 truncate">{template.name}</span>
      {primary && <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wider text-accent-soft">Next</span>}
    </motion.a>
  );
}
