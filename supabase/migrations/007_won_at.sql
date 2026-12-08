-- Step G — weekly review: remember WHEN a lead was won (for "Wins this week").
-- Paste into the Supabase SQL editor and Run. Safe to run more than once.
-- Nothing is dropped or renamed.

alter table public.leads add column if not exists won_at timestamptz;

-- Set won_at automatically whenever a lead moves to Won (from any screen),
-- clear it if the lead is moved out of Won again.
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

-- Leads that are already Won: best guess = last contact, else when they were added.
update public.leads
set won_at = coalesce(last_contacted_at, created_at)
where status = 'won' and won_at is null;

create index if not exists leads_user_won_idx on public.leads (user_id, won_at);
