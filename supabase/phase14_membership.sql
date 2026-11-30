-- Phase 14: Membership (Free / Prime / Business Pro)
-- Run in Supabase → SQL Editor AFTER phase13_wallet_referrals.sql. Safe to run more than once.
-- Plans are prepaid for 1, 3 or 12 months, paid with reward credits or paid directly and activated by an admin.

-- ============ Plans ============
create table if not exists public.membership_plans (
  id text primary key check (id in ('free', 'prime', 'pro')),
  name text not null,
  price_month numeric(10, 2) not null default 0,
  max_businesses integer not null,
  max_products integer,                       -- null = unlimited, per business
  sort integer not null default 0,
  features text[] not null default '{}',
  coming text[] not null default '{}'
);

insert into public.membership_plans (id, name, price_month, max_businesses, max_products, sort, features, coming) values
  ('free', 'Free', 0, 2, 10, 1,
    array['Up to 2 businesses', 'Up to 10 products per business', 'Marketplace, jobs, events, learning and partnerships', 'Leads and analytics'],
    array[]::text[]),
  ('prime', 'Prime', 199, 5, 100, 2,
    array['Up to 5 businesses', 'Up to 100 products per business', 'Everything in Free'],
    array['AI Hub access (when it launches)', 'Priority support']),
  ('pro', 'Business Pro', 499, 20, null, 3,
    array['Up to 20 businesses', 'Unlimited products per business', 'Everything in Prime'],
    array['Advanced analytics', 'Verified-business fast track'])
on conflict (id) do update set
  name = excluded.name, price_month = excluded.price_month, max_businesses = excluded.max_businesses,
  max_products = excluded.max_products, sort = excluded.sort, features = excluded.features, coming = excluded.coming;

alter table public.membership_plans enable row level security;
drop policy if exists "Read plans" on public.membership_plans;
create policy "Read plans" on public.membership_plans for select to authenticated using (true);

-- ============ Memberships (written only by the functions below) ============
create table if not exists public.memberships (
  user_id uuid primary key references auth.users (id) on delete cascade,
  plan text not null references public.membership_plans (id),
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  updated_at timestamptz not null default now()
);
alter table public.memberships enable row level security;
drop policy if exists "Read my membership" on public.memberships;
create policy "Read my membership" on public.memberships for select to authenticated using (user_id = auth.uid());

create table if not exists public.membership_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  plan text not null references public.membership_plans (id),
  months integer not null,
  amount numeric(12, 2) not null,
  method text not null check (method in ('credits', 'direct')),
  period_start timestamptz not null,
  period_end timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists membership_payments_user_idx on public.membership_payments (user_id, created_at desc);
alter table public.membership_payments enable row level security;
drop policy if exists "Read my payments" on public.membership_payments;
create policy "Read my payments" on public.membership_payments for select to authenticated using (user_id = auth.uid());

create table if not exists public.membership_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  plan text not null references public.membership_plans (id),
  months integer not null,
  note text check (char_length(note) <= 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);
alter table public.membership_requests enable row level security;
drop policy if exists "Read my requests" on public.membership_requests;
create policy "Read my requests" on public.membership_requests for select to authenticated using (user_id = auth.uid());

-- Wallet ledger gets a "membership" kind
alter table public.wallet_transactions drop constraint if exists wallet_transactions_kind_check;
alter table public.wallet_transactions add constraint wallet_transactions_kind_check
  check (kind in ('referral_reward', 'referral_bonus', 'adjustment', 'membership'));

-- ============ Current plan + limits ============
create or replace function public.plan_of(uid uuid)
returns text language sql stable security definer set search_path = public as $$
  select coalesce((select plan from public.memberships where user_id = uid and expires_at > now()), 'free');
$$;

create or replace function public.enforce_business_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare p public.membership_plans; n integer;
begin
  if coalesce(auth.role(), '') = 'authenticated' then
    select * into p from public.membership_plans where id = public.plan_of(new.owner_id);
    select count(*) into n from public.businesses where owner_id = new.owner_id;
    if n >= p.max_businesses then
      raise exception 'Your % plan allows % businesses. Upgrade your membership to add more.', p.name, p.max_businesses;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists enforce_business_limit on public.businesses;
create trigger enforce_business_limit before insert on public.businesses
  for each row execute function public.enforce_business_limit();

create or replace function public.enforce_product_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare p public.membership_plans; n integer; owner uuid;
begin
  if coalesce(auth.role(), '') = 'authenticated' then
    select owner_id into owner from public.businesses where id = new.business_id;
    select * into p from public.membership_plans where id = public.plan_of(owner);
    if p.max_products is not null then
      select count(*) into n from public.products where business_id = new.business_id;
      if n >= p.max_products then
        raise exception 'Your % plan allows % products per business. Upgrade your membership to add more.', p.name, p.max_products;
      end if;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists enforce_product_limit on public.products;
