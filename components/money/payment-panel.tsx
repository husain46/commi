"use client";

import { useEffect, useRef, useState } from "react";
import { Field, MoneyInput, Section, Segmented, inputClass, parseMoney } from "@/components/ui/form";
import { SearchSelect } from "@/components/ui/search-select";
import { PanelFooter, PanelHeader, SlideOver } from "@/components/ui/slide-over";
import { CURRENCY_OPTIONS, customCurrency } from "@/lib/countries";
import { quoteSummary, quoteSummaryINR } from "@/lib/leads";
import {
  currencySymbol,
  inrHint,
  type Currency,
  type Payment,
  type PaymentInput,
  type PaymentStatus,
  type PaymentType,
  type Rates,
} from "@/lib/money";
import type { LeadOption } from "./money-board";

type Props = {
  payment: Payment | null; // null → adding a new payment
  defaultStatus: PaymentStatus;
  leads: LeadOption[];
  rates: Rates; // live ₹ rates → "≈ ₹…" under the amount
  today: string;
  onClose: () => void;
  onSave: (input: PaymentInput) => Promise<string | null>;
  onDelete: () => Promise<string | null>;
};

type Draft = {
  client_name: string;
  lead_id: string;
  amount: string;
  currency: Currency;
  type: PaymentType;
  status: PaymentStatus;
  due_date: string;
  paid_date: string;
};

// The lead's quoted price for this kind of payment (website or monthly care plan).
function quoteFor(lead: LeadOption | undefined, type: PaymentType) {
  if (!lead) return null;
  const v = type === "website" ? lead.quote_amount : lead.care_plan_monthly;
  return v == null ? null : String(Number(v));
}

