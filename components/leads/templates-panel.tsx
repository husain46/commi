"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useMemo, useRef, useState } from "react";
import { Field, Segmented, areaClass, inputClass } from "@/components/ui/form";
import { PanelHeader, SlideOver } from "@/components/ui/slide-over";
import { createClient } from "@/lib/supabase/client";
import {
  STARTER_TEMPLATES,
  TEMPLATE_COLUMNS,
  TEMPLATE_KINDS,
  VARIABLES,
  fillTemplate,
  kindLabel,
  type Channel,
  type Template,
  type TemplateInput,
  type TemplateKind,
} from "@/lib/templates";
import { MailIcon, PlusIcon, WhatsAppIcon } from "./lead-icons";

// What {variables} turn into in the preview.
const SAMPLE = {
  clinic_name: "Smile Dental",
  doctor_name: "Dr. Mehta",
  demo_url: "smiledental.dopeorca.com",
  city: "Mumbai",
  niche: "Dentist",
  quote_amount: 25000,
  care_plan_monthly: null,
  quote_currency: "INR" as const,
};

type Editing = Template | "new" | null;

// Slide-over to add / edit / delete WhatsApp + email templates.
export function TemplatesPanel({
  userId,
  templates,
  onChange,
  onClose,
}: {
  userId: string;
  templates: Template[];
  onChange: (next: Template[]) => void;
  onClose: () => void;
}) {
  const supabase = useMemo(() => createClient(), []);
  const [editing, setEditing] = useState<Editing>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function addStarters() {
    setBusy(true);
    setError(null);
    const { data, error } = await supabase
      .from("message_templates")
      .insert(STARTER_TEMPLATES.map((t) => ({ user_id: userId, ...t })))
      .select(TEMPLATE_COLUMNS);
    setBusy(false);
    if (error || !data) return setError("Couldn't add them — check your connection.");
    onChange([...templates, ...(data as Template[])]);
  }

  async function save(input: TemplateInput): Promise<string | null> {
    const id = editing && editing !== "new" ? editing.id : null;
    const query = id
      ? supabase.from("message_templates").update(input).eq("id", id)
      : supabase.from("message_templates").insert({ user_id: userId, ...input });
    const { data, error } = await query.select(TEMPLATE_COLUMNS).single();
    if (error || !data) return "Couldn't save — check your connection.";
    const saved = data as Template;
    onChange(id ? templates.map((t) => (t.id === id ? saved : t)) : [...templates, saved]);
    setEditing(null);
    return null;
  }

  async function remove(id: string): Promise<string | null> {
    const { error } = await supabase.from("message_templates").delete().eq("id", id);
    if (error) return "Couldn't delete — check your connection.";
    onChange(templates.filter((t) => t.id !== id));
    setEditing(null);
    return null;
  }

  // Grouped in the order Shahid uses them: first message → follow-ups → proposal → other.
  const sorted = [...templates].sort(
    (a, b) =>
      TEMPLATE_KINDS.findIndex((k) => k.key === a.kind) - TEMPLATE_KINDS.findIndex((k) => k.key === b.kind) ||
      a.channel.localeCompare(b.channel),
  );

  return (
    <SlideOver label="Message templates" onClose={onClose}>
      <PanelHeader
        title={editing === "new" ? "New template" : editing ? "Edit template" : "Message templates"}
        subtitle={editing ? undefined : "Use {name}, {business}, {demo_url} — filled in for each lead."}
        onClose={editing ? () => setEditing(null) : onClose}
      />

      {editing ? (
        <TemplateForm
          key={editing === "new" ? "new" : editing.id}
          template={editing === "new" ? null : editing}
          onSave={save}
          onDelete={editing === "new" ? undefined : () => remove(editing.id)}
          onBack={() => setEditing(null)}
        />
      ) : (
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-5">
          {templates.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line px-5 py-8 text-center">
              <p className="text-sm text-ink">No templates yet.</p>
              <p className="mt-1 text-sm text-muted">
                Start with 6 ready ones (first message, follow-up 1–3, proposal follow-up, first email) and edit them.
              </p>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                disabled={busy}
                onClick={addStarters}
                className="mt-5 h-11 rounded-xl bg-accent px-5 text-sm font-semibold text-chiffon transition-colors hover:bg-accent-soft disabled:opacity-50"
              >
                {busy ? "Adding…" : "Add starter templates"}
              </motion.button>
            </div>
          ) : (
            <ul className="space-y-2">
              {sorted.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => setEditing(t)}
                    className="block w-full rounded-xl border border-line bg-base/50 px-4 py-3 text-left transition-colors hover:bg-card-hover"
                  >
                    <span className="flex items-center gap-2">
                      {t.channel === "whatsapp" ? (
                        <WhatsAppIcon className="h-4 w-4 shrink-0 text-[#25D366]" />
                      ) : (
                        <MailIcon className="h-4 w-4 shrink-0 text-muted" />
                      )}
                      <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-ink">{t.name}</span>
                      <span className="shrink-0 rounded-full bg-line/70 px-2 py-0.5 text-[11px] font-medium text-muted">
                        {kindLabel(t.kind)}
                      </span>
                    </span>
                    <span className="mt-1 line-clamp-2 block text-xs leading-relaxed text-muted">{t.body}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {error && (
            <p role="alert" className="rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-chiffon">
              {error}
            </p>
          )}

          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => setEditing("new")}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-line text-sm font-medium text-ink transition-colors hover:border-accent/60 hover:text-chiffon"
          >
            <PlusIcon />
            New template
          </motion.button>
        </div>
      )}
    </SlideOver>
  );
}

