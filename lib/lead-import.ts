// Import leads from a CSV file: parse, map columns, skip duplicates.
// Safe to import from server and client.

import { countryInfo, isCurrencyCode } from "./countries";
import { STATUSES, isOpen, type Lead, type LeadStatus, type Temperature } from "./leads";

// RFC 4180 CSV: quoted fields, "" inside quotes, line breaks inside quotes, CRLF, BOM.
export function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const s = text.replace(/^﻿/, "");
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"') {
        if (s[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && s[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += ch;
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

// Column names we understand (header → lead field). Case, spaces and dashes don't matter.
const ALIASES: Record<string, string[]> = {
  business: ["business_name", "business", "clinic_name", "company", "brand", "name"],
  contact: ["contact_name", "contact", "doctor_name", "owner", "founder"],
  phone: ["phone", "whatsapp", "mobile", "phone_number"],
  email: ["email", "email_address"],
  city: ["city", "location"],
  country: ["country", "country_code"],
  currency: ["currency"],
  niche: ["niche", "industry", "category"],
  source: ["source"],
  deal: ["deal_value", "deal", "value", "budget"],
  temperature: ["temperature", "temp", "priority"],
  status: ["status", "stage"],
  instagram: ["instagram", "ig", "insta"],
  website: ["website", "site", "url", "demo_url"],
  dm: ["opening_dm", "opening_message", "first_message", "dm"],
  notes: ["notes", "note"],
  follow_up: ["next_follow_up", "follow_up", "follow_up_date"],
};

export const IMPORT_COLUMNS_HELP =
  "business_name (needed), contact_name, phone, email, city, country, currency, niche, source, deal_value, temperature, status, instagram, website, opening_dm, notes";

const key = (h: string) => h.trim().toLowerCase().replace(/[\s-]+/g, "_");

export type ImportInsert = {
  clinic_name: string;
  doctor_name: string | null;
  phone: string | null;
  email: string | null;
  city: string | null;
  country: string;
  niche: string | null;
  source: string | null;
  status: LeadStatus;
  next_follow_up: string | null;
  notes: string | null;
  deal_value: number | null;
  currency: string;
  quote_currency: string;
  temperature: Temperature;
};

export type ImportRow = {
  line: number; // row number in the file (header = 1)
  lead: ImportInsert;
  skip: string | null; // why it won't be imported
};

const clean = (v: string | undefined) => {
  const t = (v ?? "").trim();
  return t === "" ? null : t;
};

// "₹30,000" / "30k" / "30000" → 30000
function amount(v: string | null) {
  if (!v) return null;
  const k = /k$/i.test(v.trim());
  const n = Number(v.replace(/[^\d.]/g, ""));
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(k ? n * 1000 : n);
}

function status(v: string | null): LeadStatus {
  const s = (v ?? "").toLowerCase().replace(/[\s_-]+/g, " ").trim();
  if (s === "demo sent") return "demo";
  if (s === "proposal sent") return "proposal";
  return STATUSES.find((x) => x.key === s || x.label.toLowerCase() === s)?.key ?? "new";
}

function temperature(v: string | null): Temperature {
  const s = (v ?? "").toLowerCase();
  return s === "hot" || s === "cold" ? s : "warm";
}

// Placeholders like "Country not stated" / "Unknown" are left empty.
const placeholder = (v: string | null) => (v && /not stated|^unknown$|^n\/?a$|^none$/i.test(v) ? null : v);

// Notes = the file's notes, plus Instagram / website / opening DM when the notes don't have them yet.
function buildNotes(notes: string | null, extra: { instagram: string | null; website: string | null; dm: string | null }) {
  const out = notes ? [notes] : [];
  const has = (s: string) => (notes ?? "").toLowerCase().includes(s.toLowerCase());
  if (extra.instagram && !has(extra.instagram)) out.push(`IG: ${extra.instagram}`);
  if (extra.website && !has(extra.website)) out.push(`Website: ${extra.website}`);
  if (extra.dm && !has(extra.dm)) out.push(`Opening DM: ${extra.dm}`);
  return out.length ? out.join("\n") : null;
}

const nameKey = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const phoneKey = (s: string | null) => {
  const d = (s ?? "").replace(/\D/g, "");
  return d.length >= 8 ? d.slice(-10) : null;
};

// File text → rows ready to insert (duplicates marked, not dropped, so the preview can show them).
export function readLeadsCSV(
  text: string,
  existing: Pick<Lead, "clinic_name" | "phone" | "email">[],
  today: string,
): { rows: ImportRow[]; error: string | null } {
  const table = parseCSV(text);
  if (table.length < 2) return { rows: [], error: "The file is empty or has only a header row." };

  const header = table[0].map(key);
  const col: Record<string, number> = {};
  for (const [field, names] of Object.entries(ALIASES)) {
    const i = header.findIndex((h) => names.includes(h));
    if (i >= 0) col[field] = i;
  }
  if (col.business === undefined) return { rows: [], error: "No business_name column found. First row must be the column names." };

  const names = new Set(existing.map((l) => nameKey(l.clinic_name)));
  const phones = new Set(existing.map((l) => phoneKey(l.phone)).filter(Boolean));
  const emails = new Set(existing.map((l) => l.email?.toLowerCase()).filter(Boolean));
  const seenNames = new Set<string>();
  const seenPhones = new Set<string>();

  const rows = table.slice(1).map((cells, i): ImportRow => {
    const get = (f: string) => (col[f] === undefined ? null : clean(cells[col[f]]));
    const business = get("business") ?? "";
    const rawCountry = (get("country") ?? "").toUpperCase();
    const country = /^[A-Z]{2}$/.test(rawCountry) ? rawCountry : "IN";
    const rawCurrency = (get("currency") ?? "").toUpperCase();
    const currency = isCurrencyCode(rawCurrency) ? rawCurrency : countryInfo(country).currency || "INR";
    const st = status(get("status"));
    const due = get("follow_up");
    const phone = get("phone");
    const email = get("email");

    const lead: ImportInsert = {
      clinic_name: business,
      doctor_name: get("contact"),
      phone,
      email: email && /@/.test(email) ? email : null,
      city: placeholder(get("city")),
      country,
      niche: get("niche"),
      source: get("source"),
      status: st,
      next_follow_up: !isOpen(st) ? null : due && /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : today,
      notes: buildNotes(get("notes"), { instagram: get("instagram"), website: get("website"), dm: get("dm") }),
      deal_value: amount(get("deal")),
      currency,
      quote_currency: currency,
      temperature: temperature(get("temperature")),
    };

    const nk = nameKey(business);
    const pk = phoneKey(phone);
    let skip: string | null = null;
    if (!business) skip = "No business name";
    else if (names.has(nk) || (pk && phones.has(pk)) || (lead.email && emails.has(lead.email.toLowerCase())))
      skip = "Already in your leads";
    else if (seenNames.has(nk) || (pk && seenPhones.has(pk))) skip = "Twice in this file";
    if (!skip) {
      seenNames.add(nk);
      if (pk) seenPhones.add(pk);
    }
    return { line: i + 2, lead, skip };
  });

  return { rows, error: rows.length ? null : "No leads found in the file." };
}
