-- Phase 9: Leads pipeline + business analytics
-- Run in Supabase → SQL Editor AFTER phase8_reviews.sql. Safe to run more than once.

-- ============ Leads = enquiries with a pipeline ============
alter table public.enquiries drop constraint if exists enquiries_status_check;
alter table public.enquiries add constraint enquiries_status_check
  check (status in ('new', 'contacted', 'qualified', 'converted', 'lost', 'closed'));  -- 'closed' kept for older rows

alter table public.enquiries add column if not exists follow_up_at date;
alter table public.enquiries add column if not exists owner_note text check (char_length(owner_note) <= 1000);

-- ============ Page views (one per visitor per business per day) ============
create table if not exists public.business_views (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  viewer_id uuid not null references auth.users (id) on delete cascade,
  day date not null default current_date,
  created_at timestamptz not null default now(),
  unique (business_id, viewer_id, day)
);

create index if not exists business_views_idx on public.business_views (business_id, day desc);

alter table public.business_views enable row level security;

drop policy if exists "Record my view" on public.business_views;
create policy "Record my view"
  on public.business_views for insert to authenticated
  with check (
    viewer_id = auth.uid()
    and not exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid())
  );

drop policy if exists "Owners read views" on public.business_views;
create policy "Owners read views"
  on public.business_views for select to authenticated
  using (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()));
