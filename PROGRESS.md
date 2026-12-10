# PROGRESS — what exists now

Updated after each step of `FINAL-PLAN.md`. Last update: **Targets, live pace, calendar, audit log, reports** (2026-12-10). Step F (push notifications) skipped for now.

## Done

| Step | What |
| --- | --- |
| 1–6 (original) | Login, app shell + page transitions, Today (Deen + Work), Leads, Money, PWA + Vercel |
| A | Audit of the cut-off UPGRADE step 7 + follow-ups finished |
| B | Leads that close deals: IN/US/CA, niche, source, deal value, Proposal stage, lost reason, message templates, filters |
| B+ | Any country (searchable, flag + name, auto-currency), any currency code, live ₹ rates cached daily, "≈ ₹…" under every foreign amount |
| C | Command Center home page: Now, Deen row, targets rings, Today's Moves, goal tracker, money waiting, pipeline, gone cold + monthly goals |
| D | `/schedule`: editable time blocks (tied to prayer times), tasks with time + priority, Carry over, 12 AM reset, Day Score + 7-day streak |
| E | Meetings: book from a lead or `/meetings`, IST + client time, Meetings today on Home (countdown + Join), outcome → move stage |
| F | **Skipped for now** (push notifications) |
| G | `/review` weekly review (this week vs last week, ↑/↓, week arrows), CSV backup (.zip), `leads.won_at` |
| H | Quick-add lead (floating + on phone, Ctrl+K / ⌘K on laptop), confetti on Won + monthly goal, pulsing skeletons, first-run empty states |
| I | Targets upgrade (new leads, follow-ups, per weekday, daily snapshots), live pace + Today's activity (Realtime) + ring streaks, `/calendar` archive + day view, audit log, `/review` Day/Week/Month/Custom + Download PDF |

## Pages

