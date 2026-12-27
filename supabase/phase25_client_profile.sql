-- Phase 25: client profile for Home Services. Run after phase24. Safe to run twice.
create table if not exists public.cs_client_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  city text,
  address text check (address is null or char_length(address) <= 300),
  needs text check (needs is null or char_length(needs) <= 400),
  updated_at timestamptz not null default now()
);
alter table public.cs_client_profiles enable row level security;
drop policy if exists "cs cprof own" on public.cs_client_profiles;
create policy "cs cprof own" on public.cs_client_profiles for all to authenticated
  using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid());

-- The client card professionals see now also carries city, bio and what the client usually needs.
drop function if exists public.cs_client_cards(uuid[]);
create or replace function public.cs_client_cards(p_ids uuid[])
returns table (booking_id uuid, client_name text, avatar_url text, member_since timestamptz,
               jobs_done int, rating_avg numeric, rating_count int, last_comment text,
               city text, bio text, needs text)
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
         (select r.comment from public.cs_reviews r where r.reviewee_id = b.customer_id and r.kind = 'pro_to_client' and r.comment is not null order by r.created_at desc limit 1),
         coalesce(cp.city, b.city),
         pr.bio,
         cp.needs
  from public.cs_bookings b
  left join public.cs_pros p on p.user_id = auth.uid() and p.status = 'approved'
  left join public.profiles pr on pr.id = b.customer_id
  left join public.cs_client_profiles cp on cp.user_id = b.customer_id
  where b.id = any (p_ids)
    and (public.is_admin()
         or (p.id is not null and (b.pro_id = p.id or (b.status = 'requested' and b.category_id = any (p.category_ids)))));
$$;
grant execute on function public.cs_client_cards(uuid[]) to authenticated;