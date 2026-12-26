-- Phase 23: Home Services professional earnings and commission.
-- Run in the Supabase SQL Editor AFTER phase22_connections_services.sql. Safe to run twice.
--
-- How it works
--   * Customer sees only the full service price (stored on cs_bookings).
--   * When a professional accepts (or admin assigns) a job, the commission % in force is
--     copied into cs_earnings together with the calculated amounts. Later rate changes
--     never alter old bookings.
--   * cs_earnings is readable ONLY by the professional it belongs to and by admins,
--     so customers can never read commission figures.
--   * Money flow: job completed -> customer (or admin) verifies -> earnings pending for
--     the hold period -> available for payout -> admin marks processing -> admin marks paid.

-- 1. Admin-configurable settings (commission %, payout hold days) ----------
create table if not exists public.cs_config (key text primary key, value text not null);
alter table public.cs_config enable row level security;
drop policy if exists "cs cfg read" on public.cs_config;
create policy "cs cfg read" on public.cs_config for select to authenticated
  using (public.is_admin() or exists (select 1 from public.cs_pros p where p.user_id = auth.uid() and p.status = 'approved'));
drop policy if exists "cs cfg admin" on public.cs_config;
create policy "cs cfg admin" on public.cs_config for all to authenticated using (public.is_admin()) with check (public.is_admin());
insert into public.cs_config (key, value) values ('commission_pct', '20'), ('hold_days', '2') on conflict (key) do nothing;

create or replace function public.cs_cfg_num(k text, d numeric)
returns numeric language sql stable security definer set search_path = public as $$
  select coalesce((select value::numeric from public.cs_config where key = k), d);
$$;
revoke all on function public.cs_cfg_num(text, numeric) from public, anon, authenticated;

create or replace function public.cs_set_config(p_key text, p_value numeric)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if p_key = 'commission_pct' then
    if p_value is null or p_value < 0 or p_value > 90 then raise exception 'Commission must be between 0 and 90 percent.'; end if;
  elsif p_key = 'hold_days' then
    if p_value is null or p_value < 0 or p_value > 30 or p_value <> trunc(p_value) then raise exception 'Hold days must be a whole number from 0 to 30.'; end if;
  else
    raise exception 'Unknown setting.';
  end if;
  insert into public.cs_config (key, value) values (p_key, p_value::text)
  on conflict (key) do update set value = excluded.value;
end;
$$;
grant execute on function public.cs_set_config(text, numeric) to authenticated;

-- 2. Booking lifecycle columns (customer-safe) -----------------------------
alter table public.cs_bookings add column if not exists started_at timestamptz;
alter table public.cs_bookings add column if not exists completed_at timestamptz;
alter table public.cs_bookings add column if not exists verified_at timestamptz;
alter table public.cs_bookings drop constraint if exists cs_bookings_status_check;
alter table public.cs_bookings add constraint cs_bookings_status_check
  check (status in ('requested', 'assigned', 'in_progress', 'completed', 'cancelled'));
update public.cs_bookings set completed_at = coalesce(paid_at, created_at) where status = 'completed' and completed_at is null;

-- 3. Earnings ledger (private: professional + admin only) ------------------
create table if not exists public.cs_earnings (
  booking_id uuid primary key references public.cs_bookings (id) on delete cascade,
  pro_id uuid not null references public.cs_pros (id) on delete cascade,
  service_name text not null,
  price numeric(10, 2) not null,
  commission_pct numeric(5, 2) not null,
  commission_amount numeric(10, 2) not null,
  pro_amount numeric(10, 2) not null,
  state text not null default 'open' check (state in ('open', 'pending', 'processing', 'paid')),
  verified_at timestamptz,
  available_on timestamptz,
  processing_at timestamptz,
  paid_at timestamptz,
  reference text,
  created_at timestamptz not null default now()
);
create index if not exists cs_earnings_pro_idx on public.cs_earnings (pro_id, created_at desc);
alter table public.cs_earnings enable row level security;
drop policy if exists "cs earnings read" on public.cs_earnings;
create policy "cs earnings read" on public.cs_earnings for select to authenticated
  using (public.is_admin() or exists (select 1 from public.cs_pros p where p.id = pro_id and p.user_id = auth.uid()));
-- no insert/update/delete policies: only the functions below can change it

-- payout records now carry the booking
alter table public.cs_payouts add column if not exists booking_id uuid references public.cs_bookings (id) on delete set null;
alter table public.cs_payouts add column if not exists service_name text;
alter table public.cs_payouts add column if not exists customer_amount numeric(10, 2);
alter table public.cs_payouts add column if not exists reference text;
alter table public.cs_payouts add column if not exists status text not null default 'paid';

