-- Phase 8: Ratings & reviews for businesses
-- Run in Supabase → SQL Editor AFTER phase7_marketplace.sql. Safe to run more than once.

alter table public.businesses add column if not exists rating_avg numeric(3, 2) not null default 0;
alter table public.businesses add column if not exists rating_count integer not null default 0;

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  comment text check (char_length(comment) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, author_id)
);

create index if not exists reviews_business_idx on public.reviews (business_id, created_at desc);

-- No reviewing your own business; keep ownership fields fixed on edit
create or replace function public.guard_review()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if exists (select 1 from public.businesses b where b.id = new.business_id and b.owner_id = new.author_id) then
      raise exception 'You cannot review your own business';
    end if;
  else
    new.business_id := old.business_id;
    new.author_id := old.author_id;
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists guard_review on public.reviews;
create trigger guard_review before insert or update on public.reviews
  for each row execute function public.guard_review();

-- Businesses can't edit their own rating numbers; only the review trigger can
create or replace function public.guard_business_ratings()
returns trigger language plpgsql as $$
begin
  if coalesce(auth.role(), '') = 'authenticated' and coalesce(current_setting('app.rating_sync', true), '') <> '1' then
    new.rating_avg := old.rating_avg;
    new.rating_count := old.rating_count;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_business_ratings on public.businesses;
create trigger guard_business_ratings before update on public.businesses
  for each row execute function public.guard_business_ratings();

-- Keep the average and count up to date
create or replace function public.sync_business_rating()
returns trigger language plpgsql security definer set search_path = public as $$
declare bid uuid;
begin
  bid := coalesce(new.business_id, old.business_id);
  perform set_config('app.rating_sync', '1', true);
  update public.businesses b
     set rating_avg = coalesce((select round(avg(rating)::numeric, 2) from public.reviews where business_id = bid), 0),
         rating_count = (select count(*) from public.reviews where business_id = bid)
   where b.id = bid;
  perform set_config('app.rating_sync', '', true);
  return null;
end;
$$;

drop trigger if exists sync_business_rating on public.reviews;
create trigger sync_business_rating after insert or update or delete on public.reviews
  for each row execute function public.sync_business_rating();

alter table public.reviews enable row level security;

drop policy if exists "Read reviews" on public.reviews;
create policy "Read reviews" on public.reviews for select to authenticated using (true);

drop policy if exists "Write my review" on public.reviews;
create policy "Write my review" on public.reviews for insert to authenticated with check (author_id = auth.uid());

drop policy if exists "Edit my review" on public.reviews;
create policy "Edit my review" on public.reviews for update to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());

drop policy if exists "Delete my review" on public.reviews;
create policy "Delete my review" on public.reviews for delete to authenticated using (author_id = auth.uid());

-- Notify the owner of a new review
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('like', 'comment', 'connection_request', 'connection_accepted', 'enquiry', 'order_new', 'order_update', 'review'));

create or replace function public.notify_review()
returns trigger language plpgsql security definer set search_path = public as $$
declare owner uuid;
begin
  select owner_id into owner from public.businesses where id = new.business_id;
  if owner is not null and owner <> new.author_id then
    insert into public.notifications (user_id, actor_id, type, business_id, preview)
    values (owner, new.author_id, 'review', new.business_id, left(new.rating || '★ ' || coalesce(new.comment, ''), 80));
  end if;
  return null;
end;
$$;

drop trigger if exists notify_review on public.reviews;
create trigger notify_review after insert on public.reviews
  for each row execute function public.notify_review();
