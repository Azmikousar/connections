-- Phase 12: Partnerships (opportunities + collaboration requests)
-- Run in Supabase → SQL Editor AFTER phase11_learning.sql. Safe to run more than once.

create table if not exists public.partnerships (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  business_id uuid references public.businesses (id) on delete set null,
  kind text not null check (kind in ('partner', 'co_founder', 'supplier', 'distributor', 'investor', 'investment')),
  title text not null check (char_length(btrim(title)) between 3 and 120),
  description text check (char_length(description) <= 3000),
  city text,
  category_id uuid references public.categories (id) on delete set null,
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now()
);
create index if not exists partnerships_created_idx on public.partnerships (created_at desc);
create index if not exists partnerships_owner_idx on public.partnerships (owner_id);

create or replace function public.guard_partnership_update()
returns trigger language plpgsql as $$
begin
  if coalesce(auth.role(), '') = 'authenticated' then
    new.owner_id := old.owner_id;
  end if;
  return new;
end;
$$;
drop trigger if exists guard_partnership_update on public.partnerships;
create trigger guard_partnership_update before update on public.partnerships
  for each row execute function public.guard_partnership_update();

alter table public.partnerships enable row level security;
drop policy if exists "Browse partnerships" on public.partnerships;
create policy "Browse partnerships" on public.partnerships for select to authenticated using (status = 'open' or owner_id = auth.uid());
drop policy if exists "Post partnership" on public.partnerships;
create policy "Post partnership" on public.partnerships for insert to authenticated
  with check (owner_id = auth.uid() and (business_id is null or exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid())));
drop policy if exists "Edit my partnerships" on public.partnerships;
create policy "Edit my partnerships" on public.partnerships for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and (business_id is null or exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid())));
drop policy if exists "Delete my partnerships" on public.partnerships;
create policy "Delete my partnerships" on public.partnerships for delete to authenticated using (owner_id = auth.uid());

create table if not exists public.partnership_requests (
  id uuid primary key default gen_random_uuid(),
  partnership_id uuid not null references public.partnerships (id) on delete cascade,
  sender_id uuid not null references auth.users (id) on delete cascade,
  sender_name text,
  contact text,
  message text not null check (char_length(message) between 1 and 2000),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (partnership_id, sender_id)
);
create index if not exists partnership_requests_sender_idx on public.partnership_requests (sender_id, created_at desc);

create or replace function public.prepare_partner_request()
returns trigger language plpgsql security definer set search_path = public as $$
declare p public.partnerships;
begin
  select * into p from public.partnerships where id = new.partnership_id;
  if not found or p.status <> 'open' then
    raise exception 'This opportunity is closed';
  end if;
  if p.owner_id = new.sender_id then
    raise exception 'You cannot send a request to your own listing';
  end if;
  new.status := 'pending';
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists prepare_partner_request on public.partnership_requests;
create trigger prepare_partner_request before insert on public.partnership_requests
  for each row execute function public.prepare_partner_request();

create or replace function public.guard_partner_request_update()
returns trigger language plpgsql as $$
begin
  if coalesce(auth.role(), '') = 'authenticated' then
    new.partnership_id := old.partnership_id;
    new.sender_id := old.sender_id;
    new.sender_name := old.sender_name;
    new.contact := old.contact;
    new.message := old.message;
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists guard_partner_request_update on public.partnership_requests;
create trigger guard_partner_request_update before update on public.partnership_requests
  for each row execute function public.guard_partner_request_update();

alter table public.partnership_requests enable row level security;
drop policy if exists "See partner requests" on public.partnership_requests;
create policy "See partner requests" on public.partnership_requests for select to authenticated
  using (sender_id = auth.uid() or exists (select 1 from public.partnerships p where p.id = partnership_requests.partnership_id and p.owner_id = auth.uid()));
drop policy if exists "Send partner request" on public.partnership_requests;
create policy "Send partner request" on public.partnership_requests for insert to authenticated with check (sender_id = auth.uid());
drop policy if exists "Owner answers request" on public.partnership_requests;
create policy "Owner answers request" on public.partnership_requests for update to authenticated
  using (exists (select 1 from public.partnerships p where p.id = partnership_requests.partnership_id and p.owner_id = auth.uid()));
drop policy if exists "Withdraw partner request" on public.partnership_requests;
create policy "Withdraw partner request" on public.partnership_requests for delete to authenticated using (sender_id = auth.uid());

-- Notifications
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('like', 'comment', 'connection_request', 'connection_accepted', 'enquiry', 'order_new', 'order_update',
                  'review', 'job_application', 'application_update', 'event_register', 'enrollment', 'enrollment_update',
                  'partner_request', 'partner_update'));

create or replace function public.notify_partner_request()
returns trigger language plpgsql security definer set search_path = public as $$
declare p public.partnerships;
begin
  select * into p from public.partnerships where id = new.partnership_id;
  if tg_op = 'INSERT' then
    insert into public.notifications (user_id, actor_id, type, preview)
    values (p.owner_id, new.sender_id, 'partner_request', left(p.title, 80));
  elsif old.status <> new.status then
    insert into public.notifications (user_id, actor_id, type, preview)
    values (new.sender_id, p.owner_id, 'partner_update', left(p.title || ' · ' || new.status, 80));
  end if;
  return null;
end;
$$;
drop trigger if exists notify_partner_request on public.partnership_requests;
create trigger notify_partner_request after insert or update on public.partnership_requests
  for each row execute function public.notify_partner_request();
