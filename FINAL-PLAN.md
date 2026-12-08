# DopeOrca CRM — Final Plan (replaces the remaining steps in UPGRADE.md)

Read CLAUDE.md first. Same stack, same design rules.
**Never ask Shahid questions or for permission.** Decide, build, and tell him at the end what you chose.
Only stop if he must do something himself (keys, Supabase dashboard), with short numbered steps.

Shahid will say "Do step A", "Do step B" etc. Do ONE step, then:

1. Run `npm run build` and fix every error.
2. `git add`, `git commit`, `git push`.
3. Update `PROGRESS.md` (what exists now).
4. Tell him in max 3 short lines what to test.

## Who this is for (tune everything to this)

- Shahid, solo founder of DopeOrca. This is his **daily admin dashboard for goals, discipline and sales**.
- **Goal this month: first ₹1,00,000** (goals stored per month, editable).
- Clients in **India, USA and Canada**, in **many niches** (not only dentists).
- Muslim: 5 daily prayers + Quran are part of the day.
- Timezone `Asia/Kolkata`. A new day starts at **12:00 AM IST**.
- Rule for every screen: **the next action must be obvious in 2 seconds.** Fast on phone. No clutter.

---

### Step A — Audit and finish follow-ups

- The last session was cut off in the middle of UPGRADE.md step 7. Check `git log`, code and `supabase/`. Don't rebuild working things.
- Finish follow-ups fully:
  - Timeline per lead (every WhatsApp/call/email/reply/note with date + time).
  - Tapping WhatsApp/Call/Email auto-logs it and sets the next follow-up (+2, +4, +7 days).
  - After 3 follow-ups with no reply → mark cold + one-tap "Move to Lost".
  - "They replied" button → Your move, hot, top of today's list.
  - Badges on every lead: **Your move** / **Waiting on them** / **Overdue**, plus "Follow-up 2 of 3" and "Last: WhatsApp · 2 days ago".
- Fix any broken build or half-written files. Create `PROGRESS.md`.

### Step B — Leads that help close deals

- Countries `IN` | `US` | `CA` (🇮🇳 🇺🇸 🇨🇦), currencies `INR` | `USD` | `CAD`, all totals shown in INR (rates in Settings).
- Fields: `niche` (free text with suggestions from past niches), `source`, `deal_value`, `demo_url`, `lost_reason`.
- Stages: **New → Talking → Demo sent → Proposal sent → Won / Lost**. Proposal stage stores amount + date sent.
- **Message templates**: Shahid saves his own WhatsApp/email templates (first message, follow-up 1/2/3, proposal follow-up)
  with variables like `{name}`, `{business}`, `{demo_url}`. On a lead, one tap opens WhatsApp with the message already filled
  (`wa.me/<phone>?text=...`) and logs the activity.
- Filters: country, niche, stage, Your move, Overdue. Search everywhere.

### Step C — Command Center (home page: everything in front of my eyes)

Top to bottom, mobile-first, animated, fast:

1. Greeting + **Now** card (what to do right now — filled in Step D; show today's tasks until then).
2. **Deen row**: 5 prayers + Quran ticks with today's times.
3. **Today's targets**: messages X/Y, calls X/Y, follow-ups cleared X/Y (animated rings). Counted automatically from logged activity.
4. **Today's Moves**: replied leads first → overdue → due today. One tap to message/call.
5. **Goal tracker**: ₹ earned this month vs ₹1,00,000, days left, "Need ₹X more = Y deals at your average deal size".
6. **Money waiting**: open proposals + pending payments (the fastest way to the goal).
7. **Pipeline**: counts + ₹ value per stage, tap to filter Leads.
8. **Gone cold** (no contact 7+ days).

### Step D — Daily schedule, tasks and the 12 AM reset

- **Now** card: current time block, what's next, progress bar for the block.
- Editable time blocks (title, start, end, category). Default template around today's prayer times:
  Fajr → Quran · Morning → leads + India calls/WhatsApp · Dhuhr→Asr → build client work ·
  Asr→Maghrib → US/Canada emails · Maghrib→Isha → follow-ups + payments · After Isha → US/Canada calls.
- Tasks with optional time and priority.
- **12:00 AM IST reset**: fresh targets and tasks; yesterday's unfinished tasks in "Carry over" with one tap "Move to today".
- **Day Score (0–100)** for yesterday: prayers 30, targets 40, tasks 20, follow-ups cleared 10. Show a 7-day streak.

### Step E — Meetings

- `meetings`: lead, title, starts_at, duration, link, client_timezone, notes, outcome (`scheduled` | `done` | `no_show`).
- Show IST **and** client time ("9:30 PM IST · 11:00 AM EST"). Book from a lead's panel.
- Meetings today on the Command Center with countdown + Join button.
- After it ends, inline buttons to log the outcome and move the lead's stage.

### Step F — The app messages me (push notifications)

No Telegram. Web Push (VAPID + service worker) to phone and laptop; on iPhone after "Add to Home Screen".

- "Turn on notifications" in Settings; store in `push_subscriptions`.
- Only these (no spam):
  - **Morning brief 9:00 AM IST**: follow-ups due, meetings today, ₹ vs goal.
  - **Follow-up due** (one grouped message, not one per lead).
  - **Meeting reminder** 30 min before.
  - **Evening recap 10:30 PM IST**: Day Score, targets hit/missed, top 3 moves for tomorrow.
- Scheduling on free plans: **Supabase pg_cron + pg_net** every 5 min → protected API route (`Bearer CRON_SECRET`).
  Give Shahid exact steps for env vars and enabling pg_cron.

### Step G — Money and weekly review

- Money page: this month vs goal, income by month (simple bar chart), paid vs pending, Care Plan monthly income.
- **Weekly Review** (`/review`): messages, calls, replies, reply rate, meetings, proposals, wins, income, Day Score average, best niche.
  This week vs last week with ↑/↓. Clean enough to screenshot.
- **Backup**: one button to export leads, activities and payments as CSV.

### Step H — Final polish

- Quick-add lead (floating + on mobile, Ctrl+K on laptop): name, phone, country, niche in under 10 seconds.
- Small confetti on Won and on hitting the monthly goal.
- Skeleton loaders, helpful empty states, no layout jumps, perfect on phone. PWA still installs full screen.
