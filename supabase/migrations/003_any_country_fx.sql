-- Any country + any currency + live ₹ rates
-- Paste into the Supabase SQL editor and Run. Safe to run more than once.
-- Run 001 and 002 first if you haven't yet.

-- Leads can be from ANY country (2-letter ISO code, e.g. IN, US, AE, GB).
alter table public.leads drop constraint if exists leads_country_check;
alter table public.leads add constraint leads_country_check check (country ~ '^[A-Z]{2}$');

-- Any currency (3-letter ISO code, e.g. INR, USD, EUR, AED).
alter table public.leads drop constraint if exists leads_quote_currency_check;
alter table public.leads add constraint leads_quote_currency_check check (quote_currency ~ '^[A-Z]{3}$');
alter table public.leads drop constraint if exists leads_currency_check;
alter table public.leads add constraint leads_currency_check check (currency ~ '^[A-Z]{3}$');
alter table public.payments drop constraint if exists payments_currency_check;
alter table public.payments add constraint payments_currency_check check (currency ~ '^[A-Z]{3}$');

-- fx_rates — live rates from ExchangeRate-API, cached once a day.
-- rate_to_inr = how many ₹ for 1 unit (USD → ~85).
-- (settings.usd_to_inr / cad_to_inr stay in the table but are no longer used.)
create table if not exists public.fx_rates (
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  currency     text not null check (currency ~ '^[A-Z]{3}$'),
  rate_to_inr  numeric not null check (rate_to_inr > 0),
  updated_at   timestamptz not null default now(),
  primary key (user_id, currency)
);

-- Only the owner can read/write their rates.
alter table public.fx_rates enable row level security;
drop policy if exists "owner_all" on public.fx_rates;
create policy "owner_all" on public.fx_rates for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.fx_rates to authenticated;
revoke all on public.fx_rates from anon;
