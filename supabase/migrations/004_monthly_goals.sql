-- Monthly goals: one ₹ goal per month (December 2026 = ₹1,00,000).
-- Paste into the Supabase SQL editor and Run. Safe to run more than once.
-- Run 001–003 first if you haven't yet.

create table if not exists public.monthly_goals (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  month       text not null check (month ~ '^[0-9]{4}-[0-9]{2}$'), -- e.g. '2026-12'
  goal_inr    numeric(12, 2) not null check (goal_inr >= 0),
  created_at  timestamptz not null default now(),
  unique (user_id, month)
);

-- Only the owner can read/write their goals.
alter table public.monthly_goals enable row level security;
drop policy if exists "owner_all" on public.monthly_goals;
create policy "owner_all" on public.monthly_goals for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.monthly_goals to authenticated;
revoke all on public.monthly_goals from anon;

-- This month's goal: first ₹1,00,000.
insert into public.monthly_goals (user_id, month, goal_inr)
select id, '2026-12', 100000 from auth.users
on conflict (user_id, month) do nothing;
