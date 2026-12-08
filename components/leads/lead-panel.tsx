"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { Field, MoneyInput, Section, areaClass, inputClass, parseMoney } from "@/components/ui/form";
import { SearchSelect } from "@/components/ui/search-select";
import { COUNTRY_OPTIONS, CURRENCY_OPTIONS, customCurrency } from "@/lib/countries";
import { currencySymbol, formatMoney, inrHint, type Rates } from "@/lib/money";
import type { Template } from "@/lib/templates";
import { PanelFooter, PanelHeader, SlideOver } from "@/components/ui/slide-over";
import { addDays } from "@/lib/date";
import {
  LOST_REASONS,
  STATUSES,
  countryInfo,
  mailLink,
  normalizeUrl,
  quoteSummary,
  quoteSummaryINR,
  telLink,
  whatsappLink,
  type Country,
  type Currency,
  type Lead,
  type LeadInput,
  type LeadStatus,
} from "@/lib/leads";
import { LinkIcon, MailIcon, PhoneIcon, WhatsAppIcon } from "./lead-icons";
import { LeadMeetings } from "./lead-meetings";
import { LeadFollowUp, type LogFn } from "./lead-timeline";
import { TemplateSender } from "./template-sender";
import type { Activity, ActivityType } from "@/lib/activity";

type Props = {
  lead: Lead | null; // null → adding a new lead
  defaultStatus: LeadStatus;
  today: string;
  onClose: () => void;
  onSave: (input: LeadInput) => Promise<string | null>; // returns an error message or null
  onDelete: () => Promise<string | null>;
  focus?: "log" | "proposal"; // opened from a card's Log button / moved to Proposal without a price
  onLog: LogFn;
  onSendTemplate: LogFn;
  onMove: (status: LeadStatus, extra?: Partial<Lead>) => void;
  templates: Template[];
  onManageTemplates: () => void;
  niches: string[]; // suggestions (past niches first)
  sources: string[];
  rates: Rates; // live ₹ rates, for the "≈ ₹…" hints
};

type Draft = Record<keyof LeadInput, string>;

const spring = { type: "spring", stiffness: 380, damping: 38 } as const;

const money = (n: number | null) => (n == null ? "" : String(Number(n)));

function toDraft(lead: Lead | null, status: LeadStatus): Draft {
  return {
    clinic_name: lead?.clinic_name ?? "",
    doctor_name: lead?.doctor_name ?? "",
    phone: lead?.phone ?? "",
    email: lead?.email ?? "",
    city: lead?.city ?? "",
    country: lead?.country ?? "IN",
    niche: lead?.niche ?? "",
    source: lead?.source ?? "",
    status: lead?.status ?? status,
    next_follow_up: lead?.next_follow_up ?? "",
    notes: lead?.notes ?? "",
    demo_url: lead?.demo_url ?? "",
    quote_amount: money(lead?.quote_amount ?? null),
    quote_currency: lead?.quote_currency ?? "INR",
    quote_sent_at: lead?.quote_sent_at ?? "",
    care_plan_monthly: money(lead?.care_plan_monthly ?? null),
    quote_details: lead?.quote_details ?? "",
    billing_name: lead?.billing_name ?? "",
    billing_address: lead?.billing_address ?? "",
    tax_id: lead?.tax_id ?? "",
    lost_reason: lead?.lost_reason ?? "",
    deal_value: money(lead?.deal_value ?? null),
    currency: lead?.quote_currency ?? "INR", // saved equal to quote_currency
  };
}

const TAX_LABEL: Record<string, { label: string; placeholder: string }> = {
  IN: { label: "GSTIN", placeholder: "27ABCDE1234F1Z5 (optional)" },
  US: { label: "Tax ID / EIN", placeholder: "12-3456789 (optional)" },
  CA: { label: "GST/HST or BN", placeholder: "123456789 RT0001 (optional)" },
  GB: { label: "VAT number", placeholder: "GB123456789 (optional)" },
  AE: { label: "TRN", placeholder: "100123456700003 (optional)" },
  AU: { label: "ABN", placeholder: "51 824 753 556 (optional)" },
};
const OTHER_TAX = { label: "Tax ID / VAT", placeholder: "Optional" };

