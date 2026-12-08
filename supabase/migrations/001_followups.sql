-- Step A — activity log + smart follow-ups
-- Paste into the Supabase SQL editor and Run. Safe to run more than once.

-- Follow-up tracking on each lead.
alter table public.leads add column if not exists deal_value        numeric(12, 2) check (deal_value >= 0);
alter table public.leads add column if not exists currency          text not null default 'INR';
alter table public.leads add column if not exists last_contacted_at timestamptz;
alter table public.leads add column if not exists last_contact_type text;
alter table public.leads add column if not exists follow_up_count   integer not null default 0 check (follow_up_count >= 0);
alter table public.leads add column if not exists waiting_on        text check (waiting_on in ('me', 'them'));
alter table public.leads add column if not exists temperature       text not null default 'warm' check (temperature in ('hot', 'warm', 'cold'));

-- Lead currency: INR, USD or CAD.
alter table public.leads drop constraint if exists leads_currency_check;
alter table public.leads add constraint leads_currency_check check (currency in ('INR', 'USD', 'CAD'));

-- activities — timeline of every message, call, reply and note per lead
create table if not exists public.activities (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  lead_id     uuid not null references public.leads (id) on delete cascade,
  type        text not null check (type in ('whatsapp', 'call', 'email', 'demo_sent', 'they_replied', 'meeting', 'note')),
  note        text,
  created_at  timestamptz not null default now()
);
create index if not exists activities_lead_idx on public.activities (lead_id, created_at desc);
create index if not exists activities_user_idx on public.activities (user_id, created_at desc);

-- Only the owner can read/write their activities.
alter table public.activities enable row level security;
drop policy if exists "owner_all" on public.activities;
create policy "owner_all" on public.activities for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.activities to authenticated;
revoke all on public.activities from anon;
