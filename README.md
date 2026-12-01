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

## Go live on Vercel

1. https://vercel.com → **Add New… → Project** → import this GitHub repo (framework: Next.js, keep defaults).
2. Before deploying, open **Environment Variables** and add the same two values as `.env.local`:
   `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (all environments) → **Deploy**.
3. Copy the live URL (e.g. `https://dopeorca-daily.vercel.app`).
4. Supabase → Authentication → **URL Configuration**:
   - Site URL → the Vercel URL
   - Redirect URLs → add `https://<your-vercel-url>/**` (keep `http://localhost:3000/**` for local dev)
5. Every `git push` to `main` now redeploys automatically.

## Install on your phone

- **iPhone (Safari):** open the live URL → Share → **Add to Home Screen**.
- **Android (Chrome):** open the live URL → ⋮ menu → **Install app** (or "Add to Home screen").

It opens full screen with the DopeOrca icon. Data is the same on every device (it lives in Supabase).
