# PROGRESS — what exists now

Updated after each step of `FINAL-PLAN.md`. Last update: **Step C — Command Center** (2026-12-08).

## Done

| Step | What |
| --- | --- |
| 1–6 (original) | Login, app shell + page transitions, Today (Deen + Work), Leads, Money, PWA + Vercel |
| A | Audit of the cut-off UPGRADE step 7 + follow-ups finished |
| B | Leads that close deals: IN/US/CA, niche, source, deal value, Proposal stage, lost reason, message templates, filters |
| B+ | Any country (searchable, flag + name, auto-currency), any currency code, live ₹ rates cached daily, "≈ ₹…" under every foreign amount |
| C | Command Center home page: Now, Deen row, targets rings, Today's Moves, goal tracker, money waiting, pipeline, gone cold + monthly goals |

## Pages

- `/login` — email + password (Supabase).
- `/` — **Command Center** (nav: Home). Greeting by IST time + date. Phone: one column 1→8. Laptop: actions left, money right. All data loaded once per request (`components/home/load-home.ts`, React `cache`), each card streams with its own skeleton.
  1. **Now** — today's tasks; first open one is highlighted "Do this now" (time blocks come in Step D).
  2. **Deen row** — 5 prayers + Quran as tick chips with today's times, next prayer countdown, streak, Edit times, Quran note (shows once Quran is ticked). Reloads itself at 12 AM IST.
  3. **Today's targets** — animated rings: Messages (WhatsApp + email + demo/proposal sent) vs WhatsApp+email targets, Calls vs call target, Follow-ups cleared X/Y. Counted from today's `activities`; "+ Add extra" adds manual counts (saved in `daily_work`).
  4. **Today's Moves** — They replied → overdue (oldest first) → due today. One-tap WhatsApp (template filled in) / Call / Email logs the activity, sets next follow-up, the lead slides out and the rings fill. Tap the name → opens the lead.
  5. **Goal tracker** — ₹ paid this month vs this month's goal, days left, "Need ₹X more = Y deals at your average deal size" (avg of won leads → else paid website payments → else open leads), ₹/day.
  6. **Money waiting** — pending payments (overdue in amber) + open proposals (biggest first, "Sent Nd ago"), total in ₹.
  7. **Pipeline** — count + ₹ per stage (New → Won), tap → `/leads?stage=…`.
  8. **Gone cold** — open leads with no contact 7+ days (not already in Today's Moves), quietest first.
- `/leads` — board (desktop, 6 columns, drag + drop) / tabs (phone). Stages **New → Talking → Demo sent → Proposal sent → Won / Lost**, each with count + ₹ value (proposal price, else deal estimate, converted to INR).
  - Filters: country (All + flags of countries you actually have leads in), niche, stage (desktop), **Your move**, **Overdue**, Clear. Search covers name, contact, niche, city, source, phone, email, notes.
  - URL filters for links: `/leads?lead=<id>`, `?stage=proposal`, `?filter=overdue|your-move`.
  - Every card: flag, contact · niche · city, badge, Hot tag, last contact / follow-up count (or lost reason), price or `~` deal estimate, one-tap WhatsApp/Call/Email. WhatsApp/Email open **with the right template filled in** (red dot = template ready) and auto-log.
  - Moving a lead to **Proposal sent** logs "Proposal sent" (date = today, next follow-up set); no price yet → panel opens on the price box.
  - Lead panel: **Send a message** (suggested template = "Next" + all others), They replied, Log, timeline; Business (name, contact, niche + source with suggestions from past values, **country = searchable dropdown, any country**, city, phone, email); Pipeline (stage, why lost, next follow-up, demo link, deal value + **any currency** (searchable, any 3-letter code)); Proposal (price, care plan, sent on, what's included); Billing (GSTIN / EIN / GST-HST / VAT / TRN / ABN by country); notes.
  - Picking a country picks its currency (can still change it). WhatsApp/call links add that country's dial code.
  - **≈ ₹** in small grey under every foreign amount: panel header line, deal value, website price, care plan, lead cards. Column totals are ₹ at live rates.
  - **Templates** button → add/edit/delete WhatsApp + email templates (first message, follow-up 1/2/3, proposal follow-up, other) with `{name}` `{business}` `{demo_url}` `{city}` `{niche}` `{price}` + live preview. "Add starter templates" adds 6 ready ones.
- `/money` — income vs this month's goal (from `monthly_goals`; saving the goal in Settings saves it for this month too), payments (any currency, ≈ ₹ under foreign amounts), care plans, settings modal (goal, targets, **"Rates updated: <time>" + Refresh**, "Rates by ExchangeRate-API" credit). Manual USD/CAD rate fields removed.

## Currency rates (`lib/fx.ts`)

- Source: `https://open.er-api.com/v6/latest/INR` (free, no key). Stored in `fx_rates` (`currency`, `rate_to_inr` = ₹ per 1 unit, `updated_at`).
- Fetched on first page load of each IST day (Leads or Money), max once a day; Refresh in Settings forces it (`lib/fx-actions.ts`).
- Fetch fails → last saved rates. Never fetched + fetch fails → built-in fallback (USD 85, CAD 61).
- Old `settings.usd_to_inr` / `cad_to_inr` columns kept, not used.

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
  - `003_any_country_fx.sql` — any ISO country / currency code (checks loosened), `fx_rates` table (RLS).
  - `004_monthly_goals.sql` — `monthly_goals` (`month` 'YYYY-MM', `goal_inr`, RLS), December 2026 = ₹1,00,000. Without it the app falls back to `settings.monthly_goal_inr`.
- Tables: `deen_log`, `daily_work`, `tasks`, `leads`, `payments`, `settings`, `activities`, `message_templates`, `fx_rates`, `monthly_goals`.

## Key files

- `lib/activity.ts` — activity types, follow-up logic, labels, badges.
- `lib/leads.ts` — Lead type, stages, countries, value in INR, suggestions, sort, phone/WhatsApp/mail links (with prefilled text).
- `lib/money.ts` — any currency, `Rates` map, `toINR`, `inrHint` ("≈ ₹…"), `currencySymbol`, formatting.
- `lib/countries.ts` — every country (code → currency + dial code), flags/names via Intl, dropdown options.
- `lib/fx.ts` / `lib/fx-actions.ts` — live rates load + daily cache / Refresh action.
- `components/ui/search-select.tsx` — searchable dropdown (country, currency).
- `lib/templates.ts` — template kinds, variables, fill, suggested template, starter set.
- `components/leads/` — board, card, panel, `lead-timeline.tsx` (follow-up block + timeline), `lead-badge.tsx`, `templates-panel.tsx` (manage templates), `template-sender.tsx` (send from a lead).
- `lib/home.ts` — Command Center rules: what's due, Moves order, gone cold, average deal, pipeline, greeting.
- `lib/goals.ts` — load / save this month's goal.
- `components/home/` — `load-home.ts` (one cached loader), `action-board.tsx` (targets + Today's Moves, shared state), `action-side.tsx` (Now + Moves sections), `money-side.tsx` (goal, money waiting, pipeline, gone cold), `animated.tsx` (Ring, Bar, CountUp).
- `components/deen/deen-row.tsx` — compact Deen row. `components/work/tasks-card.tsx` — tasks (`now` mode for the Now card).
- Removed (replaced by the Command Center): old Deen card, Work counters card, Follow-ups today card.

## Next

Step D — Daily schedule, tasks and the 12 AM reset (Now card with time blocks, carry over, Day Score).
