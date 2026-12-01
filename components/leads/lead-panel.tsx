"use client";

import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { addDays } from "@/lib/date";
import {
  STATUSES,
  mailLink,
  normalizeUrl,
  quoteSummary,
  telLink,
  whatsappLink,
  type Country,
  type Currency,
  type Lead,
  type LeadInput,
  type LeadStatus,
} from "@/lib/leads";
import { CloseIcon, LinkIcon, MailIcon, PhoneIcon, WhatsAppIcon } from "./lead-icons";

type Props = {
  lead: Lead | null; // null → adding a new lead
  defaultStatus: LeadStatus;
  today: string;
  onClose: () => void;
  onSave: (input: LeadInput) => Promise<string | null>; // returns an error message or null
  onDelete: () => Promise<string | null>;
};

type Draft = Record<keyof LeadInput, string>;

const spring = { type: "spring", stiffness: 380, damping: 38 } as const;

const inputClass =
  "h-11 w-full rounded-xl border border-line bg-base px-3.5 text-[15px] text-ink outline-none transition placeholder:text-muted/50 [color-scheme:dark] focus:border-accent focus:ring-4 focus:ring-accent/15";
const areaClass = `${inputClass} h-auto resize-none py-3 leading-relaxed`;

const money = (n: number | null) => (n == null ? "" : String(Number(n)));

function toDraft(lead: Lead | null, status: LeadStatus): Draft {
  return {
    clinic_name: lead?.clinic_name ?? "",
    doctor_name: lead?.doctor_name ?? "",
    phone: lead?.phone ?? "",
    email: lead?.email ?? "",
    city: lead?.city ?? "",
    country: lead?.country ?? "IN",
    status: lead?.status ?? status,
    next_follow_up: lead?.next_follow_up ?? "",
    notes: lead?.notes ?? "",
    demo_url: lead?.demo_url ?? "",
    quote_amount: money(lead?.quote_amount ?? null),
    quote_currency: lead?.quote_currency ?? "INR",
    care_plan_monthly: money(lead?.care_plan_monthly ?? null),
    quote_details: lead?.quote_details ?? "",
    billing_name: lead?.billing_name ?? "",
    billing_address: lead?.billing_address ?? "",
    tax_id: lead?.tax_id ?? "",
  };
}

// "25,000" / "₹ 25000" → 25000. "" → null. Anything else → NaN (shown as an error).
function parseMoney(text: string) {
  const t = text.replace(/[₹$,\s]/g, "");
  if (!t) return null;
  return /^\d+(\.\d{1,2})?$/.test(t) ? Number(t) : NaN;
}

