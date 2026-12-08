# PROGRESS — what exists now

Updated after each step of `FINAL-PLAN.md`. Last update: **Step A** (2026-12-08).

## Done

| Step | What |
| --- | --- |
| 1–6 (original) | Login, app shell + page transitions, Today (Deen + Work), Leads, Money, PWA + Vercel |
| A | Audit of the cut-off UPGRADE step 7 + follow-ups finished |

## Pages

- `/login` — email + password (Supabase).
- `/` — Today: Deen card (5 prayers + Quran, editable times), counters (manual WhatsApp/calls/emails), **Follow-ups today** (They replied first → overdue → today, with badges + last contact), tasks.
- `/leads` — board (desktop, drag + drop) / tabs (phone). Stages New → Talking → Demo → Won / Lost. Search, IN/US filter.
  - Every card: **Your move / Waiting on them / Overdue** badge, Hot tag, "Last: WhatsApp · 2 days ago · Follow-up 2 of 3", one-tap WhatsApp/Call/Email (auto-logs), Log button, "Move to Lost?" after 3 unanswered follow-ups.
  - Lead panel: contact + Business/Contact name, pipeline, demo link, quote, billing, notes, **They replied** button, **Log** box (WhatsApp/Call/Email/Demo sent/Meeting/Note + note), **timeline** with date + time.
- `/money` — income vs goal, payments, care plans, settings modal (goal, USD rate, targets).

## Follow-up rules (`lib/activity.ts`)

- WhatsApp / Call / Email / Demo sent → logs activity, `waiting_on = them`, `follow_up_count + 1`, next follow-up +2 / +4 / +7 days.
- 3rd follow-up with no reply → `temperature = cold` + one-tap "Move to Lost".
- They replied → `waiting_on = me`, hot, count reset, follow-up = today (top of Today list), New → Talking.
- Same button tapped twice within 5 min only counts once.

## Database

- `supabase/schema.sql` — full schema. Changes go in `supabase/migrations/`:
  - `001_followups.sql` — lead tracking columns + `activities` table (RLS).
- Tables: `deen_log`, `daily_work`, `tasks`, `leads`, `payments`, `settings`, `activities`.

## Key files

- `lib/activity.ts` — activity types, follow-up logic, labels, badges.
- `lib/leads.ts` — Lead type, columns, sort, phone/WhatsApp links.
- `components/leads/` — board, card, panel, `lead-timeline.tsx` (follow-up block + timeline), `lead-badge.tsx`.
- `components/work/follow-ups-card.tsx` — Today follow-ups list.

## Next

Step B — Leads that help close deals (countries IN/US/CA, niche, source, deal value, Proposal stage, templates, filters).
