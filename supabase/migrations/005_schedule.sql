-- Step D — daily schedule, tasks with time + priority, Day Score.
-- Paste into the Supabase SQL editor and Run. Safe to run more than once.
-- Run 001–004 first if you haven't yet.

-- Tasks: optional time ("HH:MM") and priority.
alter table public.tasks add column if not exists time     text check (time ~ '^[0-9]{2}:[0-9]{2}$');
alter table public.tasks add column if not exists priority text not null default 'normal'
  check (priority in ('high', 'normal', 'low'));

-- time_blocks — the daily plan. start_time / end_time are either "HH:MM" or a prayer
-- (fajr, dhuhr, asr, maghrib, isha), so blocks move with the prayer times you set.
-- An end earlier than the start means the block runs past midnight.
create table if not exists public.time_blocks (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title       text not null,
  start_time  text not null check (start_time ~ '^([0-9]{2}:[0-9]{2}|fajr|dhuhr|asr|maghrib|isha)$'),
  end_time    text not null check (end_time ~ '^([0-9]{2}:[0-9]{2}|fajr|dhuhr|asr|maghrib|isha)$'),
  category    text not null default 'other'
              check (category in ('deen', 'leads', 'build', 'follow_ups', 'calls', 'other')),
  created_at  timestamptz not null default now()
);
create index if not exists time_blocks_user_idx on public.time_blocks (user_id);

-- day_scores — Day Score (0–100) saved once per finished day:
-- prayers 30 + targets 40 + tasks 20 + follow-ups cleared 10.
create table if not exists public.day_scores (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date            date not null,
  score           integer not null check (score between 0 and 100),
  prayers_pts     integer not null default 0,
  targets_pts     integer not null default 0,
  tasks_pts       integer not null default 0,
  follow_ups_pts  integer not null default 0,
  created_at      timestamptz not null default now(),
  unique (user_id, date)
);

-- Only the owner can read/write.
do $$
declare
  t text;
begin
  foreach t in array array['time_blocks', 'day_scores']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "owner_all" on public.%I', t);
    execute format(
      'create policy "owner_all" on public.%I for all to authenticated
         using ((select auth.uid()) = user_id)
         with check ((select auth.uid()) = user_id)',
      t
    );
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end
$$;
