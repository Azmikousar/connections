-- Phase 24: client cards for professionals, two-way reviews, "release now" for admin.
-- Run in the Supabase SQL Editor AFTER phase23_pro_earnings.sql. Safe to run twice.

-- 1. Reviews (client -> professional, professional -> client) ----------------
create table if not exists public.cs_reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.cs_bookings (id) on delete cascade,
  kind text not null check (kind in ('client_to_pro', 'pro_to_client')),
  reviewer_id uuid not null references auth.users (id) on delete cascade,
  reviewee_id uuid not null references auth.users (id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text check (comment is null or char_length(comment) <= 400),
  created_at timestamptz not null default now(),
  unique (booking_id, kind)
);
create index if not exists cs_reviews_reviewee_idx on public.cs_reviews (reviewee_id, kind, created_at desc);
alter table public.cs_reviews enable row level security;
drop policy if exists "cs reviews read" on public.cs_reviews;
create policy "cs reviews read" on public.cs_reviews for select to authenticated
  using (reviewer_id = auth.uid() or reviewee_id = auth.uid() or public.is_admin());
-- writes only through cs_review()

create or replace function public.cs_review(p_booking uuid, p_rating int, p_comment text)
returns void language plpgsql security definer set search_path = public as $$
declare b record; pu uuid; k text; who uuid;
begin
  if p_rating is null or p_rating < 1 or p_rating > 5 then raise exception 'Choose a rating from 1 to 5.'; end if;
  select * into b from public.cs_bookings where id = p_booking;
  if not found or b.status <> 'completed' then raise exception 'You can review a booking after it is completed.'; end if;
  select user_id into pu from public.cs_pros where id = b.pro_id;
  if b.customer_id = auth.uid() then
    k := 'client_to_pro'; who := pu;
  elsif pu is not null and pu = auth.uid() then
    k := 'pro_to_client'; who := b.customer_id;
  else
    raise exception 'You cannot review this booking.';
  end if;
  if who is null then raise exception 'No one to review on this booking.'; end if;
  begin
    insert into public.cs_reviews (booking_id, kind, reviewer_id, reviewee_id, rating, comment)
    values (p_booking, k, auth.uid(), who, p_rating, nullif(left(trim(coalesce(p_comment, '')), 400), ''));
  exception when unique_violation then
    raise exception 'You have already reviewed this booking.';
  end;
end;
$$;
grant execute on function public.cs_review(uuid, int, text) to authenticated;

-- Average rating of professionals (clients see this on their bookings)
create or replace function public.cs_pro_ratings(p_pros uuid[])
returns table (pro_id uuid, rating_avg numeric, rating_count int)
language sql stable security definer set search_path = public as $$
  select p.id, round(avg(r.rating)::numeric, 1), count(*)::int
  from public.cs_pros p join public.cs_reviews r on r.reviewee_id = p.user_id and r.kind = 'client_to_pro'
  where p.id = any (p_pros)
  group by p.id;
$$;
grant execute on function public.cs_pro_ratings(uuid[]) to authenticated;

-- 2. Client card shown to professionals ------------------------------------
-- Before accepting: first name + initial only. After accepting: full name.
create or replace function public.cs_client_cards(p_ids uuid[])
returns table (booking_id uuid, client_name text, avatar_url text, member_since timestamptz,
               jobs_done int, rating_avg numeric, rating_count int, last_comment text)
language sql stable security definer set search_path = public as $$
  select b.id,
         case when b.pro_id = p.id or public.is_admin() then coalesce(nullif(trim(pr.full_name), ''), b.customer_name)
              else split_part(coalesce(nullif(trim(pr.full_name), ''), b.customer_name), ' ', 1)
                   || coalesce(' ' || nullif(left(split_part(coalesce(nullif(trim(pr.full_name), ''), b.customer_name), ' ', 2), 1), '') || '.', '') end,
         pr.avatar_url,
         coalesce(pr.created_at, b.created_at),
         (select count(*)::int from public.cs_bookings x where x.customer_id = b.customer_id and x.status = 'completed'),
         (select round(avg(r.rating)::numeric, 1) from public.cs_reviews r where r.reviewee_id = b.customer_id and r.kind = 'pro_to_client'),
         (select count(*)::int from public.cs_reviews r where r.reviewee_id = b.customer_id and r.kind = 'pro_to_client'),
         (select r.comment from public.cs_reviews r where r.reviewee_id = b.customer_id and r.kind = 'pro_to_client' and r.comment is not null order by r.created_at desc limit 1)
  from public.cs_bookings b
  left join public.cs_pros p on p.user_id = auth.uid() and p.status = 'approved'
  left join public.profiles pr on pr.id = b.customer_id
  where b.id = any (p_ids)
    and (public.is_admin()
         or (p.id is not null and (b.pro_id = p.id or (b.status = 'requested' and b.category_id = any (p.category_ids)))));
$$;
grant execute on function public.cs_client_cards(uuid[]) to authenticated;

-- 3. Admin: release an earning before its hold period ends -------------------
create or replace function public.cs_payout_release(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  update public.cs_earnings set available_on = now() where booking_id = p_id and state = 'pending' and available_on > now();
  get diagnostics n = row_count;
  if n = 0 then raise exception 'Nothing to release.'; end if;
end;
$$;
grant execute on function public.cs_payout_release(uuid) to authenticated;