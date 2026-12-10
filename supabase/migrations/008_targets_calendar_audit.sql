-- Targets upgrade, live Home feed, calendar archive, audit log.
-- Paste into the Supabase SQL editor and Run. Safe to run more than once.
-- Nothing is dropped or renamed.

-- =====================================================================
-- 1. Targets: new leads + follow-ups, different targets per weekday
-- =====================================================================
alter table public.settings add column if not exists target_new_leads  integer not null default 5  check (target_new_leads >= 0);
alter table public.settings add column if not exists target_follow_ups integer not null default 10 check (target_follow_ups >= 0);
-- Only the weekdays that differ, e.g. {"sat": {"whatsapps": 10, "calls": 0, "emails": 5, "new_leads": 2, "follow_ups": 5}}
alter table public.settings add column if not exists weekday_targets   jsonb not null default '{}'::jsonb;

-- The targets you had on each day (past days are judged against these).
create table if not exists public.daily_targets (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date        date not null,
  whatsapps   integer not null default 0 check (whatsapps >= 0),
  calls       integer not null default 0 check (calls >= 0),
  emails      integer not null default 0 check (emails >= 0),
  new_leads   integer not null default 0 check (new_leads >= 0),
  follow_ups  integer not null default 0 check (follow_ups >= 0),
  created_at  timestamptz not null default now(),
  unique (user_id, date)
);

alter table public.daily_targets enable row level security;
drop policy if exists "owner_all" on public.daily_targets;
create policy "owner_all" on public.daily_targets for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.daily_targets to authenticated;
revoke all on public.daily_targets from anon;

-- =====================================================================
-- 2. Live Home: activities + new leads arrive instantly (Supabase Realtime)
-- =====================================================================
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'activities') then
      execute 'alter publication supabase_realtime add table public.activities';
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'leads') then
      execute 'alter publication supabase_realtime add table public.leads';
    end if;
  end if;
end
$$;

create index if not exists leads_user_created_idx on public.leads (user_id, created_at);

-- =====================================================================
-- 3. Audit log — filled only by the triggers below (the app can only read it)
-- =====================================================================
create table if not exists public.audit_log (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  entity      text not null check (entity in ('lead', 'payment', 'settings')),
  entity_id   uuid,            -- the lead / payment (kept after a delete, no link)
  action      text not null check (action in (
                'lead_created', 'lead_edited', 'stage_changed', 'lead_deleted',
                'payment_added', 'payment_paid', 'targets_changed')),
  label       text,            -- business / client name at that moment
  before      jsonb,           -- only the fields that changed
  after       jsonb
);
create index if not exists audit_log_user_time_idx on public.audit_log (user_id, created_at desc);

alter table public.audit_log enable row level security;
drop policy if exists "owner_read" on public.audit_log;
create policy "owner_read" on public.audit_log for select to authenticated
  using ((select auth.uid()) = user_id);
revoke all on public.audit_log from anon, authenticated;
grant select on public.audit_log to authenticated;

-- Changed fields only: { field: old } and { field: new }, skipping `ignore`.
create or replace function public.audit_diff(old_row jsonb, new_row jsonb, ignore text[], out before jsonb, out after jsonb)
language sql
immutable
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(n.key, o.value), '{}'::jsonb),
         coalesce(jsonb_object_agg(n.key, n.value), '{}'::jsonb)
  from jsonb_each(new_row) n
  join jsonb_each(old_row) o on o.key = n.key
  where n.value is distinct from o.value
    and not (n.key = any (ignore));
$$;

-- ---------- leads ----------
create or replace function public.audit_leads()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  d record;
  -- Changed automatically by logging a WhatsApp / call / reply (already on the timeline).
  skip text[] := array['id', 'user_id', 'created_at', 'status', 'last_contacted_at', 'last_contact_type',
                       'follow_up_count', 'waiting_on', 'temperature', 'next_follow_up', 'quote_sent_at', 'won_at'];