-- 4. Functions -------------------------------------------------------------
-- Copies the commission in force onto the booking (internal)
create or replace function public.cs_snapshot(p_booking uuid, p_pro uuid)
returns void language plpgsql security definer set search_path = public as $$
declare pct numeric; c numeric; b record;
begin
  select * into b from public.cs_bookings where id = p_booking;
  pct := public.cs_cfg_num('commission_pct', 20);
  c := round(b.price * pct / 100, 2);
  insert into public.cs_earnings (booking_id, pro_id, service_name, price, commission_pct, commission_amount, pro_amount)
  values (b.id, p_pro, b.service_name, b.price, pct, c, b.price - c)
  on conflict (booking_id) do update
    set pro_id = excluded.pro_id, commission_pct = excluded.commission_pct,
        commission_amount = excluded.commission_amount, pro_amount = excluded.pro_amount
    where public.cs_earnings.state = 'open';
end;
$$;
revoke all on function public.cs_snapshot(uuid, uuid) from public, anon, authenticated;

-- Open jobs now show the professional's estimated earnings (still no customer phone/address)
drop function if exists public.cs_open_jobs();
create or replace function public.cs_open_jobs()
returns table (id uuid, service_name text, price numeric, city text, scheduled_date date, slot text, created_at timestamptz,
               commission_pct numeric, commission_amount numeric, pro_amount numeric)
language sql stable security definer set search_path = public as $$
  select b.id, b.service_name, b.price, b.city, b.scheduled_date, b.slot, b.created_at,
         public.cs_cfg_num('commission_pct', 20),
         round(b.price * public.cs_cfg_num('commission_pct', 20) / 100, 2),
         b.price - round(b.price * public.cs_cfg_num('commission_pct', 20) / 100, 2)
  from public.cs_bookings b
  join public.cs_pros p on p.user_id = auth.uid() and p.status = 'approved'
  where b.status = 'requested' and b.category_id = any (p.category_ids) and b.scheduled_date >= current_date
  order by b.scheduled_date, b.created_at;
$$;
grant execute on function public.cs_open_jobs() to authenticated;