function TemplateForm({
  template,
  onSave,
  onDelete,
  onBack,
}: {
  template: Template | null;
  onSave: (input: TemplateInput) => Promise<string | null>;
  onDelete?: () => Promise<string | null>;
  onBack: () => void;
}) {
  const [kind, setKind] = useState<TemplateKind>(template?.kind ?? "first");
  const [channel, setChannel] = useState<Channel>(template?.channel ?? "whatsapp");
  const [name, setName] = useState(template?.name ?? "");
  const [subject, setSubject] = useState(template?.subject ?? "");
  const [body, setBody] = useState(template?.body ?? "");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  // Tap a variable → inserted where the cursor is.
  function insert(key: string) {
    const el = bodyRef.current;
    const token = `{${key}}`;
    const start = el?.selectionStart ?? body.length;
    const end = el?.selectionEnd ?? body.length;
    setBody(body.slice(0, start) + token + body.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + token.length, start + token.length);
    });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim() || saving) return;
    setSaving(true);
    setError(null);
    const err = await onSave({
      name: name.trim() || kindLabel(kind),
      kind,
      channel,
      subject: channel === "email" ? subject.trim() || null : null,
      body: body.trim(),
    });
    setSaving(false);
    if (err) setError(err);
  }

  async function remove() {
    if (!onDelete) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      setTimeout(() => setConfirmDelete(false), 3000);
      return;
    }
    setSaving(true);
    const err = await onDelete();
    setSaving(false);
    if (err) setError(err);
  }

  return (
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5">
        <Field label="Send by" group>
          <Segmented
            id="template-channel"
            full
            options={[
              { value: "whatsapp", label: "WhatsApp" },
              { value: "email", label: "Email" },
            ]}
            value={channel}
            onChange={setChannel}
          />
        </Field>

        <Field label="Used for" group>
          <div className="flex flex-wrap gap-1.5">
            {TEMPLATE_KINDS.map((k) => (
              <button
                key={k.key}
                type="button"
                onClick={() => setKind(k.key)}
                aria-pressed={kind === k.key}
                className={`h-9 rounded-full border px-3 text-xs font-medium transition-colors ${
                  kind === k.key ? "border-accent bg-accent/15 text-chiffon" : "border-line text-muted hover:text-ink"
                }`}
              >
                {k.label}
              </button>
            ))}
          </div>
        </Field>

        <Field label="Name">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={kindLabel(kind)}
            maxLength={80}
            className={inputClass}
          />
        </Field>

        <AnimatePresence initial={false}>
          {channel === "email" && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <Field label="Subject">
                <input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="A new website for {business}"
                  maxLength={200}
                  className={inputClass}
                />
              </Field>
            </motion.div>
          )}
        </AnimatePresence>

        <Field label="Message">
          <textarea
            ref={bodyRef}
            required
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={6}
            maxLength={3000}
            placeholder="Hi {name}, I made a quick demo for {business}: {demo_url}"
            className={areaClass}
          />
        </Field>
        <div className="-mt-1 flex flex-wrap gap-1.5" role="group" aria-label="Insert a variable">
          {VARIABLES.map((v) => (
            <button
              key={v.key}
              type="button"
              title={v.hint}
              onClick={() => insert(v.key)}
              className="h-8 rounded-lg border border-line bg-base px-2.5 font-mono text-[11px] text-muted transition-colors hover:border-accent/50 hover:text-chiffon"
            >
              {`{${v.key}}`}
            </button>
          ))}
        </div>

        {body.trim() && (
          <div className="rounded-xl border border-line bg-base/60 p-3.5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted">Preview</p>
            {channel === "email" && subject.trim() && (
              <p className="mt-2 text-sm font-medium text-ink">{fillTemplate(subject, SAMPLE)}</p>
            )}
            <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-ink/90">{fillTemplate(body, SAMPLE)}</p>
          </div>
        )}

        {error && (
          <p role="alert" className="rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-chiffon">
            {error}
          </p>
        )}
      </div>

      <div className="flex items-center gap-2 border-t border-line px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
        {onDelete && (
          <button
            type="button"
            onClick={remove}
            disabled={saving}
            className={`h-11 rounded-xl px-4 text-sm font-medium transition-colors disabled:opacity-40 ${
              confirmDelete ? "bg-accent/15 text-accent-soft" : "text-muted hover:text-accent-soft"
            }`}
          >
            {confirmDelete ? "Tap again to delete" : "Delete"}
          </button>
        )}
        <div className="ml-auto flex gap-2">
          <button type="button" onClick={onBack} className="h-11 rounded-xl px-4 text-sm text-muted transition-colors hover:text-ink">
            Back
          </button>
          <motion.button
            type="submit"
            whileTap={{ scale: 0.96 }}
            disabled={saving || !body.trim()}
            className="h-11 rounded-xl bg-accent px-6 text-sm font-semibold text-chiffon transition-colors hover:bg-accent-soft disabled:opacity-40"
          >
            {saving ? "Saving…" : "Save"}
          </motion.button>
        </div>
      </div>
    </form>
  );
}
