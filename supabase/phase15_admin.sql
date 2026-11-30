-- Phase 15: Admin dashboard
-- Run in Supabase → SQL Editor AFTER phase14_membership.sql. Safe to run more than once.
--
-- Make yourself an admin (replace the email), after running this file:
--   insert into public.admins (user_id) select id from auth.users where email = 'you@example.com' on conflict do nothing;
-- Admins are only ever added from the SQL Editor, never from the app.

create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
drop policy if exists "Read own admin row" on public.admins;
create policy "Read own admin row" on public.admins for select to authenticated using (user_id = auth.uid());

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- ============ Audit log ============
create table if not exists public.admin_log (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references auth.users (id) on delete set null,
  action text not null,
  target text,
  detail text,
  created_at timestamptz not null default now()
);
create index if not exists admin_log_idx on public.admin_log (created_at desc);
alter table public.admin_log enable row level security;
drop policy if exists "Admins read log" on public.admin_log;
create policy "Admins read log" on public.admin_log for select to authenticated using (public.is_admin());

create or replace function public.log_admin(p_action text, p_target text, p_detail text)
returns void language sql security definer set search_path = public as $$
  insert into public.admin_log (admin_id, action, target, detail) values (auth.uid(), p_action, p_target, p_detail);
$$;
revoke all on function public.log_admin(text, text, text) from public;

-- ============ Extra read/manage rights for admins ============
drop policy if exists "Admins manage categories" on public.categories;
create policy "Admins manage categories" on public.categories for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admins read reports" on public.post_reports;
create policy "Admins read reports" on public.post_reports for select to authenticated using (public.is_admin());

drop policy if exists "Admins read membership requests" on public.membership_requests;
create policy "Admins read membership requests" on public.membership_requests for select to authenticated using (public.is_admin());

drop policy if exists "Admins read memberships" on public.memberships;
create policy "Admins read memberships" on public.memberships for select to authenticated using (public.is_admin());

-- Verification flag may be changed by the admin function below only
create or replace function public.guard_business_columns()
returns trigger language plpgsql as $$
begin
  if coalesce(auth.role(), '') = 'authenticated' and coalesce(current_setting('app.admin_sync', true), '') <> '1' then
    if tg_op = 'INSERT' then
      new.verified := false;
    else
      new.verified := old.verified;
      new.owner_id := old.owner_id;
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

-- ============ Admin functions (each checks is_admin()) ============
create or replace function public.admin_stats()
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  return jsonb_build_object(
    'members', (select count(*) from public.profiles),
    'businesses', (select count(*) from public.businesses),
    'verified', (select count(*) from public.businesses where verified),
    'products', (select count(*) from public.products),
    'orders', (select count(*) from public.orders),
    'jobs', (select count(*) from public.jobs),
    'events', (select count(*) from public.events),
    'courses', (select count(*) from public.courses),
    'posts', (select count(*) from public.posts),
    'reported_posts', (select count(distinct post_id) from public.post_reports),
    'pending_categories', (select count(*) from public.categories where status = 'pending'),
    'pending_memberships', (select count(*) from public.membership_requests where status = 'pending'),
    'paid_members', (select count(*) from public.memberships where expires_at > now())
  );
end;
$$;

create or replace function public.admin_set_verified(p_id uuid, p_value boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  perform set_config('app.admin_sync', '1', true);
  update public.businesses set verified = p_value where id = p_id;
  perform set_config('app.admin_sync', '', true);
  perform public.log_admin(case when p_value then 'verify_business' else 'unverify_business' end, p_id::text, null);
end;
$$;

create or replace function public.admin_set_business_status(p_id uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if p_status not in ('active', 'temporarily_closed', 'permanently_closed') then raise exception 'Bad status'; end if;
  update public.businesses set status = p_status where id = p_id;
  perform public.log_admin('business_status', p_id::text, p_status);
end;
$$;

-- Remove content (moderation). Only these tables are allowed.
create or replace function public.admin_remove(p_table text, p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if p_table not in ('posts', 'post_comments', 'businesses', 'services', 'products', 'jobs', 'events', 'courses', 'partnerships', 'reviews') then
    raise exception 'Not allowed';
  end if;
  execute format('delete from public.%I where id = $1', p_table) using p_id;
  perform public.log_admin('remove_' || p_table, p_id::text, null);
end;
$$;

create or replace function public.admin_dismiss_reports(p_post uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  delete from public.post_reports where post_id = p_post;
  perform public.log_admin('dismiss_reports', p_post::text, null);
end;
$$;

create or replace function public.admin_approve_membership(p_request uuid, p_amount numeric default null)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare r public.membership_requests; pl public.membership_plans; cur public.memberships; start_at timestamptz; end_at timestamptz; paid numeric;
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  select * into r from public.membership_requests where id = p_request and status = 'pending' for update;
  if not found then raise exception 'Request not found or already handled'; end if;
  select * into pl from public.membership_plans where id = r.plan;
  paid := coalesce(p_amount, pl.price_month * r.months);
  select * into cur from public.memberships where user_id = r.user_id;
  if found and cur.plan = r.plan and cur.expires_at > now() then start_at := cur.expires_at; else start_at := now(); end if;
  end_at := start_at + make_interval(months => r.months);
  insert into public.memberships (user_id, plan, started_at, expires_at, updated_at)
  values (r.user_id, r.plan, start_at, end_at, now())
  on conflict (user_id) do update set plan = excluded.plan, started_at = excluded.started_at, expires_at = excluded.expires_at, updated_at = now();
  insert into public.membership_payments (user_id, plan, months, amount, method, period_start, period_end)
  values (r.user_id, r.plan, r.months, paid, 'direct', start_at, end_at);
  update public.membership_requests set status = 'approved' where id = p_request;
  perform public.log_admin('approve_membership', r.user_id::text, r.plan || ' x' || r.months || ' paid ' || paid);
  return end_at;
end;
$$;

create or replace function public.admin_reject_membership(p_request uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  update public.membership_requests set status = 'rejected' where id = p_request and status = 'pending';
  perform public.log_admin('reject_membership', p_request::text, null);
end;
$$;

create or replace function public.admin_adjust_credits(p_user uuid, p_amount numeric, p_note text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if p_amount = 0 or abs(p_amount) > 100000 then raise exception 'Enter an amount between -100000 and 100000 (not 0)'; end if;
  insert into public.wallet_transactions (user_id, amount, kind, description)
  values (p_user, p_amount, 'adjustment', coalesce(nullif(btrim(p_note), ''), 'Adjustment by Connections team'));
  perform public.log_admin('adjust_credits', p_user::text, p_amount::text || ' · ' || coalesce(p_note, ''));
end;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'admin_stats()', 'admin_set_verified(uuid, boolean)', 'admin_set_business_status(uuid, text)', 'admin_remove(text, uuid)',
    'admin_dismiss_reports(uuid)', 'admin_approve_membership(uuid, numeric)', 'admin_reject_membership(uuid)', 'admin_adjust_credits(uuid, numeric, text)'
  ] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