create trigger enforce_product_limit before insert on public.products
  for each row execute function public.enforce_product_limit();

-- ============ Buy / cancel / request ============
create or replace function public.subscribe_with_credits(p_plan text, p_months integer)
returns timestamptz
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  pl public.membership_plans;
  cost numeric; bal numeric;
  cur public.memberships;
  start_at timestamptz; end_at timestamptz;
begin
  if me is null then raise exception 'Please sign in first'; end if;
  select * into pl from public.membership_plans where id = p_plan;
  if not found or pl.price_month <= 0 then raise exception 'Choose a paid plan'; end if;
  if p_months not in (1, 3, 12) then raise exception 'Choose 1, 3 or 12 months'; end if;

  perform 1 from public.profiles where id = me for update;   -- one purchase at a time per member
  cost := pl.price_month * p_months;
  select coalesce(sum(amount), 0) into bal from public.wallet_transactions where user_id = me;
  if bal < cost then
    raise exception 'Not enough credits: you have ₹%, this costs ₹%', bal, cost;
  end if;

  select * into cur from public.memberships where user_id = me;
  if found and cur.plan = p_plan and cur.expires_at > now() then start_at := cur.expires_at; else start_at := now(); end if;
  end_at := start_at + make_interval(months => p_months);

  insert into public.memberships (user_id, plan, started_at, expires_at, updated_at)
  values (me, p_plan, start_at, end_at, now())
  on conflict (user_id) do update set plan = excluded.plan, started_at = excluded.started_at, expires_at = excluded.expires_at, updated_at = now();

  insert into public.wallet_transactions (user_id, amount, kind, description)
  values (me, -cost, 'membership', pl.name || ' membership · ' || p_months || ' month(s)');
  insert into public.membership_payments (user_id, plan, months, amount, method, period_start, period_end)
  values (me, p_plan, p_months, cost, 'credits', start_at, end_at);
  return end_at;
end;
$$;
revoke all on function public.subscribe_with_credits(text, integer) from public;
grant execute on function public.subscribe_with_credits(text, integer) to authenticated;

create or replace function public.cancel_membership()
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  delete from public.memberships where user_id = auth.uid();
end;
$$;
revoke all on function public.cancel_membership() from public;
grant execute on function public.cancel_membership() to authenticated;

create or replace function public.request_membership(p_plan text, p_months integer, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare pl public.membership_plans;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  select * into pl from public.membership_plans where id = p_plan;
  if not found or pl.price_month <= 0 then raise exception 'Choose a paid plan'; end if;
  if p_months not in (1, 3, 12) then raise exception 'Choose 1, 3 or 12 months'; end if;
  if exists (select 1 from public.membership_requests where user_id = auth.uid() and status = 'pending') then
    raise exception 'You already have a pending request';
  end if;
  insert into public.membership_requests (user_id, plan, months, note) values (auth.uid(), p_plan, p_months, left(p_note, 500));
end;
$$;
revoke all on function public.request_membership(text, integer, text) from public;
grant execute on function public.request_membership(text, integer, text) to authenticated;

-- ADMIN ONLY: run from the Supabase SQL Editor after you receive payment, e.g.
--   select public.admin_grant_membership('<user uuid>', 'prime', 1, 199, 'UPI payment');
-- Refuses to run for signed-in app users.
create or replace function public.admin_grant_membership(p_user uuid, p_plan text, p_months integer, p_amount numeric default 0, p_note text default null)
returns timestamptz
language plpgsql security definer set search_path = public as $$
declare cur public.memberships; start_at timestamptz; end_at timestamptz;
begin
  if coalesce(auth.role(), '') = 'authenticated' then raise exception 'Not allowed'; end if;
  if not exists (select 1 from public.membership_plans where id = p_plan and price_month > 0) then raise exception 'Unknown paid plan'; end if;
  select * into cur from public.memberships where user_id = p_user;
  if found and cur.plan = p_plan and cur.expires_at > now() then start_at := cur.expires_at; else start_at := now(); end if;
  end_at := start_at + make_interval(months => p_months);
  insert into public.memberships (user_id, plan, started_at, expires_at, updated_at)
  values (p_user, p_plan, start_at, end_at, now())
  on conflict (user_id) do update set plan = excluded.plan, started_at = excluded.started_at, expires_at = excluded.expires_at, updated_at = now();
  insert into public.membership_payments (user_id, plan, months, amount, method, period_start, period_end)
  values (p_user, p_plan, p_months, coalesce(p_amount, 0), 'direct', start_at, end_at);
  update public.membership_requests set status = 'approved' where user_id = p_user and status = 'pending';
  return end_at;
end;
$$;
revoke all on function public.admin_grant_membership(uuid, text, integer, numeric, text) from public;