const CITY_PLACEHOLDER: Record<string, string> = {
  IN: "Mumbai",
  US: "Austin",
  CA: "Toronto",
  GB: "London",
  AE: "Dubai",
  AU: "Sydney",
};

// Small grey "≈ ₹1,22,000" under a foreign amount.
function Hint({ text }: { text: string | null }) {
  if (!text) return null;
  return <span className="mt-1 block text-xs tabular-nums text-muted">{text}</span>;
}

// Slide-over panel to add or edit a lead: contact, pipeline, proposal and billing.
export function LeadPanel({
  lead,
  defaultStatus,
  today,
  onClose,
  onSave,
  onDelete,
  focus,
  onLog,
  onSendTemplate,
  onMove,
  templates,
  onManageTemplates,
  niches,
  sources,
  rates,
}: Props) {
  const [draft, setDraft] = useState<Draft>(() => toDraft(lead, defaultStatus));
  const [lastLogged, setLastLogged] = useState<Activity | null>(null);
  const proposalRef = useRef<HTMLDivElement>(null);
  const priceRef = useRef<HTMLDivElement>(null);

  // Logging sets the next follow-up (and can move the stage) — keep the form in step
  // so Save doesn't put the old values back.
  const tracked = (l: Lead | null) => ({
    f: l?.next_follow_up ?? null,
    s: l?.status,
    q: l?.quote_sent_at ?? null,
    r: l?.lost_reason ?? null,
  });
  const [synced, setSynced] = useState(() => tracked(lead));
  if (lead) {
    const now = tracked(lead);
    if (now.f !== synced.f || now.s !== synced.s || now.q !== synced.q || now.r !== synced.r) {
      setSynced(now);
      setDraft((d) => ({
        ...d,
        next_follow_up: lead.next_follow_up ?? "",
        status: lead.status,
        quote_sent_at: lead.quote_sent_at ?? "",
        lost_reason: lead.lost_reason ?? "",
      }));
    }
  }

  // Moved to Proposal without a price → jump to the price box.
  useEffect(() => {
    if (focus !== "proposal") return;
    const t = setTimeout(() => {
      proposalRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
      priceRef.current?.querySelector("input")?.focus({ preventScroll: true });
    }, 350);
    return () => clearTimeout(t);
  }, [focus]);

  async function contact(type: ActivityType) {
    const res = await onLog(type, null);
    if (res.activity) setLastLogged(res.activity);
  }

  // Meeting outcome → logged on the timeline too.
  const logFromMeeting: LogFn = async (type, note) => {
    const res = await onLog(type, note);
    if (res.activity) setLastLogged(res.activity);
    return res;
  };

  async function sendTemplate(type: ActivityType, note: string) {
    const res = await onSendTemplate(type, note);
    if (res.activity) setLastLogged(res.activity);
  }
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const confirmTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const set = (key: keyof LeadInput) => (value: string) => setDraft((d) => ({ ...d, [key]: value }));

  useEffect(() => () => {
    if (confirmTimer.current) clearTimeout(confirmTimer.current);
  }, []);

  const quoteAmount = parseMoney(draft.quote_amount);
  const carePlan = parseMoney(draft.care_plan_monthly);
  const dealValue = parseMoney(draft.deal_value);
  const moneyError = Number.isNaN(quoteAmount) || Number.isNaN(carePlan) || Number.isNaN(dealValue);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.clinic_name.trim() || saving) return;
    if (moneyError) {
      setError("Prices must be numbers, e.g. 25000 or 1499.50.");
      return;
    }
    setSaving(true);
    setError(null);
    const clean = (v: string) => v.trim() || null;
    const err = await onSave({
      clinic_name: draft.clinic_name.trim(),
      doctor_name: clean(draft.doctor_name),
      phone: clean(draft.phone),
      email: clean(draft.email),
      city: clean(draft.city),
      country: draft.country as Country,
      niche: clean(draft.niche),
      source: clean(draft.source),
      status: draft.status as LeadStatus,
      next_follow_up: draft.next_follow_up || null,
      notes: clean(draft.notes),
      demo_url: normalizeUrl(draft.demo_url) || null,
      quote_amount: quoteAmount,
      quote_currency: draft.quote_currency as Currency,
      quote_sent_at: draft.quote_sent_at || null,
      care_plan_monthly: carePlan,
      quote_details: clean(draft.quote_details),
      billing_name: clean(draft.billing_name),
      billing_address: clean(draft.billing_address),
      tax_id: clean(draft.tax_id),
      lost_reason: draft.status === "lost" ? clean(draft.lost_reason) : null,
      deal_value: dealValue,
      currency: draft.quote_currency as Currency,
    });
    setSaving(false);
    if (err) setError(err);
  }

  async function remove() {
    if (!confirmDelete) {
      setConfirmDelete(true);
      confirmTimer.current = setTimeout(() => setConfirmDelete(false), 3000);
      return;
    }
    setSaving(true);
    const err = await onDelete();
    setSaving(false);
    if (err) setError(err);
  }

  // Picking a country also picks its currency (can still be changed after).
  function pickCountry(c: Country) {
    setDraft((d) => ({ ...d, country: c, quote_currency: countryInfo(c).currency }));
  }

  // Picking Proposal sent dates it today (if no date yet).
  function pickStatus(s: LeadStatus) {
    setDraft((d) => ({
      ...d,
      status: s,
      quote_sent_at: s === "proposal" && !d.quote_sent_at ? today : d.quote_sent_at,
    }));
  }

  const quickDates = [
    { label: "Today", value: today },
    { label: "Tomorrow", value: addDays(today, 1) },
    { label: "In 3 days", value: addDays(today, 3) },
    { label: "Next week", value: addDays(today, 7) },
  ];
  const country = draft.country as Country;
  const currency = draft.quote_currency as Currency;
  const symbol = currencySymbol(currency);
  const tax = TAX_LABEL[country] ?? OTHER_TAX;
  const quoted = { quote_amount: quoteAmount, care_plan_monthly: carePlan, quote_currency: currency };
  const summary = moneyError ? null : quoteSummary(quoted);
  const summaryINR = moneyError ? null : quoteSummaryINR(quoted, rates);
  const hint = (n: number | null, suffix = "") => (moneyError ? null : inrHint(n, currency, rates, suffix));
  const demoHref = normalizeUrl(draft.demo_url);
  const dial = countryInfo(country).dial;

  const headerLine = summary
    ? { main: `Proposal · ${summary}`, inr: summaryINR }
    : dealValue && !moneyError
      ? { main: `Deal · ${formatMoney(dealValue, currency)}`, inr: hint(dealValue) }
      : null;

  return (
    <SlideOver label={lead ? `Edit ${lead.clinic_name}` : "Add lead"} onClose={onClose} wide>
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <PanelHeader
            title={lead ? "Edit lead" : "New lead"}
            subtitle={
              headerLine ? (
                <>
                  {headerLine.main}
                  {headerLine.inr && <span className="ml-1.5 font-normal text-muted">{headerLine.inr}</span>}
                </>
              ) : undefined
            }
            onClose={onClose}
          />

          {/* Fields */}
          <div className="min-h-0 flex-1 space-y-7 overflow-y-auto px-5 py-5">
            {lead && (lead.phone || lead.email || lead.demo_url) && (
              <div className={`grid gap-2 ${lead.demo_url ? "grid-cols-4" : "grid-cols-3"}`}>
                <ActionButton
                  href={lead.phone ? whatsappLink(lead.phone, lead.country) : null}
                  external
                  label="WhatsApp"
                  onClick={() => contact("whatsapp")}
                >
                  <WhatsAppIcon className="h-5 w-5" />
                </ActionButton>
                <ActionButton
                  href={lead.phone ? telLink(lead.phone, lead.country) : null}
                  label="Call"
                  onClick={() => contact("call")}
                >
                  <PhoneIcon className="h-5 w-5" />
                </ActionButton>
                <ActionButton href={lead.email ? mailLink(lead.email) : null} label="Email" onClick={() => contact("email")}>
                  <MailIcon className="h-5 w-5" />
                </ActionButton>
                {lead.demo_url && (
                  <ActionButton href={lead.demo_url} external label="Demo">
                    <LinkIcon className="h-5 w-5" />
                  </ActionButton>
                )}
              </div>
            )}

            {/* ---------- One-tap template messages ---------- */}
            {lead && (
              <TemplateSender lead={lead} templates={templates} onSend={sendTemplate} onManage={onManageTemplates} />
            )}

            {/* ---------- Follow-up + timeline ---------- */}
            {lead && (
              <LeadFollowUp
                lead={lead}
                today={today}
                logOpen={focus === "log"}
                onLog={onLog}
                onMove={onMove}
                newActivity={lastLogged}
              />
            )}

            {/* ---------- Meetings (book, outcome, move stage) ---------- */}
            {lead && <LeadMeetings lead={lead} today={today} onLog={logFromMeeting} onMove={(s) => onMove(s)} />}

            {/* ---------- Business ---------- */}
            <Section title="Business">
              <Field label="Business name">
                <input
                  required
                  autoFocus={!lead}
                  value={draft.clinic_name}
                  onChange={(e) => set("clinic_name")(e.target.value)}
                  placeholder="Smile Dental Care"
                  maxLength={120}
                  className={inputClass}
                />
              </Field>
              <Field label="Contact name">
                <input
                  value={draft.doctor_name}
                  onChange={(e) => set("doctor_name")(e.target.value)}
                  placeholder="Dr. Mehta / Sarah"
                  maxLength={120}
                  className={inputClass}
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Niche">
                  <input
                    list="niche-options"
                    value={draft.niche}
                    onChange={(e) => set("niche")(e.target.value)}
                    placeholder="Dentist"
                    maxLength={60}
                    className={inputClass}
                  />
                </Field>
                <Field label="Source">
                  <input
                    list="source-options"
                    value={draft.source}
                    onChange={(e) => set("source")(e.target.value)}
                    placeholder="Google Maps"
                    maxLength={60}
                    className={inputClass}
                  />
                </Field>
              </div>
              <datalist id="niche-options">
                {niches.map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>
              <datalist id="source-options">
                {sources.map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>
              <Field label="Country" group>
                <SearchSelect
                  label="Country"
                  value={country}
                  options={COUNTRY_OPTIONS}
                  onChange={pickCountry}
                  placeholder="Search country…"
                />
              </Field>
              <Field label="City">
                <input
                  value={draft.city}
                  onChange={(e) => set("city")(e.target.value)}
                  placeholder={CITY_PLACEHOLDER[country] ?? "City"}
                  maxLength={80}
                  className={inputClass}
                />
              </Field>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-3">
                <Field label="Phone">
                  <input
                    type="tel"
                    inputMode="tel"
                    value={draft.phone}
                    onChange={(e) => set("phone")(e.target.value)}
                    placeholder={
                      country === "IN" ? "98200 12345" : dial === "1" ? "(555) 123-4567" : dial ? `+${dial} …` : "+ country code"
                    }
                    maxLength={30}
                    className={inputClass}
                  />
                </Field>
                <Field label="Email">
                  <input
                    type="email"
                    inputMode="email"
                    value={draft.email}
                    onChange={(e) => set("email")(e.target.value)}
                    placeholder="hello@business.com"
                    maxLength={120}
                    className={inputClass}
                  />
                </Field>
              </div>
            </Section>

            {/* ---------- Pipeline ---------- */}
            <Section title="Pipeline">
              <Field label="Status" group>
                <div className="grid grid-cols-3 gap-1 rounded-xl border border-line bg-base p-1 sm:grid-cols-6">
                  {STATUSES.map((s) => {
                    const active = draft.status === s.key;
                    return (
                      <button
                        key={s.key}
                        type="button"
                        onClick={() => pickStatus(s.key)}
                        aria-pressed={active}
                        className={`relative h-10 rounded-lg text-[13px] font-medium transition-colors ${
                          active ? "text-chiffon" : "text-muted hover:text-ink"
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="panel-status"
                            transition={spring}
                            className={`absolute inset-0 rounded-lg ${s.key === "lost" ? "bg-line" : "bg-accent"}`}
                          />
                        )}
                        <span className="relative">{s.short}</span>
                      </button>
                    );
                  })}
                </div>
              </Field>

              <AnimatePresence initial={false}>
                {draft.status === "lost" && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <Field label="Why lost?" group>
                      <div className="mb-2 flex flex-wrap gap-1.5">
                        {LOST_REASONS.map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => set("lost_reason")(r)}
                            aria-pressed={draft.lost_reason === r}
                            className={`h-8 rounded-full border px-3 text-xs font-medium transition-colors ${
                              draft.lost_reason === r
                                ? "border-accent bg-accent/15 text-chiffon"
                                : "border-line text-muted hover:text-ink"
                            }`}
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                      <input
                        aria-label="Lost reason"
                        value={draft.lost_reason}
                        onChange={(e) => set("lost_reason")(e.target.value)}
                        placeholder="Or type the reason"
                        maxLength={200}
                        className={inputClass}
                      />
                    </Field>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="grid grid-cols-[1fr_8.5rem] gap-3">
                <Field label="Deal value (estimate)">
                  <MoneyInput
                    symbol={symbol}
                    value={draft.deal_value}
                    onChange={set("deal_value")}
                    placeholder={currency === "INR" ? "25,000" : "1,500"}
                  />
                  <Hint text={hint(dealValue)} />
                </Field>
                <Field label="Currency" group>
                  <SearchSelect
                    label="Currency"
                    value={currency}
                    options={CURRENCY_OPTIONS}
                    onChange={(c) => set("quote_currency")(c)}
                    placeholder="USD, euro…"
                    custom={customCurrency}
                    compact
                  />
                </Field>
              </div>

              <Field label="Next follow-up" group>
                <input
                  type="date"
                  aria-label="Next follow-up date"
                  value={draft.next_follow_up}
                  onChange={(e) => set("next_follow_up")(e.target.value)}
                  className={inputClass}
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {quickDates.map((q) => (
                    <button
                      key={q.label}
                      type="button"
                      onClick={() => set("next_follow_up")(q.value)}
                      className={`h-8 rounded-full border px-3 text-xs font-medium transition-colors ${
                        draft.next_follow_up === q.value
                          ? "border-accent bg-accent/15 text-chiffon"
                          : "border-line text-muted hover:text-ink"
                      }`}
                    >
                      {q.label}
                    </button>
                  ))}
                  {draft.next_follow_up && (
                    <button
                      type="button"
                      onClick={() => set("next_follow_up")("")}
                      className="h-8 rounded-full px-3 text-xs font-medium text-muted transition-colors hover:text-ink"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </Field>

              <Field label="Demo link" group>
                <div className="flex gap-2">
                  <input
                    type="text"
                    inputMode="url"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    aria-label="Demo link"
                    value={draft.demo_url}
                    onChange={(e) => set("demo_url")(e.target.value)}
                    placeholder="smiledental.dopeorca.com"
                    maxLength={300}
                    className={inputClass}
                  />
                  {demoHref && (
                    <a
                      href={demoHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="grid h-11 shrink-0 place-items-center rounded-xl border border-line px-4 text-sm font-medium text-ink transition-colors hover:border-accent/60 hover:text-chiffon"
                    >
                      Open
                    </a>
                  )}
                </div>
              </Field>
            </Section>

            {/* ---------- Proposal ---------- */}
            <div ref={proposalRef} className="scroll-mt-4">
            <Section title="Proposal" note={`Price in ${currency}`}>
              <div className="grid grid-cols-2 gap-3">
                <div ref={priceRef}>
                  <Field label="Website price">
                    <MoneyInput
                      symbol={symbol}
                      value={draft.quote_amount}
                      onChange={set("quote_amount")}
                      placeholder={currency === "INR" ? "25,000" : "1,500"}
                    />
                    <Hint text={hint(quoteAmount)} />
                  </Field>
                </div>
                <Field label="Care plan / month">
                  <MoneyInput
                    symbol={symbol}
                    value={draft.care_plan_monthly}
                    onChange={set("care_plan_monthly")}
                    placeholder={currency === "INR" ? "2,000" : "99"}
                  />
                  <Hint text={hint(carePlan, "/mo")} />
                </Field>
              </div>
              <Field label="Sent on" group>
                <div className="flex gap-2">
                  <input
                    type="date"
                    aria-label="Proposal sent on"
                    value={draft.quote_sent_at}
                    onChange={(e) => set("quote_sent_at")(e.target.value)}
                    className={inputClass}
                  />
                  {draft.quote_sent_at !== today && (
                    <button
                      type="button"
                      onClick={() => set("quote_sent_at")(today)}
                      className="h-11 shrink-0 rounded-xl border border-line px-4 text-sm font-medium text-ink transition-colors hover:border-accent/60 hover:text-chiffon"
                    >
                      Today
                    </button>
                  )}
                </div>
              </Field>
              <Field label="What's included">
                <textarea
                  value={draft.quote_details}
                  onChange={(e) => set("quote_details")(e.target.value)}
                  rows={3}
                  maxLength={2000}
                  placeholder="5-page website, booking form, Google Business setup, 1 year hosting…"
                  className={areaClass}
                />
              </Field>
            </Section>
            </div>

            {/* ---------- Billing ---------- */}
            <Section title="Billing details" note="Saved for invoices later.">
              <Field label="Billing name">
                <input
                  value={draft.billing_name}
                  onChange={(e) => set("billing_name")(e.target.value)}
                  placeholder={draft.clinic_name || "Registered business name"}
                  maxLength={160}
                  className={inputClass}
                />
              </Field>
              <Field label="Address">
                <textarea
                  value={draft.billing_address}
                  onChange={(e) => set("billing_address")(e.target.value)}
                  rows={2}
                  maxLength={500}
                  placeholder="Street, area, city, PIN / ZIP"
                  className={areaClass}
                />
              </Field>
              <Field label={tax.label}>
                <input
                  value={draft.tax_id}
                  onChange={(e) => set("tax_id")(e.target.value.toUpperCase())}
                  placeholder={tax.placeholder}
                  maxLength={30}
                  className={`${inputClass} font-mono text-sm`}
                />
              </Field>
            </Section>

            {/* ---------- Notes ---------- */}
            <Section title="Notes">
              <textarea
                aria-label="Notes"
                value={draft.notes}
                onChange={(e) => set("notes")(e.target.value)}
                rows={4}
                maxLength={2000}
                placeholder="What did they say? What's next?"
                className={areaClass}
              />
            </Section>

            {error && (
              <p role="alert" className="rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-chiffon">
                {error}
              </p>
            )}
          </div>

          <PanelFooter
            saving={saving}
            canSave={Boolean(draft.clinic_name.trim())}
            saveLabel={lead ? "Save" : "Add lead"}
            onCancel={onClose}
            onDelete={lead ? remove : undefined}
            confirmDelete={confirmDelete}
          />
        </form>
    </SlideOver>
  );
}

function ActionButton({
  href,
  label,
  external,
  onClick,
  children,
}: {
  href: string | null;
  label: string;
  external?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  if (!href) {
    return (
      <span className="flex h-14 flex-col items-center justify-center gap-1 rounded-xl border border-line text-[11px] text-muted/40">
        {children}
        {label}
      </span>
    );
  }
  return (
    <motion.a
      href={href}
      onClick={onClick}
      whileTap={{ scale: 0.95 }}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className="flex h-14 flex-col items-center justify-center gap-1 rounded-xl border border-line bg-base/60 text-[11px] font-medium text-ink transition-colors hover:border-accent/60 hover:text-chiffon"
    >
      {children}
      {label}
    </motion.a>
  );
}
