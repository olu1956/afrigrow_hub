-- Free Tavily credit cap for Launch My Startup (safe to re-run).
-- Supabase → SQL Editor. This does not touch subscriptions or payments.
-- This is not a billing table. AfriGrow does not sell extra searches.
-- The balance stops at 1,000 credits per calendar month (UTC).

create table if not exists public.startup_search_ledger (
  month text primary key check (month ~ '^[0-9]{4}-[0-9]{2}$'),
  credits integer not null default 0 check (credits >= 0 and credits <= 1000),
  updated_at timestamptz not null default now()
);

alter table public.startup_search_ledger enable row level security;

revoke all on table public.startup_search_ledger from anon, authenticated;

comment on table public.startup_search_ledger is
  'Server-only count of free Tavily credits used by the market check. The cap is 1000 per UTC month. No payment is collected here.';

create or replace function public.reserve_startup_search_credits(needed integer)
returns integer
language plpgsql
security definer
set search_path = public
as $fn$
declare
  current_month text := to_char(now() at time zone 'utc', 'YYYY-MM');
  current_credits integer;
  reserved integer;
begin
  if needed is null or needed < 1 or needed > 2 then
    return 0;
  end if;

  insert into public.startup_search_ledger (month, credits)
  values (current_month, 0)
  on conflict (month) do nothing;

  select credits
    into current_credits
  from public.startup_search_ledger
  where month = current_month
  for update;

  if current_credits >= 1000 then
    return 0;
  end if;

  reserved := least(needed, 1000 - current_credits);

  update public.startup_search_ledger
  set credits = credits + reserved,
      updated_at = now()
  where month = current_month;

  return reserved;
end;
$fn$;

create or replace function public.release_startup_search_credits(unused integer)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  current_month text := to_char(now() at time zone 'utc', 'YYYY-MM');
begin
  if unused is null or unused < 1 or unused > 2 then
    return;
  end if;

  update public.startup_search_ledger
  set credits = greatest(0, credits - unused),
      updated_at = now()
  where month = current_month;
end;
$fn$;

create or replace function public.startup_search_credits_remaining()
returns integer
language plpgsql
security definer
set search_path = public
as $fn$
declare
  current_month text := to_char(now() at time zone 'utc', 'YYYY-MM');
  current_credits integer;
begin
  select credits
    into current_credits
  from public.startup_search_ledger
  where month = current_month;

  if current_credits is null then
    return 1000;
  end if;

  return greatest(0, 1000 - current_credits);
end;
$fn$;

revoke all on function public.reserve_startup_search_credits(integer) from public, anon, authenticated;
revoke all on function public.release_startup_search_credits(integer) from public, anon, authenticated;
revoke all on function public.startup_search_credits_remaining() from public, anon, authenticated;

grant execute on function public.reserve_startup_search_credits(integer) to service_role;
grant execute on function public.release_startup_search_credits(integer) to service_role;
grant execute on function public.startup_search_credits_remaining() to service_role;
