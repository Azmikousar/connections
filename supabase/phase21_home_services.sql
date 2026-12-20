-- Phase 21: Home Services (cleaning, spa, mehndi, makeup, painting, repairs...)
-- Run in Supabase -> SQL Editor AFTER phase13 (notifications types). Safe to run more than once.

-- 1. Catalogue ------------------------------------------------------------
create table if not exists public.hs_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  tagline text,
  sort int not null default 0
);

create table if not exists public.hs_services (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.hs_categories (id) on delete cascade,
  name text not null,
  sort int not null default 0,
  unique (category_id, name)
);
create index if not exists hs_services_cat_idx on public.hs_services (category_id);

alter table public.hs_categories enable row level security;
alter table public.hs_services enable row level security;
drop policy if exists "hs categories readable" on public.hs_categories;
create policy "hs categories readable" on public.hs_categories for select to authenticated using (true);
drop policy if exists "hs services readable" on public.hs_services;
create policy "hs services readable" on public.hs_services for select to authenticated using (true);

insert into public.hs_categories (slug, name, tagline, sort) values
  ('home-help',  'Home Help',            'Kitchen, sweeping, mopping, laundry and packing', 1),
  ('womens-spa', 'Women''s Spa & Salon', 'Facial, manicure, pedicure, massage and more',    2),
  ('cleaning-pest', 'Cleaning & Pest Control', 'Pest control, bathroom, sofa and carpet',  3),
  ('mehndi',     'Mehndi Artists',       'Bridal, party and Arabic mehndi',                 4),
  ('makeup',     'Makeup & Styling',     'Bridal and party-wear makeup, saree draping, hair', 5),
  ('painting',   'Painting',             'Interior, exterior and wall designs',             6),
  ('deep-clean', 'Home Deep Cleaning',   'Full home, kitchen and move-in cleaning',         7),
  ('repairs',    'Electrician & Repairs','Electrician, plumber, carpenter, AC and appliances', 8)
on conflict (slug) do nothing;

with s(slug, name, sort) as (values
  ('home-help','Kitchen cleaning',1), ('home-help','Sweeping',2), ('home-help','Mopping (swabbing)',3), ('home-help','Laundry',4), ('home-help','Bag packing',5),
  ('womens-spa','Facial',1), ('womens-spa','Manicure',2), ('womens-spa','Pedicure',3), ('womens-spa','Body massage',4), ('womens-spa','Head massage',5), ('womens-spa','Hair spa',6), ('womens-spa','Waxing',7), ('womens-spa','Threading',8),
  ('cleaning-pest','Cockroach control',1), ('cleaning-pest','Termite control',2), ('cleaning-pest','Bed bug control',3), ('cleaning-pest','Mosquito control',4), ('cleaning-pest','Rodent control',5), ('cleaning-pest','Bathroom cleaning',6), ('cleaning-pest','Sofa & carpet cleaning',7),
  ('mehndi','Bridal mehndi',1), ('mehndi','Party mehndi',2), ('mehndi','Arabic mehndi',3), ('mehndi','Rajasthani mehndi',4),
  ('makeup','Bridal makeup',1), ('makeup','Party-wear makeup',2), ('makeup','Saree draping',3), ('makeup','Hair styling',4), ('makeup','Bridal hair-do',5),
  ('painting','Interior painting',1), ('painting','Exterior painting',2), ('painting','Wall texture & design',3), ('painting','Wood polish',4),
  ('deep-clean','Full home deep cleaning',1), ('deep-clean','Kitchen deep cleaning',2), ('deep-clean','Bathroom deep cleaning',3), ('deep-clean','Move-in / move-out cleaning',4),
  ('repairs','Electrician',1), ('repairs','Plumber',2), ('repairs','Carpenter',3), ('repairs','AC service & repair',4), ('repairs','Washing machine repair',5), ('repairs','Refrigerator repair',6), ('repairs','TV repair',7), ('repairs','Water purifier service',8), ('repairs','Geyser repair',9)
)
insert into public.hs_services (category_id, name, sort)
select c.id, s.name, s.sort from s join public.hs_categories c on c.slug = s.slug
on conflict (category_id, name) do nothing;

-- 2. Provider offers (a business sets its own price) ---------------------
create table if not exists public.hs_offers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  service_id uuid not null references public.hs_services (id) on delete cascade,
  price numeric(10, 2) not null check (price > 0),
  duration_min int check (duration_min is null or duration_min between 5 and 1440),
  note text check (note is null or char_length(note) <= 300),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (business_id, service_id)
);
create index if not exists hs_offers_service_idx on public.hs_offers (service_id) where active;
create index if not exists hs_offers_business_idx on public.hs_offers (business_id);

alter table public.hs_offers enable row level security;
drop policy if exists "hs offers readable" on public.hs_offers;
create policy "hs offers readable" on public.hs_offers for select to authenticated
  using (active or exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()));
drop policy if exists "hs offers insert" on public.hs_offers;
create policy "hs offers insert" on public.hs_offers for insert to authenticated
  with check (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()));
drop policy if exists "hs offers update" on public.hs_offers;
create policy "hs offers update" on public.hs_offers for update to authenticated
  using (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()))
  with check (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()));
