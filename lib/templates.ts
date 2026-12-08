// Message templates: Shahid's own WhatsApp / email texts with {variables}.

import type { ActivityType } from "./activity";
import { mailLink, quoteSummary, whatsappLink, type Lead } from "./leads";

export const TEMPLATE_KINDS = [
  { key: "first", label: "First message" },
  { key: "follow_up_1", label: "Follow-up 1" },
  { key: "follow_up_2", label: "Follow-up 2" },
  { key: "follow_up_3", label: "Follow-up 3" },
  { key: "proposal_follow_up", label: "Proposal follow-up" },
  { key: "other", label: "Other" },
] as const;

export type TemplateKind = (typeof TEMPLATE_KINDS)[number]["key"];
export type Channel = "whatsapp" | "email";

export type Template = {
  id: string;
  name: string;
  kind: TemplateKind;
  channel: Channel;
  subject: string | null; // email only
  body: string;
  created_at: string;
};

export type TemplateInput = Omit<Template, "id" | "created_at">;

export const TEMPLATE_COLUMNS = "id, name, kind, channel, subject, body, created_at";

export const VARIABLES = [
  { key: "name", hint: "Contact name" },
  { key: "business", hint: "Business name" },
  { key: "demo_url", hint: "Demo link" },
  { key: "city", hint: "City" },
  { key: "niche", hint: "Niche" },
  { key: "price", hint: "Proposal price" },
] as const;

export function kindLabel(kind: TemplateKind) {
  return TEMPLATE_KINDS.find((k) => k.key === kind)?.label ?? kind;
}

type LeadVars = Pick<
  Lead,
  "clinic_name" | "doctor_name" | "demo_url" | "city" | "niche" | "quote_amount" | "care_plan_monthly" | "quote_currency"
>;

// "Hi {name}" → "Hi Sarah". Empty values become "" (name falls back to "there").
export function fillTemplate(text: string, lead: LeadVars) {
  const first = lead.doctor_name?.trim();
  const values: Record<string, string> = {
    name: first || "there",
    business: lead.clinic_name,
    demo_url: lead.demo_url ?? "",
    city: lead.city ?? "",
    niche: lead.niche ?? "",
    price: quoteSummary(lead) ?? "",
  };
  return text.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? values[key] : match));
}

// Which template fits this lead right now (null → nothing to suggest).
export function suggestedKind(
  lead: Pick<Lead, "status" | "waiting_on" | "last_contacted_at" | "follow_up_count">,
): TemplateKind | null {
  if (lead.status === "won" || lead.status === "lost") return null;
  if (lead.waiting_on === "me") return null; // they replied → write your own answer
  if (lead.status === "proposal") return "proposal_follow_up";
  if (!lead.last_contacted_at) return "first";
  const n = Math.min(Math.max(lead.follow_up_count, 1), 3);
  return `follow_up_${n}` as TemplateKind;
}

// Best template for this lead on a channel, or null.
export function pickTemplate(templates: Template[], lead: Parameters<typeof suggestedKind>[0], channel: Channel) {
  const kind = suggestedKind(lead);
  if (!kind) return null;
  return templates.find((t) => t.channel === channel && t.kind === kind) ?? null;
}

// The link that opens WhatsApp / mail with the message filled in, plus what to log.
export function templateLink(
  t: Template,
  lead: LeadVars & Pick<Lead, "phone" | "email" | "country">,
): { href: string; type: ActivityType; note: string } | null {
  const body = fillTemplate(t.body, lead);
  const note = `Template: ${t.name}`;
  if (t.channel === "whatsapp") {
    return lead.phone ? { href: whatsappLink(lead.phone, lead.country, body), type: "whatsapp", note } : null;
  }
  return lead.email
    ? { href: mailLink(lead.email, t.subject ? fillTemplate(t.subject, lead) : null, body), type: "email", note }
    : null;
}

// Starter set Shahid can add with one tap and then edit.
export const STARTER_TEMPLATES: TemplateInput[] = [
  {
    name: "First message",
    kind: "first",
    channel: "whatsapp",
    subject: null,
    body: "Hi {name}, I'm Shahid from DopeOrca. I made a quick website demo for {business} — have a look: {demo_url}\n\nWant me to make it live for you?",
  },
  {
    name: "Follow-up 1",
    kind: "follow_up_1",
    channel: "whatsapp",
    subject: null,
    body: "Hi {name}, did you get a chance to see the demo for {business}? {demo_url}",
  },
  {
    name: "Follow-up 2",
    kind: "follow_up_2",
    channel: "whatsapp",
    subject: null,
    body: "Hi {name}, happy to change anything you'd like on the {business} website — colours, photos, services. Want me to send a few options?",
  },
  {
    name: "Follow-up 3",
    kind: "follow_up_3",
    channel: "whatsapp",
    subject: null,
    body: "Hi {name}, last check from my side — should I keep the {business} demo live for you, or close it for now?",
  },
  {
    name: "Proposal follow-up",
    kind: "proposal_follow_up",
    channel: "whatsapp",
    subject: null,
    body: "Hi {name}, did you get a chance to look at the proposal for {business} ({price})? Happy to answer any questions.",
  },
  {
    name: "First email",
    kind: "first",
    channel: "email",
    subject: "A new website demo for {business}",
    body: "Hi {name},\n\nI'm Shahid from DopeOrca. I built a quick demo of a new website for {business}:\n{demo_url}\n\nIf you like it, I can make it live this week. Would a quick call work?\n\nThanks,\nShahid",
  },
];
