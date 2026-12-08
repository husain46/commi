-- Step E — meetings (book from a lead, IST + client time, outcome after it ends).
-- Paste into the Supabase SQL editor and Run. Safe to run more than once.
-- Run 001–005 first if you haven't yet.

create table if not exists public.meetings (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  lead_id          uuid references public.leads (id) on delete set null,
  title            text not null,
  starts_at        timestamptz not null,
  duration         integer not null default 30 check (duration between 5 and 600), -- minutes
  link             text,
  client_timezone  text not null default 'Asia/Kolkata', -- IANA name, e.g. America/New_York
  notes            text,
  outcome          text not null default 'scheduled' check (outcome in ('scheduled', 'done', 'no_show')),
  created_at       timestamptz not null default now()
);
create index if not exists meetings_user_start_idx on public.meetings (user_id, starts_at);
create index if not exists meetings_lead_idx on public.meetings (lead_id);

-- Only the owner can read/write.
alter table public.meetings enable row level security;
drop policy if exists "owner_all" on public.meetings;
create policy "owner_all" on public.meetings for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.meetings to authenticated;
revoke all on public.meetings from anon;
