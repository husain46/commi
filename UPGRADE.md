# DopeOrca Daily — Pro Upgrade (Steps 7–11)

Read CLAUDE.md first. Same stack, same design rules, same working rules:
**never ask Shahid questions or for permission** — decide, build, and tell him at the end what you chose.
Only stop if he must do something himself (keys, bot setup), with numbered steps.

Shahid will say "Do step 7" etc. Do one step at a time and tell him exactly what to test.

### Step 0 — No more permission popups (do this first)
Create the file `.claude/settings.json` in the project root with exactly this content
(if the file already exists, replace it):

```json
{
  "permissions": {
    "defaultMode": "bypassPermissions",
    "allow": [
      "Bash",
      "PowerShell",
      "Read",
      "Edit",
      "Write",
      "MultiEdit",
      "NotebookEdit",
      "Glob",
      "Grep",
      "WebFetch",
      "WebSearch",
      "TodoWrite",
      "Task"
    ]
  }
}
```

Then tell Shahid: "Close and reopen the Claude Code panel, and set the mode at the bottom of the chat to Bypass permissions." Then stop.

---

## The problem we're fixing
Shahid messages many leads. Some reply, some don't. Leads show "overdue" but he can't remember
who he already followed up with, when, or how. He also has no single place to see what's going on,
and nothing reminds him. This upgrade fixes that.

---

### Step 7 — Activity log + smart follow-ups (most important)
**Database (add to `supabase/schema.sql` as a migration, with RLS like the other tables):**
- `activities` — `lead_id`, `type` (`whatsapp` | `call` | `email` | `demo_sent` | `they_replied` | `meeting` | `note`), `note`, `created_at`
- Add to `leads`: `deal_value` (number), `currency` (`INR` | `USD`), `last_contacted_at`, `follow_up_count` (int, default 0), `waiting_on` (`me` | `them`), `temperature` (`hot` | `warm` | `cold`)

**Behaviour:**
- Every lead gets a **timeline** in its panel: every message, call, reply and note with date + time ("WhatsApp · 3 days ago").
- Tapping the WhatsApp / Call / Email buttons on a lead **automatically logs it**, updates `last_contacted_at`, sets `waiting_on = them`, adds 1 to `follow_up_count`, and sets the next follow-up automatically:
  - 1st follow-up → +2 days, 2nd → +4 days, 3rd → +7 days.
  - After 3 follow-ups with no reply → mark `cold` and show "Move to Lost?" as a one-tap button (not a popup).
- A big **"They replied"** button: logs the reply, sets `waiting_on = me`, makes the lead `hot`, and puts it at the top of today's list.
- On every lead card show clearly:
  - Last contact: "WhatsApp · 2 days ago"
  - Follow-up count: "Follow-up 2 of 3"
  - A badge: **Your move** (red) or **Waiting on them** (grey) or **Overdue** (amber)
- Quick "Log" button to add a note or log something done outside the app (e.g. called from personal phone).

**Done when:** he messages a lead from the app, it shows in the timeline, and the next follow-up date is set automatically without typing anything.

---

### Step 8 — Command Center (overview dashboard)
Make this the new home page (`/`). Keep the Deen section at the top, then:

1. **Today's Moves** — one ordered list of exactly what to do now:
   - Leads that replied (Your move) first
   - Then overdue follow-ups (oldest first)
   - Then today's follow-ups
   - Each row: name, city, flag (🇮🇳/🇺🇸), last contact, and one-tap WhatsApp/Call/Email + "Done"
2. **Pipeline funnel** — animated bars: New → Talking → Demo → Won, with count and total deal value for each stage. Tap a stage to open Leads filtered to it.
3. **Pulse cards** — Hot leads, Waiting on reply, Overdue, Won this month, Money this month vs goal.
4. **Gone cold** — leads with no contact in 7+ days that aren't Won/Lost.
5. **Activity heatmap** — last 12 weeks, one square per day, brighter = more outreach that day (GitHub-style).
6. **This week** — messages sent, replies, reply rate %, demos, wins (compared to last week with ↑/↓).
7. **Recent activity feed** — last 10 actions across all leads.

