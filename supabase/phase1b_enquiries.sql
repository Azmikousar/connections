-- Phase 1b: enquiries (customer messages / quote requests to a business)
-- Run in Supabase → SQL Editor AFTER phase1_business.sql. Safe to run more than once.

create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  service_id uuid references public.services (id) on delete set null,
  sender_id uuid not null references auth.users (id) on delete cascade,
  sender_name text,
  sender_contact text,
  message text not null check (char_length(message) between 1 and 1000),
  status text not null default 'new' check (status in ('new', 'contacted', 'closed')),
  created_at timestamptz not null default now()
);

create index if not exists enquiries_business_idx on public.enquiries (business_id, created_at desc);
create index if not exists enquiries_sender_idx on public.enquiries (sender_id);

-- Business owners may only change the status of an enquiry, nothing else.
create or replace function public.guard_enquiry_columns()
returns trigger language plpgsql as $$
begin
  if coalesce(auth.role(), '') = 'authenticated' then
    new.business_id := old.business_id;
    new.service_id := old.service_id;
    new.sender_id := old.sender_id;
    new.sender_name := old.sender_name;
    new.sender_contact := old.sender_contact;
    new.message := old.message;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_enquiry_columns on public.enquiries;
create trigger guard_enquiry_columns
  before update on public.enquiries
  for each row execute function public.guard_enquiry_columns();

alter table public.enquiries enable row level security;

-- Send an enquiry as yourself
drop policy if exists "Send enquiries" on public.enquiries;
create policy "Send enquiries"
  on public.enquiries for insert to authenticated
  with check (sender_id = auth.uid());

-- Senders see their own; business owners see enquiries sent to their businesses
drop policy if exists "Read own or received enquiries" on public.enquiries;
create policy "Read own or received enquiries"
  on public.enquiries for select to authenticated
  using (
    sender_id = auth.uid()
    or exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid())
  );

drop policy if exists "Owners update enquiry status" on public.enquiries;
create policy "Owners update enquiry status"
  on public.enquiries for update to authenticated
  using (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()))
  with check (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()));
