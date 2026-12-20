-- Phase 22: Connections Services (company-run home & beauty services with its own team)
-- Run in Supabase -> SQL Editor AFTER phase15 (admins) and phase21. Safe to run more than once.
-- Model: customers book a service from Connections; approved team members accept jobs, serve the
-- customer and collect payment; Connections pays them a salary (recorded here, paid outside the app).

-- 1. Catalogue (prices and images are set by an admin in the app) ----------
create table if not exists public.cs_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  image_url text,
  sort int not null default 0,
  active boolean not null default true
);
create table if not exists public.cs_services (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.cs_categories (id) on delete cascade,
  name text not null,
  description text check (description is null or char_length(description) <= 600),
  image_url text,
  price numeric(10, 2) check (price is null or price > 0),   -- null = not bookable yet
  duration_min int check (duration_min is null or duration_min between 5 and 1440),
  popular boolean not null default false,
  active boolean not null default true,
  sort int not null default 0,
  unique (category_id, name)
);
create index if not exists cs_services_cat_idx on public.cs_services (category_id);

create table if not exists public.cs_settings (key text primary key, value text);

alter table public.cs_categories enable row level security;
alter table public.cs_services enable row level security;
alter table public.cs_settings enable row level security;
drop policy if exists "cs cat read" on public.cs_categories;
create policy "cs cat read" on public.cs_categories for select to authenticated using (active or public.is_admin());
drop policy if exists "cs cat admin" on public.cs_categories;
create policy "cs cat admin" on public.cs_categories for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "cs svc read" on public.cs_services;
create policy "cs svc read" on public.cs_services for select to authenticated using (active or public.is_admin());
drop policy if exists "cs svc admin" on public.cs_services;
create policy "cs svc admin" on public.cs_services for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "cs set read" on public.cs_settings;
create policy "cs set read" on public.cs_settings for select to authenticated using (true);
drop policy if exists "cs set admin" on public.cs_settings;
create policy "cs set admin" on public.cs_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());

insert into public.cs_categories (slug, name, sort) values
  ('hair', 'Hair Services', 1), ('makeup', 'Makeup Services', 2), ('mehndi', 'Mehndi Design', 3),
  ('nail-art', 'Nail Art', 4), ('facial', 'Facials & Skin Care', 5), ('spa', 'Massage & Spa', 6),
  ('home-help', 'Home Help', 7), ('cleaning-pest', 'Cleaning & Pest Control', 8),
  ('deep-clean', 'Home Deep Cleaning', 9), ('painting', 'Painting', 10), ('repairs', 'Electrician & Repairs', 11)
on conflict (slug) do nothing;

with s(slug, name, sort) as (values
  ('hair','Bridal hair styling',1), ('hair','Party hair styling',2), ('hair','Saree draping',3), ('hair','Haircut',4), ('hair','Hair spa',5),
  ('makeup','Bridal makeup',1), ('makeup','Party makeup',2), ('makeup','Engagement makeup',3),
  ('mehndi','Bridal mehndi',1), ('mehndi','Party mehndi',2), ('mehndi','Arabic mehndi',3), ('mehndi','Rajasthani mehndi',4),
  ('nail-art','Nail art',1), ('nail-art','Manicure',2), ('nail-art','Pedicure',3),
  ('facial','Facial',1), ('facial','Cleanup',2), ('facial','Waxing',3), ('facial','Threading',4),
  ('spa','Full body massage',1), ('spa','Head massage',2), ('spa','Foot massage',3),
  ('home-help','Kitchen cleaning',1), ('home-help','Sweeping & mopping',2), ('home-help','Laundry',3), ('home-help','Bag packing',4),
  ('cleaning-pest','Cockroach control',1), ('cleaning-pest','Termite control',2), ('cleaning-pest','Bed bug control',3), ('cleaning-pest','Bathroom cleaning',4), ('cleaning-pest','Sofa & carpet cleaning',5),
  ('deep-clean','Full home deep cleaning',1), ('deep-clean','Kitchen deep cleaning',2), ('deep-clean','Bathroom deep cleaning',3),
  ('painting','Interior painting',1), ('painting','Exterior painting',2), ('painting','Wall texture & design',3),
  ('repairs','Electrician',1), ('repairs','Plumber',2), ('repairs','Carpenter',3), ('repairs','AC service & repair',4), ('repairs','Washing machine repair',5), ('repairs','Refrigerator repair',6), ('repairs','TV repair',7), ('repairs','Water purifier service',8), ('repairs','Geyser repair',9)
)
insert into public.cs_services (category_id, name, sort)
select c.id, s.name, s.sort from s join public.cs_categories c on c.slug = s.slug
on conflict (category_id, name) do nothing;