- `/login` — email + password (Supabase).
- `/` — **Command Center** (nav: Home). Greeting by IST time + date. Phone: one column 1→8. Laptop: actions left, money right. All data loaded once per request (`components/home/load-home.ts`, React `cache`), each card streams with its own skeleton.
  1. **Now** — current IST time, **current time block** (category, title, start–end, progress bar, "Xm left") or "Free time", **Next: block · time (in Xm)**, then today's tasks ("Do this now" = first open task) with Carry over. "Edit plan →" goes to `/schedule`. Reloads itself at 12 AM IST.
  - **Meetings today** (right under Now, hidden on days without meetings) — today's meetings + any from the last 7 days still waiting for an outcome. Each: title, lead (tap → opens it), "9:30 PM IST · 11:00 AM EST", length, live countdown ("in 2h 15m" / "Live · 18m left"). **Join** lights up red 15 min before. After it ends: **It happened** / **No-show** → then "Move <lead> to: Talking / Demo sent / Proposal sent / Won / Lost" or Keep. No-show → "Book again" (opens `/meetings` with it prefilled).
  2. **Deen row** — 5 prayers + Quran as tick chips with today's times, next prayer countdown, streak, Edit times, Quran note (shows once Quran is ticked). Reloads itself at 12 AM IST.
  3. **Today's targets** — animated rings: Messages (WhatsApp + email + demo/proposal sent) vs WhatsApp+email targets, Calls vs call target, Follow-ups cleared X/Y. Counted from today's `activities`; "+ Add extra" adds manual counts (saved in `daily_work`).
  4. **Today's Moves** — They replied → overdue (oldest first) → due today. One-tap WhatsApp (template filled in) / Call / Email logs the activity, sets next follow-up, the lead slides out and the rings fill. Tap the name → opens the lead.
  5. **Goal tracker** — ₹ paid this month vs this month's goal, days left, "Need ₹X more = Y deals at your average deal size" (avg of won leads → else paid website payments → else open leads), ₹/day.
  6. **Money waiting** — pending payments (overdue in amber) + open proposals (biggest first, "Sent Nd ago"), total in ₹.
  7. **Pipeline** — count + ₹ per stage (New → Won), tap → `/leads?stage=…`.
  8. **Gone cold** — open leads with no contact 7+ days (not already in Today's Moves), quietest first.
  - **Day Score** card (left column, after Today's Moves) — same card as on `/schedule`.
- `/leads` — board (desktop, 6 columns, drag + drop) / tabs (phone). Stages **New → Talking → Demo sent → Proposal sent → Won / Lost**, each with count + ₹ value (proposal price, else deal estimate, converted to INR).
  - Filters: country (All + flags of countries you actually have leads in), niche, stage (desktop), **Your move**, **Overdue**, Clear. Search covers name, contact, niche, city, source, phone, email, notes.
  - URL filters for links: `/leads?lead=<id>`, `?stage=proposal`, `?filter=overdue|your-move`.
  - Every card: flag, contact · niche · city, badge, Hot tag, last contact / follow-up count (or lost reason), price or `~` deal estimate, one-tap WhatsApp/Call/Email. WhatsApp/Email open **with the right template filled in** (red dot = template ready) and auto-log.
  - Moving a lead to **Proposal sent** logs "Proposal sent" (date = today, next follow-up set); no price yet → panel opens on the price box.
  - Lead panel: **Send a message** (suggested template = "Next" + all others), They replied, Log, timeline; Business (name, contact, niche + source with suggestions from past values, **country = searchable dropdown, any country**, city, phone, email); Pipeline (stage, why lost, next follow-up, demo link, deal value + **any currency** (searchable, any 3-letter code)); Proposal (price, care plan, sent on, what's included); Billing (GSTIN / EIN / GST-HST / VAT / TRN / ABN by country); notes.
  - Picking a country picks its currency (can still change it). WhatsApp/call links add that country's dial code.
  - **≈ ₹** in small grey under every foreign amount: panel header line, deal value, website price, care plan, lead cards. Column totals are ₹ at live rates.
  - **Import** button (next to Templates) → pick / drop a `.csv` → preview (to add, hot count, total deal value ₹, each row with flag, niche · city, WhatsApp / email / DM icons, deal) → **Add N leads**. Saved as **New**, next follow-up = today (or the file's `next_follow_up`), temperature / deal value / currency / niche / source from the file. Instagram, website and opening DM go into notes (only if the notes don't have them already). Skipped: same business name, phone (last 10 digits) or email as an existing lead, or twice in the file → re-importing the same file adds nothing. Columns understood (`lib/lead-import.ts`): business_name (needed), contact_name, phone, email, city, country, currency, niche, source, deal_value, temperature, status, instagram, website, opening_dm, notes (+ common aliases).
  - **Templates** button → add/edit/delete WhatsApp + email templates (first message, follow-up 1/2/3, proposal follow-up, other) with `{name}` `{business}` `{demo_url}` `{city}` `{niche}` `{price}` + live preview. "Add starter templates" adds 6 ready ones.
- `/schedule` (nav: Schedule, between Leads and Money) — phone: plan → tasks → Day Score; laptop: plan left, tasks + score right.
  - **Today's plan**: time blocks in day order, current one highlighted with "Now" + progress, past ones dimmed. Tap a block → edit (title, category, start, end). Start/end = **"At a prayer"** (Fajr…Isha, moves when you change prayer times) or **"Fixed time"**. End before start = runs past midnight. "+ Add block", "Reset to default" (two taps).
  - Default plan (saved automatically on first visit): Fajr → 7:00 Fajr + Quran · 9:30 → Dhuhr Leads + India calls/WhatsApp · Dhuhr → Asr Build client work · Asr → Maghrib US/Canada emails · Maghrib → Isha Follow-ups + payments · Isha → 11:30 PM US/Canada calls.
  - Categories: Deen, Leads, Build, Follow-ups, Calls, Other (colour dot each).
  - **Tasks**: clock button next to Add → optional time + priority (High / Normal / Low). Order: High → by time → oldest. "High" chip + time under the title.
  - **Carry over** (amber box, also on Home): unfinished tasks from the last 7 days → "Move to today" each, "Move all to today", or ✕ to drop.
- `/meetings` (nav: sidebar on laptop, **More** menu on phone) — "+ Book meeting", **How did it go?** (ended, no outcome yet), **Today**, **Coming up** (grouped by day), **Past 30 days** (done / no-show counts). Tap a title → edit / delete. `?rebook=<meeting id>`, `?book=<lead id>` open the form.
  - **Book form**: lead (searchable), title ("Call with <business>"), **their timezone** (searchable, picked from the lead's country: US → Eastern, Canada → Toronto; changeable), **time typed in IST or their time** (switching keeps the same moment), date + time, live preview "9:30 PM IST · 11:00 AM EST", length 15/30/45/60, meeting link, notes. Daylight saving handled.
  - Lead panel → **Meetings** section (after the timeline): this lead's meetings, "+ Book meeting" inline (reuses their last timezone), same outcome + stage buttons.
  - Outcome **done** → "Meeting" on the lead's timeline, lead = Your move + follow-up today (shows in Today's Moves). **No-show** → note on the timeline.
- `/review` (nav: sidebar on laptop, **More → Weekly review** on phone) — one screenshot-ready card for a week (Mon–Sun IST), ‹ › to older weeks (`?week=YYYY-MM-DD`).
  - Tiles: **Messages**, **Calls** (activities + manual extras), **Replies** ("They replied" taps), **Reply rate** (leads that replied ÷ leads messaged/called, "X of Y leads"), **Meetings** (outcome done, + no-shows), **Proposals** (Proposal sent), **Wins** (leads with `won_at` in the week, + ₹ deal value), **Income** (payments paid in the week, ₹ at live rates), **Day Score avg** (saved day scores), **Best niche** (most wins → most replies → best reply rate).
  - Each tile: ↑ / ↓ change (chiffon up, red down) + "was X". Week still running → compared with the **same days** of last week ("So far (Mon–Tue) vs the same days last week"); past weeks → full week before.
  - **Backup** card at the bottom.
- **Backup** — "Download backup" (on `/review` and in Money → Settings) → `GET /api/backup` → `dopeorca-backup-YYYY-MM-DD.zip` with `leads.csv`, `activities.csv` (+ business name), `payments.csv`. All columns, UTF-8 (Excel-safe ₹), signed-in only. Zip written by `lib/backup.ts` (no library).
- `/money` — income vs this month's goal (from `monthly_goals`; saving the goal in Settings saves it for this month too), payments (any currency, ≈ ₹ under foreign amounts), care plans, settings modal (goal, targets, **"Rates updated: <time>" + Refresh**, "Rates by ExchangeRate-API" credit). Manual USD/CAD rate fields removed.

## Final polish (Step H)

- **Quick-add lead** (`components/quick-add-lead.tsx`, mounted in the app shell on every page):
  - Phone: red **+** floating above the bottom nav. Laptop: **Ctrl+K / ⌘K** anywhere, or "Quick add lead" in the sidebar.
  - Business name → phone → country (searchable, remembers the last one used) → niche (past niches first) → **Enter**.
  - Saved as **New**, currency from the country, **next follow-up = today** (first message shows in Today's Moves).
  - After saving: "✓ Added X · Open →" and the form stays open for the next one. Esc closes.
  - Also opened from empty states: Leads with no leads yet, and Today's Moves when nothing is due (`openQuickAdd()`).
- **Confetti** (`lib/confetti.ts`, canvas, no library, off with reduce motion):
  - On **Won**: drag / move on a card, stage changed in the lead panel, or after a meeting.
  - On hitting the **monthly goal**: Home goal card or Money page, **once per month per device** (`components/goal-confetti.tsx`, localStorage).
- **Loading**: every skeleton (Home cards, Deen, Leads, Schedule, Meetings, Money, Review) has a calm pulse and the same size as the real card → no layout jump.
- Phone: room at the bottom for the + button, no tap delay / double-tap zoom on buttons and fields.
- PWA unchanged: manifest `display: standalone`, icons + manifest open without login.

## Targets, pace, calendar, audit, reports (step I)

- **Targets** (Money → Settings): WhatsApps, Calls, Emails, **New leads**, **Follow-ups**. Toggle **Different targets per weekday** → Mon–Sun tabs, each with its own 5 numbers (only days that differ are saved in `settings.weekday_targets`).
- **Snapshots** (`daily_targets`): today's targets are saved the first time Home loads each day; saving Settings rewrites only today's. Past days (rings streaks, day view, calendar) are judged against the snapshot, else that weekday's settings.
- **Home rings**: Messages, Calls, Follow-ups, New leads (2×2 grid). Under each: "By now you should be at X" + "You're at Y, ahead by N / behind by N / on pace". Pace = share of the working day 9:30 AM → 11:30 PM IST (`PACE_START`/`PACE_END` in `lib/targets.ts`). Hit → ring + number turn green, "Target hit ✓", **🔥 N days in a row** (last 30 days; a target-0 day doesn't break it).
- **Today's activity** (Home, under Today's Moves): time · lead · action (+ Follow-up tag), newest first, "Live" dot. Supabase Realtime on `activities` + `leads` → logging on the phone shows on the laptop instantly and the rings move.
- **`/calendar`** (sidebar, More on phone): month grid coloured by Day Score (<50, 50+, 70+, 85+), white dots = meetings, green dots = wins, today ringed red, ‹ › months (`?month=YYYY-MM`). ▸ icon left of each week → `/review?period=week`. **Month summary** = same tiles as Review, ↑/↓ vs last month (same days if the month is running) + "Full report / PDF →".
- **`/calendar/YYYY-MM-DD`** (day view, ‹ › days): Day Score (saved or worked out), targets vs done (that day's targets), prayers + Quran, tasks done / missed, every call/message/follow-up with time + lead, meetings, pipeline moves (wins, stage changes, new leads), money received (₹ total), **Changes** (audit log), links to Week review + Day report.
- **Audit log** (`audit_log`, written only by DB triggers, app can only read): lead added / edited (changed fields, before → after) / stage changed / deleted, payment added / paid, targets changed. Auto-updates from logging (last contact, follow-up count, next follow-up…) are skipped — they're already on the timeline.
- **`/review`**: Day / Week / Month / Custom switch (`?period=day|week|month|custom&date=…` or `&from=…&to=…`, custom max 1 year), ‹ › for each, compare vs the period before (same days if still running). **Download PDF** = print layout (white page, no nav) → "Save as PDF". Old `?week=` links still work. Backup card unchanged.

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

## Day Score (`lib/day-score.ts`, `lib/day-server.ts`)

- 0–100 per finished day: **prayers 30** (6 each) · **targets 40** (messages 20 + calls 20, share of target incl. manual extras) · **tasks 20** (done / planned; no tasks = 0) · **follow-ups 10** (cleared ÷ (cleared + still overdue); nothing due = 10).
- Saved once in `day_scores` the first time Home or Schedule loads after 12 AM (before any carry over is moved), so it never changes later. Last 7 days are filled in if missing.
- "Missed follow-ups" for a past day = open leads still overdue for that day and not contacted that day (best guess from current lead data).
- Card: yesterday's score (count-up) + 4 part bars, 7-day bar strip (70+ = chiffon), 7-day average, **streak = days in a row scoring 70+**.

## 12 AM IST reset

- Everything "today" uses the IST date. Now card, Deen row and Schedule refresh themselves when the IST date changes → fresh targets (today's activities), fresh tasks, yesterday's open tasks → Carry over, yesterday's Day Score saved.

## Database

- `supabase/schema.sql` — full schema. Changes go in `supabase/migrations/`:
  - `001_followups.sql` — lead tracking columns + `activities` table (RLS).
  - `002_leads_deals.sql` — country CA, stage `proposal`, CAD everywhere, `niche`, `source`, `lost_reason`, `quote_sent_at`, `settings.cad_to_inr`, activity `proposal_sent`, `message_templates` table (RLS).
  - `003_any_country_fx.sql` — any ISO country / currency code (checks loosened), `fx_rates` table (RLS).
  - `004_monthly_goals.sql` — `monthly_goals` (`month` 'YYYY-MM', `goal_inr`, RLS), December 2026 = ₹1,00,000. Without it the app falls back to `settings.monthly_goal_inr`.
  - `006_meetings.sql` — `meetings` (`lead_id`, `title`, `starts_at` timestamptz, `duration` minutes, `link`, `client_timezone` IANA, `notes`, `outcome` scheduled/done/no_show). RLS. Without it: `/meetings` shows a setup note, Home hides the card.
  - `007_won_at.sql` — `leads.won_at` (timestamptz) set by a trigger whenever a lead moves to Won (cleared if moved out); existing Won leads backfilled with last contact / created date. Without it: Wins show 0 + "Run migration 007".
  - `008_targets_calendar_audit.sql` — `settings.target_new_leads`, `target_follow_ups`, `weekday_targets` (jsonb); `daily_targets` (RLS); Realtime on `activities` + `leads`; `audit_log` (read-only for the app) + triggers on `leads`, `payments`, `settings`. Without it: 3 rings, no per-weekday targets, no snapshots, no Changes.
  - `005_schedule.sql` — `tasks.time` ('HH:MM'), `tasks.priority` (high/normal/low), `time_blocks` (`title`, `start_time`/`end_time` = 'HH:MM' or prayer key, `category`), `day_scores` (`date`, `score` + 4 parts). RLS. Without it: default plan shown read-only, tasks without time/priority, scores computed but not saved.
- Tables: `deen_log`, `daily_work`, `tasks`, `leads`, `payments`, `settings`, `activities`, `message_templates`, `fx_rates`, `monthly_goals`, `time_blocks`, `day_scores`, `meetings`, `daily_targets`, `audit_log`.

## Key files

- `lib/activity.ts` — activity types, follow-up logic, labels, badges.
- `lib/leads.ts` — Lead type, stages, countries, value in INR, suggestions, sort, phone/WhatsApp/mail links (with prefilled text).
- `lib/money.ts` — any currency, `Rates` map, `toINR`, `inrHint` ("≈ ₹…"), `currencySymbol`, formatting.
- `lib/countries.ts` — every country (code → currency + dial code), flags/names via Intl, dropdown options.
- `lib/fx.ts` / `lib/fx-actions.ts` — live rates load + daily cache / Refresh action.
- `components/ui/search-select.tsx` — searchable dropdown (country, currency).
- `lib/templates.ts` — template kinds, variables, fill, suggested template, starter set.
- `components/leads/` — board, card, panel, `lead-timeline.tsx` (follow-up block + timeline), `lead-badge.tsx`, `templates-panel.tsx` (manage templates), `import-panel.tsx` (CSV import), `template-sender.tsx` (send from a lead).
- `lib/home.ts` — Command Center rules: what's due, Moves order, gone cold, average deal, pipeline, greeting.
- `lib/goals.ts` — load / save this month's goal.
- `components/home/` — `load-home.ts` (one cached loader), `action-board.tsx` (targets + Today's Moves, shared state), `action-side.tsx` (Now + Moves sections), `money-side.tsx` (goal, money waiting, pipeline, gone cold), `animated.tsx` (Ring, Bar, CountUp).
- `components/deen/deen-row.tsx` — compact Deen row.
- `lib/schedule.ts` — categories, default blocks, resolve prayer-tied times, current/next block, duration + clock labels.
- `lib/tasks.ts` — Task type, priorities, sort, `fetchTasks` (falls back to old columns before migration 005).
- `lib/day-score.ts` (score rules, streak) · `lib/day-server.ts` (`loadDay`: prayer times, targets, blocks (+ seeds defaults), today's tasks, carry over, saves missing Day Scores).
- `components/schedule/` — `now-card.tsx`, `task-list.tsx` (tasks + Carry over, `now` / `full`), `schedule-board.tsx` (plan + block editor), `day-score-card.tsx`, `schedule-section.tsx`, `use-now.ts` (ticking clock + midnight refresh).
- `lib/meetings.ts` — Meeting type, timezones (country → zone, abbreviations, all-zones list), wall time ↔ moment, "IST · client" label, phase + countdown, `fetchMeetings`, `saveOutcome`, `moveStage`.
- `components/meetings/` — `meeting-editor.tsx` (book/edit, inline or in a slide-over), `meeting-item.tsx` (row: countdown, Join, outcome, stage), `use-meetings.ts` (state + actions), `meetings-today.tsx` (Home card), `meetings-board.tsx` + `meetings-section.tsx` (`/meetings`). `components/leads/lead-meetings.tsx` (lead panel).
- `lib/review.ts` — week start (Monday), `periodView` (Day/Week/Month/Custom + compare range), `periodStats`, best niche. `lib/review-data.ts` — loads rows for a range.
- `lib/targets.ts` (targets per weekday, counting, streaks, pace) · `lib/targets-data.ts` (load settings, snapshots, day counts) · `lib/audit.ts` (labels, before → after lines) · `lib/calendar.ts` (month weeks, heat colours).
- `components/calendar/` — `calendar-section.tsx` + `calendar-board.tsx` (`/calendar`), `day-section.tsx` + `day-view.tsx` (`/calendar/[day]`). `lib/backup.ts` — CSV + tiny zip writer.
- `components/review/` — `review-section.tsx` (server loader), `review-board.tsx` (card + tiles), `backup-button.tsx`. `app/api/backup/route.ts`.
- `components/app-shell.tsx` — mobile bottom nav: Home, Leads, Schedule, Money + **More** (Meetings, Calendar, Review). Quick-add (+ / Ctrl+K) lives here.
- `components/quick-add-lead.tsx` — quick-add dialog, floating +, sidebar button, `openQuickAdd()`. `lib/confetti.ts` + `components/goal-confetti.tsx`.
- Removed (replaced by the Command Center): old Deen card, Work counters card, Follow-ups today card.

## Next

All steps A–H done except **Step F (push notifications)** — still open.
