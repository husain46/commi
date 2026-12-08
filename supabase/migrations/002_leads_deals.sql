-- Step B — leads that help close deals
-- Paste into the Supabase SQL editor and Run. Safe to run more than once.
-- Run 001_followups.sql first if you haven't yet.

-- Countries: India, USA, Canada.
alter table public.leads drop constraint if exists leads_country_check;
alter table public.leads add constraint leads_country_check check (country in ('IN', 'US', 'CA'));

-- Stages: New → Talking → Demo sent → Proposal sent → Won / Lost.
alter table public.leads drop constraint if exists leads_status_check;
alter table public.leads add constraint leads_status_check
  check (status in ('new', 'talking', 'demo', 'proposal', 'won', 'lost'));

-- Currencies everywhere: INR, USD, CAD.
alter table public.leads drop constraint if exists leads_quote_currency_check;
alter table public.leads add constraint leads_quote_currency_check check (quote_currency in ('INR', 'USD', 'CAD'));
alter table public.payments drop constraint if exists payments_currency_check;
alter table public.payments add constraint payments_currency_check check (currency in ('INR', 'USD', 'CAD'));

-- New lead fields.
alter table public.leads add column if not exists niche         text;
alter table public.leads add column if not exists source        text;
alter table public.leads add column if not exists lost_reason   text;
alter table public.leads add column if not exists quote_sent_at date; -- day the proposal was sent
create index if not exists leads_user_niche_idx on public.leads (user_id, niche);

-- Canadian dollar rate (USD rate already exists).
alter table public.settings add column if not exists cad_to_inr numeric(10, 2) not null default 61;

-- New activity type: proposal sent.
alter table public.activities drop constraint if exists activities_type_check;
alter table public.activities add constraint activities_type_check
  check (type in ('whatsapp', 'call', 'email', 'demo_sent', 'proposal_sent', 'they_replied', 'meeting', 'note'));

-- message_templates — Shahid's own WhatsApp / email messages with {name}, {business}, {demo_url}…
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

-- Only the owner can read/write their templates.
alter table public.message_templates enable row level security;
drop policy if exists "owner_all" on public.message_templates;
create policy "owner_all" on public.message_templates for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.message_templates to authenticated;
revoke all on public.message_templates from anon;