export function PaymentPanel({ payment, defaultStatus, leads, rates, today, onClose, onSave, onDelete }: Props) {
  const [draft, setDraft] = useState<Draft>(() => ({
    client_name: payment?.client_name ?? "",
    lead_id: payment?.lead_id ?? "",
    amount: payment ? String(Number(payment.amount)) : "",
    currency: payment?.currency ?? "INR",
    type: payment?.type ?? "website",
    status: payment?.status ?? defaultStatus,
    due_date: payment?.due_date ?? "",
    paid_date: payment?.paid_date ?? (defaultStatus === "paid" ? today : ""),
  }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const confirmTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (confirmTimer.current) clearTimeout(confirmTimer.current);
  }, []);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const lead = leads.find((l) => l.id === draft.lead_id);
  const leadName = (l: LeadOption) => l.billing_name || l.clinic_name;

  // Picking a lead fills the client name, currency and amount from its quote.
  function pickLead(id: string) {
    setDraft((d) => {
      const prev = leads.find((l) => l.id === d.lead_id);
      const next = leads.find((l) => l.id === id);
      const nameWasAuto = !d.client_name || (prev && d.client_name === leadName(prev));
      const amountWasAuto = !d.amount || d.amount === quoteFor(prev, d.type);
      return {
        ...d,
        lead_id: id,
        client_name: next && nameWasAuto ? leadName(next) : d.client_name,
        currency: next && amountWasAuto ? next.quote_currency : d.currency,
        amount: next && amountWasAuto ? (quoteFor(next, d.type) ?? d.amount) : d.amount,
      };
    });
  }

  // Website ↔ care plan swaps in the matching quoted price.
  function pickType(type: PaymentType) {
    setDraft((d) => {
      const amountWasAuto = !d.amount || d.amount === quoteFor(lead, d.type);
      return { ...d, type, amount: amountWasAuto ? (quoteFor(lead, type) ?? d.amount) : d.amount };
    });
  }

  function pickStatus(status: PaymentStatus) {
    setDraft((d) => ({ ...d, status, paid_date: status === "paid" ? d.paid_date || today : "" }));
  }

  const amount = parseMoney(draft.amount);
  const canSave = Boolean(draft.client_name.trim()) && amount !== null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSave || saving) return;
    if (Number.isNaN(amount)) {
      setError("Amount must be a number, e.g. 25000 or 1499.50.");
      return;
    }
    setSaving(true);
    setError(null);
    const err = await onSave({
      client_name: draft.client_name.trim(),
      lead_id: draft.lead_id || null,
      amount: amount as number,
      currency: draft.currency,
      type: draft.type,
      status: draft.status,
      due_date: draft.due_date || null,
      paid_date: draft.status === "paid" ? draft.paid_date || today : null,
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

  const symbol = currencySymbol(draft.currency);
  const leadQuote = lead ? quoteSummary(lead) : null;
  const leadQuoteINR = lead ? quoteSummaryINR(lead, rates) : null;
  const amountINR = amount !== null && !Number.isNaN(amount) ? inrHint(amount, draft.currency, rates) : null;

  return (
    <SlideOver label={payment ? `Edit payment from ${payment.client_name}` : "Add payment"} onClose={onClose}>
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <PanelHeader title={payment ? "Edit payment" : "New payment"} onClose={onClose} />

        <div className="min-h-0 flex-1 space-y-7 overflow-y-auto px-5 py-5">
          <Section title="Client">
            <Field label="Lead (optional)">
              <select value={draft.lead_id} onChange={(e) => pickLead(e.target.value)} className={inputClass}>
                <option value="">No lead</option>
                {leads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.clinic_name}
                  </option>
                ))}
              </select>
              {leadQuote && (
                <span className="mt-1.5 block text-xs text-chiffon/80">
                  Quoted · {leadQuote}
                  {leadQuoteINR && <span className="ml-1.5 text-muted">{leadQuoteINR}</span>}
                </span>
              )}
            </Field>
            <Field label="Client name">
              <input
                required
                autoFocus={!payment}
                value={draft.client_name}
                onChange={(e) => set("client_name", e.target.value)}
                placeholder="Smile Dental Care"
                maxLength={160}
                className={inputClass}
              />
            </Field>
          </Section>

          <Section title="Payment">
            <Field label="Type" group>
              <Segmented
                id="payment-type"
                full
                options={[
                  { value: "website", label: "Website" },
                  { value: "care_plan", label: "Care plan" },
                ]}
                value={draft.type}
                onChange={pickType}
              />
            </Field>
            <div className="grid grid-cols-[1fr_8.5rem] gap-3">
              <Field label="Amount">
                <MoneyInput
                  symbol={symbol}
                  value={draft.amount}
                  onChange={(v) => set("amount", v)}
                  placeholder={draft.currency === "INR" ? "25,000" : "1,500"}
                />
                {amountINR && <span className="mt-1 block text-xs tabular-nums text-muted">{amountINR}</span>}
              </Field>
              <Field label="Currency" group>
                <SearchSelect
                  label="Currency"
                  value={draft.currency}
                  options={CURRENCY_OPTIONS}
                  onChange={(c) => set("currency", c)}
                  placeholder="USD, euro…"
                  custom={customCurrency}
                  compact
                />
              </Field>
            </div>
            <Field label="Status" group>
              <Segmented
                id="payment-status"
                full
                options={[
                  { value: "pending", label: "Pending" },
                  { value: "paid", label: "Paid" },
                ]}
                value={draft.status}
                onChange={pickStatus}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Due date">
                <input
                  type="date"
                  value={draft.due_date}
                  onChange={(e) => set("due_date", e.target.value)}
                  className={inputClass}
                />
              </Field>
              {draft.status === "paid" && (
                <Field label="Paid on">
                  <input
                    type="date"
                    value={draft.paid_date}
                    onChange={(e) => set("paid_date", e.target.value)}
                    className={inputClass}
                  />
                </Field>
              )}
            </div>
          </Section>

          {error && (
            <p role="alert" className="rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-chiffon">
              {error}
            </p>
          )}
        </div>

        <PanelFooter
          saving={saving}
          canSave={canSave}
          saveLabel={payment ? "Save" : "Add payment"}
          onCancel={onClose}
          onDelete={payment ? remove : undefined}
          confirmDelete={confirmDelete}
        />
      </form>
    </SlideOver>
  );
}
