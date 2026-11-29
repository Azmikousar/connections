-- Phase 6: Notifications
-- Run in Supabase → SQL Editor AFTER phase1b (enquiries), phase4 (network) and phase5 (feed). Safe to run more than once.

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,   -- who receives it
  actor_id uuid references auth.users (id) on delete set null,          -- who caused it
  type text not null check (type in ('like', 'comment', 'connection_request', 'connection_accepted', 'enquiry')),
  post_id uuid references public.posts (id) on delete cascade,
  business_id uuid references public.businesses (id) on delete cascade,
  preview text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);
create index if not exists notifications_unread_idx on public.notifications (user_id) where read_at is null;

-- Users may only mark their own notifications as read, never edit anything else
create or replace function public.guard_notification_update()
returns trigger language plpgsql as $$
begin
  if coalesce(auth.role(), '') = 'authenticated' then
    new.user_id := old.user_id;
    new.actor_id := old.actor_id;
    new.type := old.type;
    new.post_id := old.post_id;
    new.business_id := old.business_id;
    new.preview := old.preview;
    new.created_at := old.created_at;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_notification_update on public.notifications;
create trigger guard_notification_update
  before update on public.notifications
  for each row execute function public.guard_notification_update();

alter table public.notifications enable row level security;

-- Notifications are created only by the triggers below (no insert policy for users)
drop policy if exists "Read my notifications" on public.notifications;
create policy "Read my notifications"
  on public.notifications for select to authenticated using (user_id = auth.uid());

drop policy if exists "Mark my notifications read" on public.notifications;
create policy "Mark my notifications read"
  on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "Delete my notifications" on public.notifications;
create policy "Delete my notifications"
  on public.notifications for delete to authenticated using (user_id = auth.uid());

-- ============ Triggers that create notifications ============

-- Someone liked your post
create or replace function public.notify_like()
returns trigger language plpgsql security definer set search_path = public as $$
declare author uuid;
begin
  select author_id into author from public.posts where id = new.post_id;
  if author is not null and author <> new.user_id
     and not exists (
       select 1 from public.notifications
       where user_id = author and actor_id = new.user_id and type = 'like' and post_id = new.post_id
     ) then
    insert into public.notifications (user_id, actor_id, type, post_id) values (author, new.user_id, 'like', new.post_id);
  end if;
  return null;
end;
$$;

drop trigger if exists notify_like on public.post_likes;
create trigger notify_like after insert on public.post_likes
  for each row execute function public.notify_like();

-- Someone commented on your post
create or replace function public.notify_comment()
returns trigger language plpgsql security definer set search_path = public as $$
declare author uuid;
begin
  select author_id into author from public.posts where id = new.post_id;
  if author is not null and author <> new.author_id then
    insert into public.notifications (user_id, actor_id, type, post_id, preview)
    values (author, new.author_id, 'comment', new.post_id, left(new.body, 80));
  end if;
  return null;
end;
$$;

drop trigger if exists notify_comment on public.post_comments;
create trigger notify_comment after insert on public.post_comments
  for each row execute function public.notify_comment();

-- Connection requested / accepted
create or replace function public.notify_connection()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.notifications (user_id, actor_id, type) values (new.addressee_id, new.requester_id, 'connection_request');
  elsif old.status = 'pending' and new.status = 'accepted' then
    insert into public.notifications (user_id, actor_id, type) values (new.requester_id, new.addressee_id, 'connection_accepted');
  end if;
  return null;
end;
$$;

drop trigger if exists notify_connection on public.connections;
create trigger notify_connection after insert or update on public.connections
  for each row execute function public.notify_connection();

-- A customer sent an enquiry to your business
create or replace function public.notify_enquiry()
returns trigger language plpgsql security definer set search_path = public as $$
declare owner uuid;
begin
  select owner_id into owner from public.businesses where id = new.business_id;
  if owner is not null and owner <> new.sender_id then
    insert into public.notifications (user_id, actor_id, type, business_id, preview)
    values (owner, new.sender_id, 'enquiry', new.business_id, left(new.message, 80));
  end if;
  return null;
end;
$$;

drop trigger if exists notify_enquiry on public.enquiries;
create trigger notify_enquiry after insert on public.enquiries
  for each row execute function public.notify_enquiry();

-- ============ Live badge ============
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;
