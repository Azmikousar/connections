-- Phase 1: categories, businesses, services
-- Run in Supabase → SQL Editor. Safe to run more than once.

-- ============ Categories ============
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  parent_id uuid references public.categories (id) on delete cascade,
  status text not null default 'approved' check (status in ('approved', 'pending', 'rejected')),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.categories enable row level security;

drop policy if exists "Read approved or own categories" on public.categories;
create policy "Read approved or own categories"
  on public.categories for select to authenticated
  using (status = 'approved' or created_by = auth.uid());

-- Users can only suggest categories; an admin approves them
drop policy if exists "Suggest a category" on public.categories;
create policy "Suggest a category"
  on public.categories for insert to authenticated
  with check (status = 'pending' and created_by = auth.uid());

insert into public.categories (name) values
  ('Education'), ('Technology'), ('Health & Wellness'), ('Beauty'), ('Home Services'),
  ('Professional'), ('Creative'), ('Events'), ('Business'), ('Travel'), ('Automotive'),
  ('Logistics'), ('Finance'), ('Agriculture'), ('Manufacturing'), ('Retail')
on conflict (name) do nothing;

-- ============ Businesses ============
create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  about text check (char_length(about) <= 2000),
  category_id uuid references public.categories (id) on delete set null,
  city text,
  phone text,
  email text,
  website text,
  status text not null default 'active' check (status in ('active', 'temporarily_closed', 'permanently_closed')),
  verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists businesses_owner_idx on public.businesses (owner_id);
create index if not exists businesses_category_idx on public.businesses (category_id);

-- Signed-in users can never mark themselves verified or change the owner.
-- (Running SQL here in the dashboard is not an 'authenticated' request, so admins can still verify.)
create or replace function public.guard_business_columns()
returns trigger language plpgsql as $$
begin
  if coalesce(auth.role(), '') = 'authenticated' then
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

drop trigger if exists guard_business_columns on public.businesses;
create trigger guard_business_columns
  before insert or update on public.businesses
  for each row execute function public.guard_business_columns();

alter table public.businesses enable row level security;

drop policy if exists "Businesses are visible to signed-in users" on public.businesses;
create policy "Businesses are visible to signed-in users"
  on public.businesses for select to authenticated using (true);

drop policy if exists "Owners create businesses" on public.businesses;
create policy "Owners create businesses"
  on public.businesses for insert to authenticated with check (owner_id = auth.uid());

drop policy if exists "Owners update businesses" on public.businesses;
create policy "Owners update businesses"
  on public.businesses for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists "Owners delete businesses" on public.businesses;
create policy "Owners delete businesses"
  on public.businesses for delete to authenticated using (owner_id = auth.uid());

-- ============ Services ============
create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  title text not null check (char_length(title) between 2 and 120),
  description text check (char_length(description) <= 2000),
  category_id uuid references public.categories (id) on delete set null,
  pricing_type text not null default 'fixed' check (pricing_type in ('fixed', 'hourly', 'quote')),
  price numeric(12, 2) check (price is null or price >= 0),
  mode text not null default 'offline' check (mode in ('online', 'offline', 'both')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists services_business_idx on public.services (business_id);
create index if not exists services_category_idx on public.services (category_id);

alter table public.services enable row level security;

drop policy if exists "Services are visible to signed-in users" on public.services;
create policy "Services are visible to signed-in users"
  on public.services for select to authenticated using (true);

drop policy if exists "Owners add services" on public.services;
create policy "Owners add services"
  on public.services for insert to authenticated
  with check (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()));

drop policy if exists "Owners update services" on public.services;
create policy "Owners update services"
  on public.services for update to authenticated
  using (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()))
  with check (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()));

drop policy if exists "Owners delete services" on public.services;
create policy "Owners delete services"
  on public.services for delete to authenticated
  using (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()));