// Slide-over panel to add or edit a lead: contact, pipeline, quote and billing.
export function LeadPanel({ lead, defaultStatus, today, onClose, onSave, onDelete }: Props) {
  const [draft, setDraft] = useState<Draft>(() => toDraft(lead, defaultStatus));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const confirmTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const set = (key: keyof LeadInput) => (value: string) => setDraft((d) => ({ ...d, [key]: value }));

  // Esc closes; the page behind doesn't scroll while the panel is open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      if (confirmTimer.current) clearTimeout(confirmTimer.current);
    };
  }, [onClose]);

  const quoteAmount = parseMoney(draft.quote_amount);
  const carePlan = parseMoney(draft.care_plan_monthly);
  const moneyError = Number.isNaN(quoteAmount) || Number.isNaN(carePlan);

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
      status: draft.status as LeadStatus,
      next_follow_up: draft.next_follow_up || null,
      notes: clean(draft.notes),
      demo_url: normalizeUrl(draft.demo_url) || null,
      quote_amount: quoteAmount,
      quote_currency: draft.quote_currency as Currency,
      care_plan_monthly: carePlan,
      quote_details: clean(draft.quote_details),
      billing_name: clean(draft.billing_name),
      billing_address: clean(draft.billing_address),
      tax_id: clean(draft.tax_id),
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

  // Switching country also switches the quote currency, until a price is typed.
  function pickCountry(c: Country) {
    setDraft((d) => ({
      ...d,
      country: c,
      quote_currency: d.quote_amount || d.care_plan_monthly ? d.quote_currency : c === "US" ? "USD" : "INR",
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
  const symbol = currency === "INR" ? "₹" : "$";
  const summary = moneyError
    ? null
    : quoteSummary({ quote_amount: quoteAmount, care_plan_monthly: carePlan, quote_currency: currency });
  const demoHref = normalizeUrl(draft.demo_url);

  return (
    <div className="fixed inset-0 z-50">
      <motion.div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      />
      <motion.aside
        role="dialog"
        aria-modal="true"
        aria-label={lead ? `Edit ${lead.clinic_name}` : "Add lead"}
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={spring}
        className="absolute inset-y-0 right-0 flex w-full flex-col border-l border-line bg-card sm:max-w-lg"
      >
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          {/* Header */}
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 pb-4 pt-[max(1rem,env(safe-area-inset-top))]">
            <div className="min-w-0">
              <h2 className="truncate text-lg font-semibold tracking-tight text-ink">
                {lead ? "Edit lead" : "New lead"}
              </h2>
              {summary && <p className="mt-0.5 text-xs font-medium text-chiffon">Quote · {summary}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-muted transition-colors hover:bg-base hover:text-ink"
            >
              <CloseIcon className="h-5 w-5" />
            </button>
          </div>

          {/* Fields */}
          <div className="min-h-0 flex-1 space-y-7 overflow-y-auto px-5 py-5">
            {lead && (lead.phone || lead.email || lead.demo_url) && (
              <div className={`grid gap-2 ${lead.demo_url ? "grid-cols-4" : "grid-cols-3"}`}>
                <ActionButton href={lead.phone ? whatsappLink(lead.phone, lead.country) : null} external label="WhatsApp">
                  <WhatsAppIcon className="h-5 w-5" />
                </ActionButton>
                <ActionButton href={lead.phone ? telLink(lead.phone, lead.country) : null} label="Call">
                  <PhoneIcon className="h-5 w-5" />
                </ActionButton>
                <ActionButton href={lead.email ? mailLink(lead.email) : null} label="Email">
                  <MailIcon className="h-5 w-5" />
                </ActionButton>
                {lead.demo_url && (
                  <ActionButton href={lead.demo_url} external label="Demo">
                    <LinkIcon className="h-5 w-5" />
                  </ActionButton>
                )}
              </div>
            )}

            {/* ---------- Clinic ---------- */}
            <Section title="Clinic">
              <Field label="Clinic name">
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
              <Field label="Doctor">
                <input
                  value={draft.doctor_name}
                  onChange={(e) => set("doctor_name")(e.target.value)}
                  placeholder="Dr. Mehta"
                  maxLength={120}
                  className={inputClass}
                />
              </Field>
              <div className="grid grid-cols-[1fr_auto] gap-3">
                <Field label="City">
                  <input
                    value={draft.city}
                    onChange={(e) => set("city")(e.target.value)}
                    placeholder="Mumbai"
                    maxLength={80}
                    className={inputClass}
                  />
                </Field>
                <Field label="Country" group>
                  <Segmented
                    id="panel-country"
                    options={["IN", "US"]}
                    value={country}
                    onChange={(c) => pickCountry(c as Country)}
                  />
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 sm:gap-3">
                <Field label="Phone">
                  <input
                    type="tel"
                    inputMode="tel"
                    value={draft.phone}
                    onChange={(e) => set("phone")(e.target.value)}
                    placeholder={country === "IN" ? "98200 12345" : "(555) 123-4567"}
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
                    placeholder="clinic@email.com"
                    maxLength={120}
                    className={inputClass}
                  />
                </Field>
              </div>
            </Section>

            {/* ---------- Pipeline ---------- */}
            <Section title="Pipeline">
              <Field label="Status" group>
                <div className="grid grid-cols-5 gap-1 rounded-xl border border-line bg-base p-1">
                  {STATUSES.map((s) => {
                    const active = draft.status === s.key;
                    return (
                      <button
                        key={s.key}
                        type="button"
                        onClick={() => set("status")(s.key)}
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
                        <span className="relative">{s.label}</span>
                      </button>
                    );
                  })}
                </div>
              </Field>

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
                    type="url"
                    inputMode="url"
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

            {/* ---------- Quote ---------- */}
            <Section title="Quote" note="What you quoted this clinic.">
              <div className="grid grid-cols-[1fr_auto] gap-3">
                <Field label="Website price">
                  <MoneyInput
                    symbol={symbol}
                    value={draft.quote_amount}
                    onChange={set("quote_amount")}
                    placeholder={currency === "INR" ? "25,000" : "1,500"}
                  />
                </Field>
                <Field label="Currency" group>
                  <Segmented
                    id="panel-currency"
                    options={["INR", "USD"]}
                    value={currency}
                    onChange={set("quote_currency")}
                  />
                </Field>
              </div>
              <Field label="Care plan / month">
                <MoneyInput
                  symbol={symbol}
                  value={draft.care_plan_monthly}
                  onChange={set("care_plan_monthly")}
                  placeholder={currency === "INR" ? "2,000" : "99"}
                />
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
              <Field label={country === "IN" ? "GSTIN" : "Tax ID / EIN"}>
                <input
                  value={draft.tax_id}
                  onChange={(e) => set("tax_id")(e.target.value.toUpperCase())}
                  placeholder={country === "IN" ? "27ABCDE1234F1Z5 (optional)" : "12-3456789 (optional)"}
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

          {/* Footer */}
          <div className="flex items-center gap-2 border-t border-line px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
            {lead && (
              <motion.button
                type="button"
                onClick={remove}
                disabled={saving}
                whileTap={{ scale: 0.96 }}
                className={`h-11 rounded-xl px-4 text-sm font-medium transition-colors disabled:opacity-40 ${
                  confirmDelete ? "bg-accent/15 text-accent-soft" : "text-muted hover:text-accent-soft"
                }`}
              >
                {confirmDelete ? "Tap again to delete" : "Delete"}
              </motion.button>
            )}
            <div className="ml-auto flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-11 rounded-xl px-4 text-sm text-muted transition-colors hover:text-ink"
              >
                Cancel
              </button>
              <motion.button
                type="submit"
                whileTap={{ scale: 0.96 }}
                disabled={saving || !draft.clinic_name.trim()}
                className="h-11 rounded-xl bg-accent px-6 text-sm font-semibold text-chiffon transition-colors hover:bg-accent-soft disabled:opacity-40"
              >
                {saving ? "Saving…" : lead ? "Save" : "Add lead"}
              </motion.button>
            </div>
          </div>
        </form>
      </motion.aside>
    </div>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between gap-3 border-b border-line pb-2">
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        {note && <span className="text-xs text-muted">{note}</span>}
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

// group → several controls under one heading (a <label> may only wrap one).
function Field({ label, group, children }: { label: string; group?: boolean; children: React.ReactNode }) {
  const Tag = group ? "div" : "label";
  return (
    <Tag className="block" {...(group ? { role: "group", "aria-label": label } : {})}>
      <span className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-muted">{label}</span>
      {children}
    </Tag>
  );
}

function Segmented({
  id,
  options,
  value,
  onChange,
}: {
  id: string;
  options: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex h-11 rounded-xl border border-line bg-base p-1">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          onClick={() => onChange(o)}
          aria-pressed={value === o}
          className={`relative min-w-12 rounded-lg px-2.5 text-sm font-semibold transition-colors ${
            value === o ? "text-chiffon" : "text-muted hover:text-ink"
          }`}
        >
          {value === o && (
            <motion.span layoutId={id} transition={spring} className="absolute inset-0 rounded-lg bg-accent" />
          )}
          <span className="relative">{o}</span>
        </button>
      ))}
    </div>
  );
}

function MoneyInput({
  symbol,
  value,
  onChange,
  placeholder,
}: {
  symbol: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <span className="relative block">
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] text-muted">
        {symbol}
      </span>
      <input
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        maxLength={15}
        className={`${inputClass} pl-8 tabular-nums`}
      />
    </span>
  );
}

function ActionButton({
  href,
  label,
  external,
  children,
}: {
  href: string | null;
  label: string;
  external?: boolean;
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
      whileTap={{ scale: 0.95 }}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className="flex h-14 flex-col items-center justify-center gap-1 rounded-xl border border-line bg-base/60 text-[11px] font-medium text-ink transition-colors hover:border-accent/60 hover:text-chiffon"
    >
      {children}
      {label}
    </motion.a>
  );
}
