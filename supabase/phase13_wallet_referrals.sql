-- Phase 13: Referrals + reward-credit wallet
-- Run in Supabase → SQL Editor AFTER phase12_partnerships.sql. Safe to run more than once.
-- Reward credits are platform credits (not cash). Sales/purchase history in the Wallet comes from the existing orders table.

-- ============ Referral codes on profiles ============
alter table public.profiles add column if not exists referral_code text;
alter table public.profiles add column if not exists referred_by uuid references auth.users (id) on delete set null;
create unique index if not exists profiles_referral_code_key on public.profiles (referral_code);

create or replace function public.make_referral_code()
returns trigger language plpgsql as $$
declare c text;
begin
  if new.referral_code is null then
    loop
      c := 'CN' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
      exit when not exists (select 1 from public.profiles where referral_code = c);
    end loop;
    new.referral_code := c;
  end if;
  return new;
end;
$$;
drop trigger if exists make_referral_code on public.profiles;
create trigger make_referral_code before insert on public.profiles
  for each row execute function public.make_referral_code();

-- Backfill existing members
do $$
declare r record; c text;
begin
  for r in select id from public.profiles where referral_code is null loop
    loop
      c := 'CN' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
      exit when not exists (select 1 from public.profiles where referral_code = c);
    end loop;
    update public.profiles set referral_code = c where id = r.id;
  end loop;
end $$;

-- Members can't edit their own code or "referred by"
create or replace function public.guard_profile_referral()
returns trigger language plpgsql as $$
begin
  if coalesce(auth.role(), '') = 'authenticated' and coalesce(current_setting('app.referral_sync', true), '') <> '1' then
    new.referral_code := old.referral_code;
    new.referred_by := old.referred_by;
  end if;
  return new;
end;
$$;
drop trigger if exists guard_profile_referral on public.profiles;
create trigger guard_profile_referral before update on public.profiles
  for each row execute function public.guard_profile_referral();

-- ============ Wallet ledger (credits only; written by the server) ============
create table if not exists public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  amount numeric(12, 2) not null,
  kind text not null check (kind in ('referral_reward', 'referral_bonus', 'adjustment')),
  description text,
  created_at timestamptz not null default now()
);
create index if not exists wallet_tx_user_idx on public.wallet_transactions (user_id, created_at desc);

alter table public.wallet_transactions enable row level security;
drop policy if exists "Read my wallet" on public.wallet_transactions;
create policy "Read my wallet" on public.wallet_transactions for select to authenticated using (user_id = auth.uid());
-- no insert/update/delete policies: members cannot create credits

-- ============ Referrals ============
create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references auth.users (id) on delete cascade,
  referred_id uuid not null unique references auth.users (id) on delete cascade,
  reward numeric(12, 2) not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists referrals_referrer_idx on public.referrals (referrer_id, created_at desc);

alter table public.referrals enable row level security;
drop policy if exists "See my referrals" on public.referrals;
create policy "See my referrals" on public.referrals for select to authenticated
  using (referrer_id = auth.uid() or referred_id = auth.uid());

-- Use someone's code (once per member). Returns the credits you received.
create or replace function public.claim_referral(p_code text)
returns numeric
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  referrer uuid;
  already uuid;
  reward_referrer constant numeric := 50;   -- credits for the member who invited
  reward_new constant numeric := 25;        -- credits for the new member
begin
  if me is null then raise exception 'Please sign in first'; end if;
  select referred_by into already from public.profiles where id = me;
  if already is not null or exists (select 1 from public.referrals where referred_id = me) then
    raise exception 'You have already used a referral code';
  end if;
  select id into referrer from public.profiles where referral_code = upper(btrim(p_code));
  if referrer is null then raise exception 'That referral code was not found'; end if;
  if referrer = me then raise exception 'You cannot use your own code'; end if;

  perform set_config('app.referral_sync', '1', true);
  update public.profiles set referred_by = referrer where id = me;
  perform set_config('app.referral_sync', '', true);

  insert into public.referrals (referrer_id, referred_id, reward) values (referrer, me, reward_referrer);
  insert into public.wallet_transactions (user_id, amount, kind, description)
  values (referrer, reward_referrer, 'referral_reward', 'A friend joined with your code'),
         (me, reward_new, 'referral_bonus', 'Welcome bonus for using a referral code');
  insert into public.notifications (user_id, actor_id, type, preview)
  values (referrer, me, 'referral', '+' || reward_referrer::text || ' credits');
  return reward_new;
end;
$$;
revoke all on function public.claim_referral(text) from public;
grant execute on function public.claim_referral(text) to authenticated;

-- ============ Notification type ============
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('like', 'comment', 'connection_request', 'connection_accepted', 'enquiry', 'order_new', 'order_update',
                  'review', 'job_application', 'application_update', 'event_register', 'enrollment', 'enrollment_update',
                  'partner_request', 'partner_update', 'referral'));
