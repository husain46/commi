# DopeOrca Daily — Project Guide for Claude Code

## What this is

A private daily **admin dashboard for goals, discipline and sales** for Shahid (solo founder of DopeOrca, a web agency).
He opens it every day on phone and laptop to:

- Track his 5 daily prayers + Quran reading
- Know what to do **right now** (daily schedule + tasks)
- Hit daily targets (messages, calls, follow-ups)
- Never forget a follow-up (who, when, how)
- Manage leads, proposals and meetings (India, USA, Canada — many niches)
- Track money vs the monthly goal, with charts and a weekly review
- Get notifications from the app on his phone and laptop

**Goal this month: first ₹1,00,000.**
Only ONE user (Shahid). No public sign-up. Data must sync across all devices.

**Rule for every screen: the next action must be obvious in 2 seconds.** Fast on phone. No clutter.

## Where we are

- Steps 1–6 (original build: login, Deen, Today, Leads, Money, PWA + Vercel) are **done**.
- The UPGRADE.md step 7 session was cut off halfway.
- **All remaining work is in `FINAL-PLAN.md` (steps A–H).** It replaces the rest of UPGRADE.md.
- `PROGRESS.md` lists what exists now. Read it at the start of every session and update it at the end of every step.

## Tech stack (keep this stack)

- Next.js (App Router) + TypeScript
- Tailwind CSS
- Framer Motion (animations + page transitions)
- Supabase (email/password auth + Postgres) using `@supabase/ssr`
- Prayer times: entered by Shahid in the app (no API)
- Notifications: Web Push (VAPID + service worker), scheduled with Supabase `pg_cron` + `pg_net`
- Hosting: Vercel
- Installable on phone as a PWA (manifest + icons)

## Pages

1. `/login` — email + password login
2. `/` — **Command Center**: Now card, Deen row, today's targets, Today's Moves, goal tracker, money waiting, pipeline, gone cold
3. `/leads` — Leads: New → Talking → Demo sent → Proposal sent → Won / Lost, with timeline per lead
4. `/schedule` — Time blocks + tasks
5. `/meetings` — Meetings
6. `/money` — Income vs goal, payments, care plans
7. `/review` — Weekly review
8. `/settings` — Goal, targets, rates, prayer times, templates, notifications, CSV backup

All pages except `/login` are protected (redirect to `/login` if not signed in).
Mobile bottom nav shows the 4 most used (Home, Leads, Schedule, Money) + a "More" menu.

## Design rules

- Dark theme. Background near-black `#0B0B0C`, cards `#151517`, borders `#232326`.
- Accent: Milano Red `#B81104`. Highlight: Lemon Chiffon `#FFFACD`.
- Font: Geist (via `next/font`).
- Rounded cards (`rounded-2xl`), lots of spacing, clean and calm — not busy.
- Mobile-first. Bottom nav on mobile, sidebar on desktop.
- Animations (Framer Motion):
  - Smooth fade + slide page transitions
  - Cards stagger in on load
  - Satisfying tick animation when a prayer / task is checked
  - Progress bars and rings animate to their value, numbers count up
  - Respect `prefers-reduced-motion`
- Keep it fast. No heavy libraries. Charts in SVG + Framer Motion.

## Timezone + prayer settings

- All "today" dates use `Asia/Kolkata`. A new day starts at **12:00 AM IST**.
- Prayer times are NOT fetched from any API. Shahid sets them himself (usually at night for the next day) with "Edit times" on the Deen card. Stored in `settings` (`fajr_time` … `isha_time`, text `HH:MM`). Starting values live in `lib/config.ts`.
- Show meeting times in IST **and** the client's timezone.

## Database (Supabase)

Every table has `user_id uuid references auth.users` and Row Level Security so only the owner can read/write (`user_id = auth.uid()`).
Keep all SQL in `supabase/schema.sql`, and put each change in a new file in `supabase/migrations/` so Shahid can paste it into the Supabase SQL editor. Never drop or rename existing columns (keeps old data safe).

### Existing tables

- `deen_log` — `date` (unique per user), `fajr`, `dhuhr`, `asr`, `maghrib`, `isha`, `quran` (booleans), `quran_note`
- `daily_work` — `date` (unique per user), `whatsapps`, `calls`, `emails`
- `tasks` — `title`, `date`, `done`
- `leads` — `clinic_name` (shown in the UI as **"Business name"**), `doctor_name` (shown as **"Contact name"**), `phone`, `email`, `city`, `country`, `status`, `next_follow_up`, `notes`, `created_at`, `demo_url`, quote (`quote_amount`, `quote_currency`, `care_plan_monthly`, `quote_details`), billing (`billing_name`, `billing_address`, `tax_id`)
- `payments` — `client_name`, `lead_id`, `amount`, `currency`, `type` (`website` | `care_plan`), `status` (`pending` | `paid`), `due_date`, `paid_date`
- `settings` — `monthly_goal_inr`, `usd_to_inr`, `target_whatsapps`, `target_calls`, `target_emails`, `fajr_time` … `isha_time`

### Changes coming from FINAL-PLAN.md

- `leads.country`: any ISO 2-letter code. Currencies everywhere: any ISO 3-letter code. ₹ rates are live from `fx_rates` (ExchangeRate-API, cached daily); `settings.usd_to_inr` / `cad_to_inr` are kept but unused.
- `leads.status` adds `proposal`. Proposal reuses `quote_amount` / `quote_currency` + new `quote_sent_at`.
- New lead columns: `niche`, `source`, `deal_value`, `lost_reason`, `last_contacted_at`, `follow_up_count`, `waiting_on` (`me` | `them`), `temperature` (`hot` | `warm` | `cold`).
- New tables: `activities`, `message_templates`, `monthly_goals` (`month`, `goal_inr` — December = 100000), `time_blocks`, `day_scores`, `meetings`, `push_subscriptions`.
- Targets are counted automatically from `activities` (keep `daily_work` only for manual extra counts).

## Working rules

- **Never ask Shahid questions or for permission.** No "Should I…?", no "Do you want…?", no yes/no confirmations, no "should I continue?". Make the best decision yourself, do it, and briefly mention what you chose at the end.
- If something is unclear, pick the option that best fits this file and FINAL-PLAN.md, and keep going until the step is done.
- The only time to stop is when Shahid must do something you physically can't (Supabase dashboard, pasting keys, Vercel env vars). Then give him short numbered steps and wait for "done".
- Do ONE step from FINAL-PLAN.md at a time. At the end of each step:
  1. Run `npm run build` and fix every error.
  2. `git add`, `git commit`, `git push`.
  3. Update `PROGRESS.md`.
  4. Tell Shahid in max 3 short lines what to test.
- Explain things simply. Shahid prefers short, practical answers — no heavy theory.
- Never commit `.env.local` or any keys.
- Only build features that are in this file or FINAL-PLAN.md.
