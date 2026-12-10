"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useMemo, useRef, useState } from "react";
import { PanelHeader, SlideOver } from "@/components/ui/slide-over";
import { IMPORT_COLUMNS_HELP, readLeadsCSV, type ImportRow } from "@/lib/lead-import";
import { LEAD_COLUMNS, countryInfo, type Lead } from "@/lib/leads";
import { formatMoney, toINR, type Rates } from "@/lib/money";
import { createClient } from "@/lib/supabase/client";
import { MailIcon, UploadIcon, WhatsAppIcon } from "./lead-icons";

const BATCH = 50;
const ease = [0.22, 1, 0.36, 1] as const;

// Slide-over: pick a CSV → preview (duplicates skipped) → add them all as New leads.
export function ImportPanel({
  existing,
  today,
  rates,
  onImported,
  onClose,
}: {
  existing: Lead[];
  today: string;
  rates: Rates;
  onImported: (leads: Lead[]) => void;
  onClose: () => void;
}) {
  const supabase = useMemo(() => createClient(), []);
  const input = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [rows, setRows] = useState<ImportRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [added, setAdded] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);

  const ready = (rows ?? []).filter((r) => !r.skip);
  const skipped = (rows ?? []).filter((r) => r.skip);
  const hot = ready.filter((r) => r.lead.temperature === "hot").length;
  const pipeline = ready.reduce((n, r) => n + (r.lead.deal_value ? toINR(r.lead.deal_value, r.lead.currency, rates) : 0), 0);

  async function read(file: File | undefined) {
    if (!file) return;
    setError(null);
    setAdded(null);
    if (!/\.csv$/i.test(file.name) && file.type !== "text/csv") {
      setError("Pick a .csv file (in Google Sheets / Excel: File → Download → CSV).");
      return;
    }
    const res = readLeadsCSV(await file.text(), existing, today);
    setFileName(file.name);
    setRows(res.error ? null : res.rows);
    setError(res.error);
  }

  async function save() {
    if (!ready.length) return;
    setSaving(true);
    setError(null);
    const saved: Lead[] = [];
    for (let i = 0; i < ready.length; i += BATCH) {
      const { data, error } = await supabase
        .from("leads")
        .insert(ready.slice(i, i + BATCH).map((r) => r.lead))
        .select(LEAD_COLUMNS);
      if (error) {
        setError(
          saved.length
            ? `Added ${saved.length}, then the connection failed. Pick the file again: the ones already added are skipped.`
            : "Couldn't add the leads — check your connection.",
        );
        break;
      }
      saved.push(...((data ?? []) as unknown as Lead[]));
    }
    setSaving(false);
    if (saved.length) {
      onImported(saved);
      setAdded(saved.length);
      if (saved.length === ready.length) setRows(null);
    }
  }

  return (
    <SlideOver label="Import leads" onClose={onClose} wide>
      <PanelHeader
        title="Import leads"
        subtitle={rows ? `${ready.length} to add${skipped.length ? ` · ${skipped.length} skipped` : ""}` : undefined}
        onClose={onClose}
      />

      <div className="flex-1 overflow-y-auto px-5 py-5">
        <AnimatePresence initial={false}>
          {added !== null && (
            <motion.p
              role="status"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mb-4 rounded-xl border border-chiffon/30 bg-chiffon/10 px-4 py-3 text-sm text-chiffon"
            >
              ✓ {added} lead{added === 1 ? "" : "s"} added to <b>New</b>. First message is due today → they&apos;re in Today&apos;s Moves.
            </motion.p>
          )}
        </AnimatePresence>

        {/* ---------- file picker ---------- */}
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void read(e.dataTransfer.files[0]);
          }}
          className={`flex cursor-pointer flex-col items-center gap-2 rounded-2xl border border-dashed px-5 py-7 text-center transition-colors ${
            dragging ? "border-accent bg-accent/10" : "border-line hover:border-accent/60"
          }`}
        >
          <UploadIcon className="h-6 w-6 text-chiffon" />
          <span className="text-sm font-medium text-ink">{fileName ? fileName : "Choose a CSV file"}</span>
          <span className="text-xs text-muted">{fileName ? "Tap to pick another" : "or drop it here"}</span>
          <input
            ref={input}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(e) => {
              void read(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        {!rows && <p className="mt-3 text-[11px] leading-relaxed text-muted/80">Columns: {IMPORT_COLUMNS_HELP}. Leads already in the app (same name, phone or email) are skipped.</p>}

        {error && (
          <p role="alert" className="mt-4 rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-chiffon">
            {error}
          </p>
        )}

        {/* ---------- preview ---------- */}
        {rows && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease }}>
            <div className="mt-5 grid grid-cols-3 gap-2 text-center">
              <Stat label="To add" value={String(ready.length)} />
              <Stat label="Hot" value={String(hot)} />
              <Stat label="Deal value" value={pipeline ? formatMoney(Math.round(pipeline), "INR") : "—"} />
            </div>

            <ul className="mt-4 divide-y divide-line/70">
              {rows.map((r, i) => (
                <motion.li
                  key={r.line}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: Math.min(i, 20) * 0.015 }}
                  className={`flex items-center gap-3 py-2.5 ${r.skip ? "opacity-45" : ""}`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-medium text-ink">
                        {countryInfo(r.lead.country).flag} {r.lead.clinic_name || `Row ${r.line}`}
                      </span>
                      {r.lead.temperature === "hot" && !r.skip && (
                        <span className="shrink-0 rounded-full bg-accent/20 px-1.5 py-0.5 text-[10px] font-semibold text-accent-soft">Hot</span>
                      )}
                    </span>
                    <span className="block truncate text-xs text-muted">
                      {r.skip ?? ([r.lead.niche, r.lead.city, r.lead.doctor_name].filter(Boolean).join(" · ") || "—")}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5 text-muted">
                    {r.lead.phone && <WhatsAppIcon className="h-3.5 w-3.5" />}
                    {r.lead.email && <MailIcon className="h-3.5 w-3.5" />}
                    {!r.lead.phone && !r.lead.email && <span className="text-[10px]">DM</span>}
                  </span>
                  <span className="w-16 shrink-0 text-right text-xs tabular-nums text-muted">
                    {r.lead.deal_value ? formatMoney(r.lead.deal_value, r.lead.currency) : "—"}
                  </span>
                </motion.li>
              ))}
            </ul>
          </motion.div>
        )}
      </div>

      {/* ---------- footer ---------- */}
      <div className="border-t border-line px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
        {rows && ready.length > 0 ? (
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={save}
            disabled={saving}
            className="h-12 w-full rounded-xl bg-accent text-[15px] font-semibold text-chiffon shadow-[0_8px_24px_-12px_rgba(184,17,4,0.8)] transition-colors hover:bg-accent-soft disabled:opacity-60"
          >
            {saving ? "Adding…" : `Add ${ready.length} lead${ready.length === 1 ? "" : "s"}`}
          </motion.button>
        ) : (
          <button
            type="button"
            onClick={added !== null ? onClose : () => input.current?.click()}
            className="h-12 w-full rounded-xl border border-line text-[15px] font-medium text-ink transition-colors hover:border-accent/60"
          >
            {added !== null ? "Done" : rows ? "Nothing new to add · pick another file" : "Choose a CSV file"}
          </button>
        )}
      </div>
    </SlideOver>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line bg-base/50 px-2 py-3">
      <p className="truncate text-base font-semibold tabular-nums text-ink">{value}</p>
      <p className="text-[11px] text-muted">{label}</p>
    </div>
  );
}
