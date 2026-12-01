# DopeOrca Daily — Project Guide for Claude Code

## What this is

A private daily dashboard for Shahid (solo founder of DopeOrca, a web agency).
He opens it every day on phone and laptop to:

- Track his 5 daily prayers + Quran reading
- Hit daily work targets (WhatsApps, calls, emails)
- Manage leads (dental clinics in India + US)
- Track money (income, pending payments, monthly goal)

Only ONE user (Shahid). No public sign-up. Data must sync across all devices.

## Tech stack (do not change without asking)

- Next.js (App Router) + TypeScript
- Tailwind CSS
- Framer Motion (animations + page transitions)
- Supabase (email/password auth + Postgres database) using `@supabase/ssr`
- Prayer times: entered by Shahid in the app (no API)
- Hosting: Vercel
- Installable on phone as a PWA (manifest + icons)

## Pages (only these 4)

1. `/login` — email + password login
2. `/` — **Today**: Deen section (5 prayers + Quran) and Work section (targets, follow-ups, tasks)
3. `/leads` — Lead board: New → Talking → Demo → Won / Lost
4. `/money` — Income this month vs goal, pending payments, care plan income

All pages except `/login` are protected (redirect to `/login` if not signed in).

## Design rules

- Dark theme. Background near-black `#0B0B0C`, cards `#151517`, borders `#232326`.
- Accent: Milano Red `#B81104`. Highlight: Lemon Chiffon `#FFFACD`.
- Font: Geist (via `next/font`).
- Rounded cards (`rounded-2xl`), lots of spacing, clean and calm — not busy.
- Mobile-first. Must look great on a phone. Bottom nav bar on mobile, sidebar on desktop.
- Animations (Framer Motion):
  - Smooth fade + slide page transitions
  - Cards stagger in on load
  - Satisfying tick animation when a prayer / task is checked
  - Progress bars animate to their value
  - Respect `prefers-reduced-motion`
- Keep it fast. No heavy libraries beyond the stack above.

## Timezone + prayer settings

- All "today" dates use `Asia/Kolkata`.
- Prayer times are NOT fetched from any API. Shahid sets them himself (usually at night for the next day) with "Edit times" on the Deen card. They are stored in `settings` (`fajr_time` … `isha_time`, text `HH:MM`). Starting values live in `lib/config.ts`.

## Database (Supabase)

Every table has `user_id uuid references auth.users` and Row Level Security so only the owner can read/write (`user_id = auth.uid()`).

- `deen_log` — `date` (unique per user), `fajr`, `dhuhr`, `asr`, `maghrib`, `isha`, `quran` (booleans), `quran_note` (text)
- `daily_work` — `date` (unique per user), `whatsapps`, `calls`, `emails` (integers, count done)
- `tasks` — `title`, `date`, `done`
- `leads` — `clinic_name`, `doctor_name`, `phone`, `email`, `city`, `country` (`IN` | `US`), `status` (`new` | `talking` | `demo` | `won` | `lost`), `next_follow_up` (date), `notes`, `created_at`, `demo_url`, quote (`quote_amount`, `quote_currency` `INR` | `USD`, `care_plan_monthly`, `quote_details`), billing for invoices later (`billing_name`, `billing_address`, `tax_id` = GSTIN / EIN)
- `payments` — `client_name`, `lead_id` (nullable), `amount`, `currency` (`INR` | `USD`), `type` (`website` | `care_plan`), `status` (`pending` | `paid`), `due_date`, `paid_date`
- `settings` — one row per user: `monthly_goal_inr` (default 60000), `usd_to_inr` (default 85), `target_whatsapps` (20), `target_calls` (10), `target_emails` (20), `fajr_time` `dhuhr_time` `asr_time` `maghrib_time` `isha_time` (text `HH:MM`)

Keep all SQL in `supabase/schema.sql` so Shahid can paste it into the Supabase SQL editor.