begin
  if tg_op = 'INSERT' then
    insert into public.audit_log (user_id, entity, entity_id, action, label, after)
    values (new.user_id, 'lead', new.id, 'lead_created', new.clinic_name,
            jsonb_strip_nulls(jsonb_build_object('status', new.status, 'country', new.country, 'niche', new.niche,
                                                 'city', new.city, 'source', new.source)));
    return new;
  elsif tg_op = 'DELETE' then
    insert into public.audit_log (user_id, entity, entity_id, action, label, before)
    values (old.user_id, 'lead', old.id, 'lead_deleted', old.clinic_name,
            jsonb_strip_nulls(jsonb_build_object('status', old.status, 'country', old.country, 'niche', old.niche,
                                                 'phone', old.phone, 'email', old.email)));
    return old;
  end if;

  if new.status is distinct from old.status then
    insert into public.audit_log (user_id, entity, entity_id, action, label, before, after)
    values (new.user_id, 'lead', new.id, 'stage_changed', new.clinic_name,
            jsonb_build_object('status', old.status), jsonb_build_object('status', new.status));
  end if;

  select * into d from public.audit_diff(to_jsonb(old), to_jsonb(new), skip);
  if d.after <> '{}'::jsonb then
    insert into public.audit_log (user_id, entity, entity_id, action, label, before, after)
    values (new.user_id, 'lead', new.id, 'lead_edited', new.clinic_name, d.before, d.after);
  end if;
  return new;
end;
$$;

drop trigger if exists leads_audit on public.leads;
create trigger leads_audit
  after insert or update or delete on public.leads
  for each row execute function public.audit_leads();

-- ---------- payments ----------
create or replace function public.audit_payments()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.audit_log (user_id, entity, entity_id, action, label, after)
    values (new.user_id, 'payment', new.id, 'payment_added', new.client_name,
            jsonb_strip_nulls(jsonb_build_object('amount', new.amount, 'currency', new.currency, 'type', new.type,
                                                 'status', new.status, 'due_date', new.due_date, 'paid_date', new.paid_date)));
  elsif new.status = 'paid' and old.status is distinct from 'paid' then
    insert into public.audit_log (user_id, entity, entity_id, action, label, before, after)
    values (new.user_id, 'payment', new.id, 'payment_paid', new.client_name,
            jsonb_build_object('status', old.status),
            jsonb_strip_nulls(jsonb_build_object('status', new.status, 'amount', new.amount, 'currency', new.currency,
                                                 'paid_date', new.paid_date)));
  end if;
  return new;
end;
$$;

drop trigger if exists payments_audit on public.payments;
create trigger payments_audit
  after insert or update on public.payments
  for each row execute function public.audit_payments();

-- ---------- settings (targets only) ----------
create or replace function public.audit_settings()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  keep text[] := array['target_whatsapps', 'target_calls', 'target_emails', 'target_new_leads', 'target_follow_ups', 'weekday_targets'];
  skip text[];
  d record;
begin
  select coalesce(array_agg(k), '{}') into skip
  from jsonb_object_keys(to_jsonb(new)) k
  where not (k = any (keep));

  select * into d from public.audit_diff(to_jsonb(old), to_jsonb(new), skip);
  if d.after <> '{}'::jsonb then
    insert into public.audit_log (user_id, entity, action, label, before, after)
    values (new.user_id, 'settings', 'targets_changed', 'Daily targets', d.before, d.after);
  end if;
  return new;
end;
$$;

drop trigger if exists settings_audit on public.settings;
create trigger settings_audit
  after update on public.settings
  for each row execute function public.audit_settings();

-- Trigger functions are not meant to be called directly.
revoke execute on function public.audit_leads() from public, anon, authenticated;
revoke execute on function public.audit_payments() from public, anon, authenticated;
revoke execute on function public.audit_settings() from public, anon, authenticated;