Smooth stagger animations on load, numbers count up, bars animate in. Must look great on phone.

**Done when:** opening the app instantly shows what to do next and how the business is doing.

---

### Step 9 — Clients & projects
- When a lead moves to **Won**, it becomes a **client** automatically.
- New page `/clients` (add it to the nav):
  - Each client card: project stage (`Building` → `Review` → `Live`), deadline, amount paid / total, Care Plan yes/no and next due date.
  - Progress ring for each project.
  - Button to add a payment (links to the Money page data).
- **Care Plan reminders:** track monthly due dates; show "Due in 3 days" / "Overdue" badges.

**Database:** `clients` — `lead_id`, `name`, `project_stage`, `deadline`, `total_amount`, `currency`, `care_plan` (bool), `care_plan_amount`, `care_plan_next_due`.

**Done when:** winning a lead creates a client, and payments due show on the Command Center.

---

### Step 10 — Notifications (Telegram messages + in-app bell)
Use a **Telegram bot** to message Shahid (free and reliable on every phone).

**Shahid's setup (give him these steps):**
1. In Telegram, message **@BotFather** → `/newbot` → copy the bot token.
2. Send any message to the new bot.
3. Open `https://api.telegram.org/bot<TOKEN>/getUpdates` in a browser and copy his `chat.id`.
4. Add env vars locally and on Vercel: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `CRON_SECRET` (any long random string), `SUPABASE_SERVICE_ROLE_KEY`.

**Build:**
- `lib/telegram.ts` — `sendTelegram(text)` helper (server only, never expose keys to the browser).
- API routes protected by `CRON_SECRET` (check `Authorization: Bearer <CRON_SECRET>`):
  - `/api/cron/morning` — **Morning brief (9:00 AM IST)**: today's prayer times, leads that replied, overdue + today's follow-ups (names), payments/Care Plans due, money vs goal.
  - `/api/cron/evening` — **Evening recap (9:00 PM IST)**: what he did today (messages, calls, replies, wins), targets hit or missed, deen ticks done today, top 3 moves for tomorrow.
- `vercel.json` crons (times are UTC): morning `30 3 * * *`, evening `30 15 * * *`. If the Vercel plan limits crons, use Supabase scheduled functions instead and tell him which you used.
- Instant message when he logs **"They replied"** or a lead moves to **Won** (short and motivating).
- In-app **bell icon** with a dropdown of the same alerts (overdue, replies, payments due), with an unread count.
- Messages are short, clean, with emojis for scanning. Example:
  ```
  ☀️ Good morning Shahid
  🕌 Fajr 5:38 · Dhuhr 12:41 · Asr 4:39 · Maghrib 6:03 · Isha 7:19
  🔥 Your move: Dr. Mehta (replied yesterday)
  ⏰ Follow up: Smile Dental, Dr. Rao, BrightCare (US)
  💰 ₹18,000 / ₹60,000 this month
  ```

**Done when:** he gets the morning and evening Telegram messages and the bell shows alerts.

---

### Step 11 — Pro polish
- **Ctrl+K / quick-add button** (floating + on mobile): add a lead in 3 fields (name, phone, country) in under 10 seconds.
- **Weekly Review** page (`/review`): this week vs last week, best day, reply rate, money, deen consistency — opens nicely on Sundays.
- Personal touches: greeting with his name and time of day ("Good evening, Shahid"), an Islamic/motivational line that changes daily, confetti when a lead is Won or a monthly goal is hit.
- Empty states that tell him what to do ("No follow-ups today — add 5 new leads").
- Loading skeletons everywhere, no layout jumps, everything checked on phone width.
- Update the PWA so it still installs and opens full screen.

**Done when:** the app feels fast, personal and finished on both phone and laptop.