## Working rules

- **Never ask Shahid questions or for permission.** No "Should I…?", no "Do you want…?", no yes/no confirmations, no "should I continue?". Make the best decision yourself, do it, and briefly mention what you chose at the end.
- If something is unclear, pick the option that best fits this file and keep going until the step is done.
- The only time to stop is when Shahid must do something you physically can't (e.g. creating the Supabase project or pasting keys). Then give him numbered steps and wait for "done".
- Build ONE step at a time from the Build Plan below. Stop after each step and tell Shahid exactly what to test.
- Explain things simply. Shahid prefers short, practical answers — no heavy theory.
- If Shahid needs to do something manually (Supabase dashboard, .env, Vercel), give clear numbered steps.
- Never commit `.env.local` or any keys.
- Don't add features that aren't in this file without asking.

---

## Build Plan

Shahid will say "Do step X". Do only that step.

### Step 1 — Setup + Login

- Create the Next.js + TypeScript + Tailwind project, install Framer Motion and `@supabase/ssr`.
- Set up Supabase clients (browser + server) and middleware that protects every page except `/login`.
- Write `supabase/schema.sql` with ALL tables + RLS policies from the Database section.
- Build `/login` (beautiful, animated, on-brand) and a logout button.
- Build the app shell: sidebar (desktop) / bottom nav (mobile) with Today, Leads, Money, and page transitions.
- Give Shahid steps to: create the Supabase project, add keys to `.env.local`, run the SQL, create his user, and turn OFF public sign-ups.
- **Done when:** he can log in, see the empty shell, move between pages with smooth transitions, and log out.

### Step 2 — Today page: Deen

- Prayer times come from `settings`; an "Edit times" panel on the Deen card lets Shahid change them.
- 5 prayer cards in order with their time, a tick box, and "next prayer" highlighted with a countdown.
- Quran tick box + optional short note.
- Save to `deen_log` for today; show a small 7-day streak row (dots for each day).
- **Done when:** ticking a prayer on phone shows as ticked on laptop after refresh.

### Step 3 — Today page: Work

- Three counters (WhatsApps, calls, emails) with +/- buttons and animated progress bars vs targets from `settings`.
- "Follow-ups today" list: leads where `next_follow_up` is today or overdue (tap to open the lead).
- Simple task list for today: add, tick, delete.
- **Done when:** counters, tasks and follow-ups all save and sync.

### Step 4 — Leads page

- Board with columns New / Talking / Demo / Won / Lost. Drag cards between columns on desktop; on mobile use a status dropdown/tabs.
- Filter: All / India / US. Search by clinic name or city.
- Add / edit lead in a smooth slide-over panel (all fields from `leads`).
- Quick buttons on a lead: WhatsApp (`https://wa.me/<phone>`), Call (`tel:`), Email (`mailto:`).
- **Done when:** he can add a lead on phone, move it to "Demo" on laptop, and set a follow-up that appears on Today.

### Step 5 — Money page

- Top cards: earned this month (INR, USD converted using `usd_to_inr`), monthly goal progress bar, pending amount, monthly care plan income.
- Payments list with filters (pending / paid), add / edit / mark as paid.
- Small bar chart of the last 6 months' income (simple, no heavy chart library — Framer Motion or plain SVG).
- Settings panel (small modal) to edit monthly goal, USD rate and daily targets.
- **Done when:** adding a paid payment updates the totals and the goal bar.

### Step 6 — Polish, PWA, go live

- Review all animations and loading states (skeletons, no layout jumps).
- Check every page on mobile widths.
- Add PWA: `manifest.json`, app icons, theme color, Apple meta tags so it can be added to the home screen and opens full screen.
- Deploy to Vercel: give Shahid steps to connect GitHub, add env variables, and add the Vercel URL to Supabase auth settings.
- **Done when:** the app is live, he can install it on his phone, and data is the same on every device.
