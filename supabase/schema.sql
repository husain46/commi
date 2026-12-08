-- =====================================================================
-- DopeOrca Daily — full database schema
-- Paste this whole file into Supabase → SQL Editor → Run.
-- Safe to run more than once.
-- =====================================================================

-- ---------------------------------------------------------------------
-- deen_log — one row per day: 5 prayers + Quran
-- ---------------------------------------------------------------------
create table if not exists public.deen_log (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date        date not null,
  fajr        boolean not null default false,
  dhuhr       boolean not null default false,
  asr         boolean not null default false,
  maghrib     boolean not null default false,
  isha        boolean not null default false,
  quran       boolean not null default false,
  quran_note  text,
  created_at  timestamptz not null default now(),
  unique (user_id, date)
);

-- ---------------------------------------------------------------------
-- daily_work — one row per day: outreach counts done
-- ---------------------------------------------------------------------
create table if not exists public.daily_work (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date        date not null,
  whatsapps   integer not null default 0 check (whatsapps >= 0),
  calls       integer not null default 0 check (calls >= 0),
  emails      integer not null default 0 check (emails >= 0),
  created_at  timestamptz not null default now(),
  unique (user_id, date)
);

-- ---------------------------------------------------------------------
-- tasks — simple daily to-dos
-- ---------------------------------------------------------------------
create table if not exists public.tasks (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title       text not null,
  date        date not null,
  done        boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists tasks_user_date_idx on public.tasks (user_id, date);

-- ---------------------------------------------------------------------
-- leads — businesses in any niche (India, USA, Canada)
-- ---------------------------------------------------------------------
create table if not exists public.leads (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  clinic_name     text not null,
  doctor_name     text,
  phone           text,
  email           text,
  city            text,
  country         text not null default 'IN' check (country in ('IN', 'US', 'CA')),
  status          text not null default 'new'
                  check (status in ('new', 'talking', 'demo', 'proposal', 'won', 'lost')),
  next_follow_up  date,
  notes           text,
  created_at      timestamptz not null default now()
);
create index if not exists leads_user_status_idx   on public.leads (user_id, status);
create index if not exists leads_user_followup_idx on public.leads (user_id, next_follow_up);

-- Demo link, quote and billing details (added after step 4) — everything
-- an invoice will need later. Safe to run on an existing leads table.
alter table public.leads add column if not exists demo_url          text;
alter table public.leads add column if not exists quote_amount      numeric(12, 2) check (quote_amount >= 0);
alter table public.leads add column if not exists quote_currency    text not null default 'INR' check (quote_currency in ('INR', 'USD', 'CAD'));
alter table public.leads add column if not exists care_plan_monthly numeric(12, 2) check (care_plan_monthly >= 0);
alter table public.leads add column if not exists quote_details     text;
alter table public.leads add column if not exists billing_name      text;
alter table public.leads add column if not exists billing_address   text;
alter table public.leads add column if not exists tax_id            text;

-- ---------------------------------------------------------------------
-- payments — website + care plan income
-- ---------------------------------------------------------------------
create table if not exists public.payments (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  client_name  text not null,
  lead_id      uuid references public.leads (id) on delete set null,
  amount       numeric(12, 2) not null check (amount >= 0),
  currency     text not null default 'INR' check (currency in ('INR', 'USD', 'CAD')),
  type         text not null default 'website' check (type in ('website', 'care_plan')),
  status       text not null default 'pending' check (status in ('pending', 'paid')),
  due_date     date,
  paid_date    date,
  created_at   timestamptz not null default now()
);
create index if not exists payments_user_status_idx on public.payments (user_id, status);
create index if not exists payments_user_paid_idx   on public.payments (user_id, paid_date);

-- ---------------------------------------------------------------------
-- settings — one row per user
-- ---------------------------------------------------------------------
create table if not exists public.settings (
  user_id           uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  monthly_goal_inr  numeric(12, 2) not null default 60000,
  usd_to_inr        numeric(10, 2) not null default 85,
  cad_to_inr        numeric(10, 2) not null default 61,
  target_whatsapps  integer not null default 20,
  target_calls      integer not null default 10,
  target_emails     integer not null default 20,
  fajr_time         text not null default '05:40',
  dhuhr_time        text not null default '12:40',
  asr_time          text not null default '16:10',
  maghrib_time      text not null default '18:05',
  isha_time         text not null default '19:20',
  created_at        timestamptz not null default now()
);

-- Prayer times (HH:MM, 24h) — edited from the app. Added in step 2;
-- these lines add them to a settings table created before that.
alter table public.settings add column if not exists fajr_time    text not null default '05:40';
alter table public.settings add column if not exists dhuhr_time   text not null default '12:40';
alter table public.settings add column if not exists asr_time     text not null default '16:10';
alter table public.settings add column if not exists maghrib_time text not null default '18:05';
alter table public.settings add column if not exists isha_time    text not null default '19:20';

-- =====================================================================
-- Step A migration — activity log + smart follow-ups (supabase/migrations/001_followups.sql)
-- Safe to run on an existing database (only adds what's missing).
-- =====================================================================

-- Follow-up tracking on each lead.
alter table public.leads add column if not exists deal_value        numeric(12, 2) check (deal_value >= 0);
alter table public.leads add column if not exists currency          text not null default 'INR' check (currency in ('INR', 'USD', 'CAD'));
alter table public.leads add column if not exists last_contacted_at timestamptz;
alter table public.leads add column if not exists last_contact_type text;
alter table public.leads add column if not exists follow_up_count   integer not null default 0 check (follow_up_count >= 0);
alter table public.leads add column if not exists waiting_on        text check (waiting_on in ('me', 'them'));
alter table public.leads add column if not exists temperature       text not null default 'warm' check (temperature in ('hot', 'warm', 'cold'));

-- activities — timeline of every message, call, reply and note per lead
create table if not exists public.activities (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  lead_id     uuid not null references public.leads (id) on delete cascade,
  type        text not null check (type in ('whatsapp', 'call', 'email', 'demo_sent', 'proposal_sent', 'they_replied', 'meeting', 'note')),
  note        text,
  created_at  timestamptz not null default now()
);
create index if not exists activities_lead_idx on public.activities (lead_id, created_at desc);
create index if not exists activities_user_idx on public.activities (user_id, created_at desc);

-- =====================================================================
-- Step B migration — leads that help close deals (supabase/migrations/002_leads_deals.sql)
-- =====================================================================

-- Widen checks on databases created before step B (no-ops on a fresh install).
alter table public.leads drop constraint if exists leads_country_check;
alter table public.leads add constraint leads_country_check check (country in ('IN', 'US', 'CA'));
alter table public.leads drop constraint if exists leads_status_check;
alter table public.leads add constraint leads_status_check
  check (status in ('new', 'talking', 'demo', 'proposal', 'won', 'lost'));
alter table public.leads drop constraint if exists leads_quote_currency_check;
alter table public.leads add constraint leads_quote_currency_check check (quote_currency in ('INR', 'USD', 'CAD'));
alter table public.payments drop constraint if exists payments_currency_check;
alter table public.payments add constraint payments_currency_check check (currency in ('INR', 'USD', 'CAD'));
alter table public.activities drop constraint if exists activities_type_check;
alter table public.activities add constraint activities_type_check
  check (type in ('whatsapp', 'call', 'email', 'demo_sent', 'proposal_sent', 'they_replied', 'meeting', 'note'));

-- New lead fields.
alter table public.leads add column if not exists niche         text;
alter table public.leads add column if not exists source        text;
alter table public.leads add column if not exists lost_reason   text;
alter table public.leads add column if not exists quote_sent_at date; -- day the proposal was sent
create index if not exists leads_user_niche_idx on public.leads (user_id, niche);

alter table public.settings add column if not exists cad_to_inr numeric(10, 2) not null default 61;

-- message_templates — own WhatsApp / email messages with {name}, {business}, {demo_url}…
create table if not exists public.message_templates (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null,
  kind        text not null default 'other'
              check (kind in ('first', 'follow_up_1', 'follow_up_2', 'follow_up_3', 'proposal_follow_up', 'other')),
  channel     text not null default 'whatsapp' check (channel in ('whatsapp', 'email')),
  subject     text,
  body        text not null,
  created_at  timestamptz not null default now()
);
create index if not exists message_templates_user_idx on public.message_templates (user_id, created_at);

-- =====================================================================
-- Any country + live ₹ rates (supabase/migrations/003_any_country_fx.sql)
-- =====================================================================

-- Any country (ISO 2-letter) and any currency (ISO 3-letter) — replaces the IN/US/CA + INR/USD/CAD checks above.
alter table public.leads drop constraint if exists leads_country_check;
alter table public.leads add constraint leads_country_check check (country ~ '^[A-Z]{2}$');
alter table public.leads drop constraint if exists leads_quote_currency_check;
alter table public.leads add constraint leads_quote_currency_check check (quote_currency ~ '^[A-Z]{3}$');
alter table public.leads drop constraint if exists leads_currency_check;
alter table public.leads add constraint leads_currency_check check (currency ~ '^[A-Z]{3}$');
alter table public.payments drop constraint if exists payments_currency_check;
alter table public.payments add constraint payments_currency_check check (currency ~ '^[A-Z]{3}$');

-- fx_rates — live rates (ExchangeRate-API), cached once a day. rate_to_inr = ₹ for 1 unit.
-- settings.usd_to_inr / cad_to_inr are kept but no longer used.
create table if not exists public.fx_rates (
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  currency     text not null check (currency ~ '^[A-Z]{3}$'),
  rate_to_inr  numeric not null check (rate_to_inr > 0),
  updated_at   timestamptz not null default now(),
  primary key (user_id, currency)
);

-- =====================================================================
-- Step C — monthly goals (supabase/migrations/004_monthly_goals.sql)
-- =====================================================================
create table if not exists public.monthly_goals (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  month       text not null check (month ~ '^[0-9]{4}-[0-9]{2}$'), -- e.g. '2026-12'
  goal_inr    numeric(12, 2) not null check (goal_inr >= 0),
  created_at  timestamptz not null default now(),
  unique (user_id, month)
);

-- =====================================================================
-- Step D — schedule, tasks time + priority, Day Score (supabase/migrations/005_schedule.sql)
-- =====================================================================
alter table public.tasks add column if not exists time     text check (time ~ '^[0-9]{2}:[0-9]{2}$');
alter table public.tasks add column if not exists priority text not null default 'normal'
  check (priority in ('high', 'normal', 'low'));

-- start_time / end_time: "HH:MM" or a prayer key (moves with the prayer times).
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

-- meetings — booked calls. starts_at is the real moment (shown in IST + client_timezone).
create table if not exists public.meetings (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  lead_id          uuid references public.leads (id) on delete set null,
  title            text not null,
  starts_at        timestamptz not null,
  duration         integer not null default 30 check (duration between 5 and 600), -- minutes
  link             text,
  client_timezone  text not null default 'Asia/Kolkata',
  notes            text,
  outcome          text not null default 'scheduled' check (outcome in ('scheduled', 'done', 'no_show')),
  created_at       timestamptz not null default now()
);
create index if not exists meetings_user_start_idx on public.meetings (user_id, starts_at);
create index if not exists meetings_lead_idx on public.meetings (lead_id);

-- =====================================================================
-- Step G — when a lead was won, for the weekly review (supabase/migrations/007_won_at.sql)
-- =====================================================================
alter table public.leads add column if not exists won_at timestamptz;

create or replace function public.set_lead_won_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'won' and (tg_op = 'INSERT' or old.status is distinct from 'won') then
    new.won_at := coalesce(new.won_at, now());
  elsif new.status <> 'won' then
    new.won_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists leads_set_won_at on public.leads;
create trigger leads_set_won_at
  before insert or update of status on public.leads
  for each row execute function public.set_lead_won_at();

update public.leads
set won_at = coalesce(last_contacted_at, created_at)
where status = 'won' and won_at is null;

create index if not exists leads_user_won_idx on public.leads (user_id, won_at);

-- =====================================================================
-- Row Level Security: only the owner can read/write their own rows
-- =====================================================================
do $$
declare
  t text;
begin
  foreach t in array array['deen_log', 'daily_work', 'tasks', 'leads', 'payments', 'settings', 'activities', 'message_templates', 'fx_rates', 'monthly_goals', 'time_blocks', 'day_scores', 'meetings']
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

-- =====================================================================
-- Auto-create the settings row when a user is created
-- =====================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.settings (user_id) values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill settings for any user that already exists.
insert into public.settings (user_id)
select id from auth.users
on conflict (user_id) do nothing;

-- December 2026 goal: first ₹1,00,000.
insert into public.monthly_goals (user_id, month, goal_inr)
select id, '2026-12', 100000 from auth.users
on conflict (user_id, month) do nothing;
