-- Phase 16: AI Hub (daily limits by plan, usage, saved results)
-- Run in Supabase → SQL Editor AFTER phase15_admin.sql. Safe to run more than once.

alter table public.membership_plans add column if not exists ai_daily_limit integer not null default 10;
update public.membership_plans set ai_daily_limit = 10 where id = 'free';
update public.membership_plans set ai_daily_limit = 60 where id = 'prime';
update public.membership_plans set ai_daily_limit = 250 where id = 'pro';

update public.membership_plans set
  features = array['Up to 2 businesses', 'Up to 10 products per business', 'Marketplace, jobs, events, learning and partnerships', 'Leads and analytics', 'AI Hub: 10 requests a day'],
  coming = array[]::text[]
where id = 'free';
update public.membership_plans set
  features = array['Up to 5 businesses', 'Up to 100 products per business', 'Everything in Free', 'AI Hub: 60 requests a day'],
  coming = array['Priority support']
where id = 'prime';
update public.membership_plans set
  features = array['Up to 20 businesses', 'Unlimited products per business', 'Everything in Prime', 'AI Hub: 250 requests a day'],
  coming = array['Advanced analytics', 'Verified-business fast track']
where id = 'pro';

-- Requests used per day (India time)
create table if not exists public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  uses integer not null default 0,
  primary key (user_id, day)
);
alter table public.ai_usage enable row level security;
drop policy if exists "Read my AI usage" on public.ai_usage;
create policy "Read my AI usage" on public.ai_usage for select to authenticated using (user_id = auth.uid());

create or replace function public.ai_use_quota()
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); lim integer; d date := (now() at time zone 'Asia/Kolkata')::date; n integer;
begin
  if me is null then raise exception 'Please sign in first'; end if;
  select ai_daily_limit into lim from public.membership_plans where id = public.plan_of(me);
  insert into public.ai_usage (user_id, day, uses) values (me, d, 0) on conflict do nothing;
  update public.ai_usage set uses = uses + 1 where user_id = me and day = d and uses < lim returning uses into n;
  if n is null then return jsonb_build_object('ok', false, 'used', lim, 'limit', lim); end if;
  return jsonb_build_object('ok', true, 'used', n, 'limit', lim);
end;
$$;

create or replace function public.ai_refund_quota()
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.ai_usage set uses = greatest(uses - 1, 0)
  where user_id = auth.uid() and day = (now() at time zone 'Asia/Kolkata')::date;
end;
$$;

create or replace function public.ai_status()
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); lim integer; n integer;
begin
  if me is null then raise exception 'Please sign in first'; end if;
  select ai_daily_limit into lim from public.membership_plans where id = public.plan_of(me);
  select coalesce(uses, 0) into n from public.ai_usage where user_id = me and day = (now() at time zone 'Asia/Kolkata')::date;
  return jsonb_build_object('used', coalesce(n, 0), 'limit', lim, 'plan', public.plan_of(me));
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['ai_use_quota()', 'ai_refund_quota()', 'ai_status()'] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- Saved results (private to each member)
create table if not exists public.ai_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  tool text not null,
  title text,
  input text check (char_length(input) <= 6000),
  output text not null check (char_length(output) <= 20000),
  created_at timestamptz not null default now()
);
create index if not exists ai_history_user_idx on public.ai_history (user_id, created_at desc);
alter table public.ai_history enable row level security;
drop policy if exists "My AI history" on public.ai_history;
create policy "My AI history" on public.ai_history for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());