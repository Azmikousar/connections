-- Phase 18: videos in posts, stories (24h), bigger media bucket
-- Run in Supabase → SQL Editor. Safe to run more than once.

-- 1) Storage: allow videos up to 50 MB
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 52428800,
  array['image/jpeg','image/png','image/webp','video/mp4','video/quicktime','video/webm'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 2) Posts can carry a video
alter table public.posts add column if not exists video_url text;
alter table public.posts drop constraint if exists posts_video_url_check;
alter table public.posts add constraint posts_video_url_check
  check (video_url is null or video_url like 'https://%/storage/v1/object/public/media/%');

do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.posts'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%btrim%'
  loop
    execute format('alter table public.posts drop constraint %I', c.conname);
  end loop;
end $$;
alter table public.posts add constraint posts_has_content
  check (coalesce(char_length(btrim(body)), 0) > 0 or image_url is not null or video_url is not null);

-- 3) Stories
create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users (id) on delete cascade,
  media_url text not null check (media_url like 'https://%/storage/v1/object/public/media/%'),
  media_type text not null check (media_type in ('image', 'video')),
  caption text check (caption is null or char_length(caption) <= 200),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours')
);
create index if not exists stories_author_idx on public.stories (author_id, created_at desc);
create index if not exists stories_expires_idx on public.stories (expires_at);

create table if not exists public.story_views (
  story_id uuid not null references public.stories (id) on delete cascade,
  viewer_id uuid not null references auth.users (id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (story_id, viewer_id)
);

-- the author always gets a fixed 24h life, whatever the client sends
create or replace function public.stories_fix_expiry()
returns trigger language plpgsql as $$
begin
  if coalesce(auth.role(), '') = 'authenticated' then
    new.expires_at := now() + interval '24 hours';
    new.created_at := now();
  end if;
  return new;
end;
$$;
drop trigger if exists stories_fix_expiry on public.stories;
create trigger stories_fix_expiry before insert on public.stories
  for each row execute function public.stories_fix_expiry();

create or replace function public.is_connected(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.connections c
    where c.status = 'accepted'
      and ((c.requester_id = a and c.addressee_id = b) or (c.requester_id = b and c.addressee_id = a))
  );
$$;

alter table public.stories enable row level security;
alter table public.story_views enable row level security;

drop policy if exists "See own and connections stories" on public.stories;
create policy "See own and connections stories"
  on public.stories for select to authenticated
  using (author_id = auth.uid() or (expires_at > now() and public.is_connected(auth.uid(), author_id)));

drop policy if exists "Add own story" on public.stories;
create policy "Add own story"
  on public.stories for insert to authenticated with check (author_id = auth.uid());

drop policy if exists "Delete own story" on public.stories;
create policy "Delete own story"
  on public.stories for delete to authenticated using (author_id = auth.uid());

drop policy if exists "Mark story seen" on public.story_views;
create policy "Mark story seen"
  on public.story_views for insert to authenticated
  with check (
    viewer_id = auth.uid()
    and exists (select 1 from public.stories s where s.id = story_id)
  );

drop policy if exists "See views" on public.story_views;
create policy "See views"
  on public.story_views for select to authenticated
  using (
    viewer_id = auth.uid()
    or exists (select 1 from public.stories s where s.id = story_id and s.author_id = auth.uid())
  );