drop policy if exists "hs offers delete" on public.hs_offers;
create policy "hs offers delete" on public.hs_offers for delete to authenticated
  using (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()));

-- 3. Bookings (created and changed only through the functions below) -----
create table if not exists public.hs_bookings (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references auth.users (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  offer_id uuid references public.hs_offers (id) on delete set null,
  service_id uuid references public.hs_services (id) on delete set null,
  service_name text not null,
  price numeric(10, 2) not null,
  customer_name text not null,
  customer_phone text not null,
  address text not null check (char_length(address) between 5 and 400),
  scheduled_date date not null,
  slot text not null check (slot in ('morning', 'afternoon', 'evening')),
  notes text check (notes is null or char_length(notes) <= 500),
  status text not null default 'requested' check (status in ('requested', 'accepted', 'declined', 'completed', 'cancelled')),
  created_at timestamptz not null default now()
);
create index if not exists hs_bookings_customer_idx on public.hs_bookings (customer_id, created_at desc);
create index if not exists hs_bookings_business_idx on public.hs_bookings (business_id, created_at desc);

alter table public.hs_bookings enable row level security;
drop policy if exists "hs bookings readable" on public.hs_bookings;
create policy "hs bookings readable" on public.hs_bookings for select to authenticated
  using (customer_id = auth.uid() or exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()));

create or replace function public.hs_book(p_offer uuid, p_name text, p_phone text, p_address text, p_date date, p_slot text, p_notes text)
returns uuid language plpgsql security definer set search_path = public as $$
declare o record; sv text; new_id uuid;
begin
  if auth.uid() is null then raise exception 'Please sign in.'; end if;
  select f.*, b.owner_id into o from public.hs_offers f join public.businesses b on b.id = f.business_id where f.id = p_offer and f.active;
  if not found then raise exception 'This service is no longer available.'; end if;
  if o.owner_id = auth.uid() then raise exception 'You cannot book your own service.'; end if;
  if p_date < current_date then raise exception 'Choose today or a later date.'; end if;
  if char_length(trim(coalesce(p_name, ''))) < 2 then raise exception 'Enter your name.'; end if;
  if char_length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) < 8 then raise exception 'Enter a valid phone number.'; end if;
  select name into sv from public.hs_services where id = o.service_id;
  insert into public.hs_bookings (customer_id, business_id, offer_id, service_id, service_name, price, customer_name, customer_phone, address, scheduled_date, slot, notes)
  values (auth.uid(), o.business_id, o.id, o.service_id, sv, o.price, trim(p_name), trim(p_phone), trim(p_address), p_date, p_slot, nullif(trim(coalesce(p_notes, '')), ''))
  returning id into new_id;
  return new_id;
end;
$$;
grant execute on function public.hs_book(uuid, text, text, text, date, text, text) to authenticated;

create or replace function public.hs_set_status(p_id uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare b record; owner uuid; mine_provider boolean; mine_customer boolean;
begin
  select * into b from public.hs_bookings where id = p_id;
  if not found then raise exception 'Booking not found.'; end if;
  select owner_id into owner from public.businesses where id = b.business_id;
  mine_provider := owner = auth.uid();
  mine_customer := b.customer_id = auth.uid();
  if mine_provider and b.status = 'requested' and p_status in ('accepted', 'declined') then null;
  elsif mine_provider and b.status = 'accepted' and p_status in ('completed', 'cancelled') then null;
  elsif mine_customer and b.status in ('requested', 'accepted') and p_status = 'cancelled' then null;
  else raise exception 'That change is not allowed.'; end if;
  update public.hs_bookings set status = p_status where id = p_id;
end;
$$;
grant execute on function public.hs_set_status(uuid, text) to authenticated;

-- 4. Notifications --------------------------------------------------------
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('like', 'comment', 'connection_request', 'connection_accepted', 'enquiry', 'order_new', 'order_update',
                  'review', 'job_application', 'application_update', 'event_register', 'enrollment', 'enrollment_update',
                  'partner_request', 'partner_update', 'referral', 'hs_new', 'hs_update'));

create or replace function public.notify_hs_booking()
returns trigger language plpgsql security definer set search_path = public as $$
declare owner uuid;
begin
  select owner_id into owner from public.businesses where id = new.business_id;
  if tg_op = 'INSERT' then
    insert into public.notifications (user_id, actor_id, type, business_id, preview)
    values (owner, new.customer_id, 'hs_new', new.business_id, left(new.service_name || ' · ' || to_char(new.scheduled_date, 'DD Mon'), 80));
  elsif old.status <> new.status then
    if auth.uid() = new.customer_id then
      insert into public.notifications (user_id, actor_id, type, business_id, preview)
      values (owner, new.customer_id, 'hs_update', new.business_id, left(new.service_name || ' · ' || new.status, 80));
    else
      insert into public.notifications (user_id, actor_id, type, business_id, preview)
      values (new.customer_id, owner, 'hs_update', new.business_id, left(new.service_name || ' · ' || new.status, 80));
    end if;
  end if;
  return null;
end;
$$;
drop trigger if exists notify_hs_booking on public.hs_bookings;
create trigger notify_hs_booking after insert or update on public.hs_bookings
  for each row execute function public.notify_hs_booking();