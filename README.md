# DopeOrca Daily

Private daily dashboard — Deen, work targets, leads and money.
Next.js 16 · Tailwind 4 · Framer Motion · Supabase.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000

## One-time Supabase setup

1. Create a project at https://supabase.com/dashboard (region: Mumbai `ap-south-1`).
2. Copy `.env.example` to `.env.local` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL` — Project Settings → Data API → Project URL
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — Project Settings → API Keys → Publishable key
3. SQL Editor → New query → paste all of `supabase/schema.sql` → Run.
4. Authentication → Users → Add user → Create new user (tick **Auto Confirm User**).
5. Authentication → Sign In / Providers → turn **off** "Allow new users to sign up".

Never commit `.env.local`.
