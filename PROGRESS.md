# PROGRESS — what exists now

Updated after each step of `FINAL-PLAN.md`. Last update: **Step B** (2026-12-08).

## Done

| Step | What |
| --- | --- |
| 1–6 (original) | Login, app shell + page transitions, Today (Deen + Work), Leads, Money, PWA + Vercel |
| A | Audit of the cut-off UPGRADE step 7 + follow-ups finished |
| B | Leads that close deals: IN/US/CA, niche, source, deal value, Proposal stage, lost reason, message templates, filters |

## Pages

- `/login` — email + password (Supabase).
- `/` — Today: Deen card (5 prayers + Quran, editable times), counters (manual WhatsApp/calls/emails), **Follow-ups today** (They replied first → overdue → today, with badges + last contact), tasks.
- `/leads` — board (desktop, 6 columns, drag + drop) / tabs (phone). Stages **New → Talking → Demo sent → Proposal sent → Won / Lost**, each with count + ₹ value (proposal price, else deal estimate, converted to INR).
  - Filters: country (All 🇮🇳 🇺🇸 🇨🇦), niche, stage (desktop), **Your move**, **Overdue**, Clear. Search covers name, contact, niche, city, source, phone, email, notes.
  - URL filters for links: `/leads?lead=<id>`, `?stage=proposal`, `?filter=overdue|your-move`.
  - Every card: flag, contact · niche · city, badge, Hot tag, last contact / follow-up count (or lost reason), price or `~` deal estimate, one-tap WhatsApp/Call/Email. WhatsApp/Email open **with the right template filled in** (red dot = template ready) and auto-log.
  - Moving a lead to **Proposal sent** logs "Proposal sent" (date = today, next follow-up set); no price yet → panel opens on the price box.
  - Lead panel: **Send a message** (suggested template = "Next" + all others), They replied, Log, timeline; Business (name, contact, niche + source with suggestions from past values, country, city, phone, email); Pipeline (stage, why lost, next follow-up, demo link, deal value + INR/USD/CAD); Proposal (price, care plan, sent on, what's included); Billing (GSTIN / EIN / GST-HST by country); notes.
  - **Templates** button → add/edit/delete WhatsApp + email templates (first message, follow-up 1/2/3, proposal follow-up, other) with `{name}` `{business}` `{demo_url}` `{city}` `{niche}` `{price}` + live preview. "Add starter templates" adds 6 ready ones.
- `/money` — income vs goal, payments (INR/USD/CAD), care plans, settings modal (goal, USD + CAD rates, targets).

## Follow-up rules (`lib/activity.ts`)

- WhatsApp / Call / Email / Demo sent → logs activity, `waiting_on = them`, `follow_up_count + 1`, next follow-up +2 / +4 / +7 days.
- 3rd follow-up with no reply → `temperature = cold` + one-tap "Move to Lost".
- They replied → `waiting_on = me`, hot, count reset, follow-up = today (top of Today list), New → Talking.
- Proposal sent → counts as a follow-up + moves to Proposal + `quote_sent_at = today`.
- "Move to Lost" after 3 follow-ups saves lost reason "No reply".

## Templates (`lib/templates.ts`)

- Suggested template: Proposal stage → Proposal follow-up · never contacted → First message · else Follow-up N (N = follow-ups sent, max 3) · "Your move" → none (write your own).
- Sending logs a WhatsApp/Email activity with note "Template: <name>".
- Same button tapped twice within 5 min only counts once.

## Database

- `supabase/schema.sql` — full schema. Changes go in `supabase/migrations/`:
  - `001_followups.sql` — lead tracking columns + `activities` table (RLS).
  - `002_leads_deals.sql` — country CA, stage `proposal`, CAD everywhere, `niche`, `source`, `lost_reason`, `quote_sent_at`, `settings.cad_to_inr`, activity `proposal_sent`, `message_templates` table (RLS).
- Tables: `deen_log`, `daily_work`, `tasks`, `leads`, `payments`, `settings`, `activities`, `message_templates`.

## Key files

- `lib/activity.ts` — activity types, follow-up logic, labels, badges.
- `lib/leads.ts` — Lead type, stages, countries, value in INR, suggestions, sort, phone/WhatsApp/mail links (with prefilled text).
- `lib/money.ts` — currencies (INR/USD/CAD), `toINR(amount, currency, rates)`, formatting.
- `lib/templates.ts` — template kinds, variables, fill, suggested template, starter set.
- `components/leads/` — board, card, panel, `lead-timeline.tsx` (follow-up block + timeline), `lead-badge.tsx`, `templates-panel.tsx` (manage templates), `template-sender.tsx` (send from a lead).
- `components/work/follow-ups-card.tsx` — Today follow-ups list.

## Next

Step C — Command Center (home page: Now card, Deen row, targets, Today's Moves, goal tracker, money waiting, pipeline, gone cold).