-- 2. Team: applications and approved professionals ------------------------
create table if not exists public.cs_pros (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  full_name text not null,
  phone text not null,
  city text not null,
  experience_years int not null default 0 check (experience_years between 0 and 60),
  category_ids uuid[] not null default '{}',
  about text check (about is null or char_length(about) <= 600),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'suspended')),
  monthly_salary numeric(10, 2) check (monthly_salary is null or monthly_salary >= 0),
  created_at timestamptz not null default now()
);
alter table public.cs_pros enable row level security;
drop policy if exists "cs pros read" on public.cs_pros;
create policy "cs pros read" on public.cs_pros for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "cs pros apply" on public.cs_pros;
create policy "cs pros apply" on public.cs_pros for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending' and monthly_salary is null);
drop policy if exists "cs pros admin" on public.cs_pros;
create policy "cs pros admin" on public.cs_pros for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "cs pros admin delete" on public.cs_pros;
create policy "cs pros admin delete" on public.cs_pros for delete to authenticated using (public.is_admin());

-- 3. Bookings --------------------------------------------------------------
create table if not exists public.cs_bookings (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references auth.users (id) on delete cascade,
  service_id uuid references public.cs_services (id) on delete set null,
  category_id uuid references public.cs_categories (id) on delete set null,
  service_name text not null,
  price numeric(10, 2) not null,
  customer_name text not null,
  customer_phone text not null,
  address text not null check (char_length(address) between 5 and 400),
  city text not null,
  scheduled_date date not null,
  slot text not null check (slot in ('morning', 'afternoon', 'evening')),
  notes text check (notes is null or char_length(notes) <= 500),
  status text not null default 'requested' check (status in ('requested', 'assigned', 'completed', 'cancelled')),
  pro_id uuid references public.cs_pros (id) on delete set null,
  pro_name text,
  pro_phone text,
  paid_method text check (paid_method is null or paid_method in ('cash', 'upi')),
  paid_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists cs_bookings_customer_idx on public.cs_bookings (customer_id, created_at desc);
create index if not exists cs_bookings_pro_idx on public.cs_bookings (pro_id, created_at desc);
create index if not exists cs_bookings_open_idx on public.cs_bookings (category_id) where status = 'requested';

alter table public.cs_bookings enable row level security;
drop policy if exists "cs bookings read" on public.cs_bookings;
create policy "cs bookings read" on public.cs_bookings for select to authenticated
  using (customer_id = auth.uid() or public.is_admin()
         or exists (select 1 from public.cs_pros p where p.id = pro_id and p.user_id = auth.uid()));

-- 4. Salary records --------------------------------------------------------
create table if not exists public.cs_payouts (
  id uuid primary key default gen_random_uuid(),
  pro_id uuid not null references public.cs_pros (id) on delete cascade,
  amount numeric(10, 2) not null check (amount > 0),
  period text not null,
  note text,
  paid_on date not null default current_date,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists cs_payouts_pro_idx on public.cs_payouts (pro_id, paid_on desc);
alter table public.cs_payouts enable row level security;
drop policy if exists "cs payouts read" on public.cs_payouts;
create policy "cs payouts read" on public.cs_payouts for select to authenticated
  using (public.is_admin() or exists (select 1 from public.cs_pros p where p.id = pro_id and p.user_id = auth.uid()));
drop policy if exists "cs payouts admin" on public.cs_payouts;
create policy "cs payouts admin" on public.cs_payouts for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- 5. Functions -------------------------------------------------------------
create or replace function public.cs_book(p_service uuid, p_name text, p_phone text, p_address text, p_city text, p_date date, p_slot text, p_notes text)
returns uuid language plpgsql security definer set search_path = public as $$
declare s record; new_id uuid;
begin
  if auth.uid() is null then raise exception 'Please sign in.'; end if;
  select * into s from public.cs_services where id = p_service and active and price is not null;
  if not found then raise exception 'This service cannot be booked right now.'; end if;
  if p_date < current_date then raise exception 'Choose today or a later date.'; end if;
  if char_length(trim(coalesce(p_name, ''))) < 2 then raise exception 'Enter your name.'; end if;
  if char_length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) < 8 then raise exception 'Enter a valid phone number.'; end if;
  if char_length(trim(coalesce(p_city, ''))) < 2 then raise exception 'Enter your city.'; end if;
  insert into public.cs_bookings (customer_id, service_id, category_id, service_name, price, customer_name, customer_phone, address, city, scheduled_date, slot, notes)
  values (auth.uid(), s.id, s.category_id, s.name, s.price, trim(p_name), trim(p_phone), trim(p_address), trim(p_city), p_date, p_slot, nullif(trim(coalesce(p_notes, '')), ''))
  returning id into new_id;
  return new_id;
end;
$$;
grant execute on function public.cs_book(uuid, text, text, text, text, date, text, text) to authenticated;

-- Open jobs without the customer's phone or full address
create or replace function public.cs_open_jobs()
returns table (id uuid, service_name text, price numeric, city text, scheduled_date date, slot text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select b.id, b.service_name, b.price, b.city, b.scheduled_date, b.slot, b.created_at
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
end;
$$;
grant execute on function public.cs_claim(uuid) to authenticated;

create or replace function public.cs_release(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.cs_bookings b set status = 'requested', pro_id = null, pro_name = null, pro_phone = null
   where b.id = p_id and b.status = 'assigned' and exists (select 1 from public.cs_pros p where p.id = b.pro_id and p.user_id = auth.uid());
  get diagnostics n = row_count;
  if n = 0 then raise exception 'You cannot release this job.'; end if;
end;
$$;
grant execute on function public.cs_release(uuid) to authenticated;

create or replace function public.cs_complete(p_id uuid, p_method text)
returns void language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if p_method not in ('cash', 'upi') then raise exception 'Choose how the customer paid.'; end if;
  update public.cs_bookings b set status = 'completed', paid_method = p_method, paid_at = now()
   where b.id = p_id and b.status = 'assigned' and exists (select 1 from public.cs_pros p where p.id = b.pro_id and p.user_id = auth.uid());
  get diagnostics n = row_count;
  if n = 0 then raise exception 'You cannot complete this job.'; end if;
end;
$$;
grant execute on function public.cs_complete(uuid, text) to authenticated;

create or replace function public.cs_cancel(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.cs_bookings b set status = 'cancelled'
   where b.id = p_id and b.status in ('requested', 'assigned') and (b.customer_id = auth.uid() or public.is_admin());
  get diagnostics n = row_count;
  if n = 0 then raise exception 'This booking cannot be cancelled.'; end if;
end;
$$;
grant execute on function public.cs_cancel(uuid) to authenticated;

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
end;
$$;
grant execute on function public.cs_assign(uuid, uuid) to authenticated;

-- 6. Notifications ---------------------------------------------------------
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('like', 'comment', 'connection_request', 'connection_accepted', 'enquiry', 'order_new', 'order_update',
                  'review', 'job_application', 'application_update', 'event_register', 'enrollment', 'enrollment_update',
                  'partner_request', 'partner_update', 'referral', 'hs_new', 'hs_update', 'cs_update'));

create or replace function public.notify_cs_booking()
returns trigger language plpgsql security definer set search_path = public as $$
declare pu uuid;
begin
  if tg_op = 'UPDATE' and old.status <> new.status then
    insert into public.notifications (user_id, actor_id, type, preview)
    values (new.customer_id, null, 'cs_update', left(new.service_name || ' · ' || new.status, 80));
    if new.status = 'assigned' and new.pro_id is not null then
      select user_id into pu from public.cs_pros where id = new.pro_id;
      insert into public.notifications (user_id, actor_id, type, preview)
      values (pu, null, 'cs_update', left('New job: ' || new.service_name, 80));
    end if;
  end if;
  return null;
end;
$$;
drop trigger if exists notify_cs_booking on public.cs_bookings;
create trigger notify_cs_booking after update on public.cs_bookings
  for each row execute function public.notify_cs_booking();

create or replace function public.notify_cs_pro()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and old.status <> new.status then
    insert into public.notifications (user_id, actor_id, type, preview)
    values (new.user_id, null, 'cs_update', left('Your team application is ' || new.status, 80));
  end if;
  return null;
end;
$$;
drop trigger if exists notify_cs_pro on public.cs_pros;
create trigger notify_cs_pro after update on public.cs_pros
  for each row execute function public.notify_cs_pro();