create or replace function public.cs_claim(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare p record; n int;
begin
  select * into p from public.cs_pros where user_id = auth.uid() and status = 'approved';
  if not found then raise exception 'Only approved team members can accept jobs.'; end if;
  update public.cs_bookings b
     set status = 'assigned', pro_id = p.id, pro_name = p.full_name, pro_phone = p.phone
   where b.id = p_id and b.status = 'requested' and b.category_id = any (p.category_ids);
  get diagnostics n = row_count;
  if n = 0 then raise exception 'This job is no longer available.'; end if;
  perform public.cs_snapshot(p_id, p.id);
end;
$$;
grant execute on function public.cs_claim(uuid) to authenticated;

create or replace function public.cs_assign(p_id uuid, p_pro uuid)
returns void language plpgsql security definer set search_path = public as $$
declare p record; n int;
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  select * into p from public.cs_pros where id = p_pro and status = 'approved';
  if not found then raise exception 'Choose an approved team member.'; end if;
  update public.cs_bookings set status = 'assigned', pro_id = p.id, pro_name = p.full_name, pro_phone = p.phone
   where id = p_id and status in ('requested', 'assigned');
  get diagnostics n = row_count;
  if n = 0 then raise exception 'This booking cannot be assigned.'; end if;
  perform public.cs_snapshot(p_id, p.id);
end;
$$;
grant execute on function public.cs_assign(uuid, uuid) to authenticated;

create or replace function public.cs_release(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.cs_bookings b set status = 'requested', pro_id = null, pro_name = null, pro_phone = null
   where b.id = p_id and b.status = 'assigned' and exists (select 1 from public.cs_pros p where p.id = b.pro_id and p.user_id = auth.uid());
  get diagnostics n = row_count;
  if n = 0 then raise exception 'You cannot release this job.'; end if;
  delete from public.cs_earnings where booking_id = p_id and state = 'open';
end;
$$;
grant execute on function public.cs_release(uuid) to authenticated;

create or replace function public.cs_start(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.cs_bookings b set status = 'in_progress', started_at = now()
   where b.id = p_id and b.status = 'assigned' and exists (select 1 from public.cs_pros p where p.id = b.pro_id and p.user_id = auth.uid());
  get diagnostics n = row_count;
  if n = 0 then raise exception 'You cannot start this job.'; end if;
end;
$$;
grant execute on function public.cs_start(uuid) to authenticated;

create or replace function public.cs_complete(p_id uuid, p_method text)
returns void language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if p_method not in ('cash', 'upi') then raise exception 'Choose how the customer paid.'; end if;
  update public.cs_bookings b set status = 'completed', paid_method = p_method, paid_at = now(), completed_at = now()
   where b.id = p_id and b.status in ('assigned', 'in_progress') and exists (select 1 from public.cs_pros p where p.id = b.pro_id and p.user_id = auth.uid());
  get diagnostics n = row_count;
  if n = 0 then raise exception 'You cannot complete this job.'; end if;
end;
$$;
grant execute on function public.cs_complete(uuid, text) to authenticated;

-- Customer (or admin) confirms the service was done: earnings start their hold period
create or replace function public.cs_verify(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare n int; hold int;
begin
  update public.cs_bookings b set verified_at = now()
   where b.id = p_id and b.status = 'completed' and b.verified_at is null and (b.customer_id = auth.uid() or public.is_admin());
  get diagnostics n = row_count;
  if n = 0 then raise exception 'This booking cannot be confirmed.'; end if;
  hold := public.cs_cfg_num('hold_days', 2)::int;
  update public.cs_earnings set state = 'pending', verified_at = now(), available_on = now() + make_interval(days => hold)
   where booking_id = p_id and state = 'open';
end;
$$;
grant execute on function public.cs_verify(uuid) to authenticated;

create or replace function public.cs_cancel(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.cs_bookings b set status = 'cancelled'
   where b.id = p_id and (
     (b.status in ('requested', 'assigned') and (b.customer_id = auth.uid() or public.is_admin()))
     or (b.status = 'in_progress' and public.is_admin()));
  get diagnostics n = row_count;
  if n = 0 then raise exception 'This booking cannot be cancelled.'; end if;
  delete from public.cs_earnings where booking_id = p_id and state = 'open';
end;
$$;
grant execute on function public.cs_cancel(uuid) to authenticated;

-- Admin: payout steps
create or replace function public.cs_payout_processing(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  update public.cs_earnings set state = 'processing', processing_at = now()
   where booking_id = p_id and state = 'pending' and available_on <= now();
  get diagnostics n = row_count;
  if n = 0 then raise exception 'This earning is not available for payout yet.'; end if;
end;
$$;
grant execute on function public.cs_payout_processing(uuid) to authenticated;

create or replace function public.cs_payout_paid(p_id uuid, p_ref text)
returns void language plpgsql security definer set search_path = public as $$
declare e record; n int;
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if char_length(trim(coalesce(p_ref, ''))) < 3 then raise exception 'Enter the transaction or reference ID.'; end if;
  update public.cs_earnings set state = 'paid', paid_at = now(), reference = trim(p_ref)
   where booking_id = p_id and state in ('pending', 'processing') and available_on <= now()
   returning * into e;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'This earning cannot be marked paid yet.'; end if;
  insert into public.cs_payouts (pro_id, amount, period, note, booking_id, service_name, customer_amount, reference, status)
  values (e.pro_id, e.pro_amount, to_char(now(), 'Mon YYYY'), e.service_name, e.booking_id, e.service_name, e.price, e.reference, 'paid');
end;
$$;
grant execute on function public.cs_payout_paid(uuid, text) to authenticated;

-- 5. Backfill jobs that already exist (uses the current commission) ---------
insert into public.cs_earnings (booking_id, pro_id, service_name, price, commission_pct, commission_amount, pro_amount)
select b.id, b.pro_id, b.service_name, b.price, public.cs_cfg_num('commission_pct', 20),
       round(b.price * public.cs_cfg_num('commission_pct', 20) / 100, 2),
       b.price - round(b.price * public.cs_cfg_num('commission_pct', 20) / 100, 2)
from public.cs_bookings b
where b.pro_id is not null and b.status in ('assigned', 'in_progress', 'completed')
on conflict (booking_id) do nothing;

-- 6. Notifications ---------------------------------------------------------
create or replace function public.notify_cs_booking()
returns trigger language plpgsql security definer set search_path = public as $$
declare pu uuid; txt text;
begin
  if tg_op = 'UPDATE' and old.status <> new.status then
    txt := case new.status
      when 'in_progress' then 'service started'
      when 'completed' then 'completed. Please confirm it was done'
      else new.status end;
    insert into public.notifications (user_id, actor_id, type, preview)
    values (new.customer_id, null, 'cs_update', left(new.service_name || ' · ' || txt, 80));
    if new.status = 'assigned' and new.pro_id is not null then
      select user_id into pu from public.cs_pros where id = new.pro_id;
      insert into public.notifications (user_id, actor_id, type, preview)
      values (pu, null, 'cs_update', left('New job: ' || new.service_name, 80));
    end if;
  end if;
  return null;
end;
$$;

create or replace function public.notify_cs_earning()
returns trigger language plpgsql security definer set search_path = public as $$
declare pu uuid; txt text;
begin
  if tg_op = 'UPDATE' and old.state <> new.state then
    select user_id into pu from public.cs_pros where id = new.pro_id;
    txt := case new.state
      when 'pending' then 'Service confirmed. ₹' || new.pro_amount || ' earnings pending'
      when 'processing' then 'Payout of ₹' || new.pro_amount || ' is processing'
      when 'paid' then '₹' || new.pro_amount || ' paid to you'
      else null end;
    if txt is not null and pu is not null then
      insert into public.notifications (user_id, actor_id, type, preview) values (pu, null, 'cs_update', left(txt, 80));
    end if;
  end if;
  return null;
end;
$$;
drop trigger if exists notify_cs_earning on public.cs_earnings;
create trigger notify_cs_earning after update on public.cs_earnings
  for each row execute function public.notify_cs_earning();