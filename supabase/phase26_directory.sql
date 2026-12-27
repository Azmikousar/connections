-- Phase 26: professional directory for clients. Run after phase25. Safe to run twice.
-- Shows only approved professionals, and never their phone number.
create or replace function public.cs_pro_directory()
returns table (id uuid, full_name text, avatar_url text, city text, experience_years int, category_ids uuid[], about text,
               rating_avg numeric, rating_count int, jobs_done int)
language sql stable security definer set search_path = public as $$
  select * from (
    select p.id, p.full_name, pr.avatar_url, p.city, p.experience_years, p.category_ids, p.about,
           (select round(avg(r.rating)::numeric, 1) from public.cs_reviews r where r.reviewee_id = p.user_id and r.kind = 'client_to_pro') as rating_avg,
           (select count(*)::int from public.cs_reviews r where r.reviewee_id = p.user_id and r.kind = 'client_to_pro') as rating_count,
           (select count(*)::int from public.cs_bookings b where b.pro_id = p.id and b.status = 'completed') as jobs_done
    from public.cs_pros p left join public.profiles pr on pr.id = p.user_id
    where p.status = 'approved' and auth.uid() is not null
  ) t order by rating_avg desc nulls last, jobs_done desc, full_name;
$$;
grant execute on function public.cs_pro_directory() to authenticated;