-- Phase 5: Social feed (posts, likes, comments, reports)
-- Run in Supabase → SQL Editor AFTER phase2_media.sql (photos use the same storage bucket). Safe to run more than once.

-- ============ Posts ============
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users (id) on delete cascade,
  body text check (char_length(body) <= 2000),
  image_url text check (image_url is null or image_url like 'https://%/storage/v1/object/public/media/%'),
  like_count integer not null default 0,
  comment_count integer not null default 0,
  created_at timestamptz not null default now(),
  check (coalesce(char_length(btrim(body)), 0) > 0 or image_url is not null)
);

create index if not exists posts_created_idx on public.posts (created_at desc);
create index if not exists posts_author_idx on public.posts (author_id, created_at desc);

-- Counters can only be changed by the triggers below, never by a user
create or replace function public.guard_post_insert()
returns trigger language plpgsql as $$
begin
  if coalesce(auth.role(), '') = 'authenticated' then
    new.like_count := 0;
    new.comment_count := 0;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_post_insert on public.posts;
create trigger guard_post_insert
  before insert on public.posts
  for each row execute function public.guard_post_insert();

alter table public.posts enable row level security;

drop policy if exists "Posts are visible to signed-in users" on public.posts;
create policy "Posts are visible to signed-in users"
  on public.posts for select to authenticated using (true);

drop policy if exists "Write my own posts" on public.posts;
create policy "Write my own posts"
  on public.posts for insert to authenticated with check (author_id = auth.uid());

drop policy if exists "Delete my own posts" on public.posts;
create policy "Delete my own posts"
  on public.posts for delete to authenticated using (author_id = auth.uid());

-- ============ Likes ============
create table if not exists public.post_likes (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create or replace function public.bump_like_count()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update public.posts set like_count = like_count + 1 where id = new.post_id;
  else
    update public.posts set like_count = greatest(like_count - 1, 0) where id = old.post_id;
  end if;
  return null;
end;
$$;

drop trigger if exists bump_like_count on public.post_likes;
create trigger bump_like_count
  after insert or delete on public.post_likes
  for each row execute function public.bump_like_count();

alter table public.post_likes enable row level security;

drop policy if exists "Likes are visible to signed-in users" on public.post_likes;
create policy "Likes are visible to signed-in users"
  on public.post_likes for select to authenticated using (true);

drop policy if exists "Like as myself" on public.post_likes;
create policy "Like as myself"
  on public.post_likes for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "Remove my like" on public.post_likes;
create policy "Remove my like"
  on public.post_likes for delete to authenticated using (user_id = auth.uid());

-- ============ Comments ============
create table if not exists public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);

create index if not exists post_comments_post_idx on public.post_comments (post_id, created_at);

create or replace function public.bump_comment_count()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update public.posts set comment_count = comment_count + 1 where id = new.post_id;
  else
    update public.posts set comment_count = greatest(comment_count - 1, 0) where id = old.post_id;
  end if;
  return null;
end;
$$;

drop trigger if exists bump_comment_count on public.post_comments;
create trigger bump_comment_count
  after insert or delete on public.post_comments
  for each row execute function public.bump_comment_count();

alter table public.post_comments enable row level security;

drop policy if exists "Comments are visible to signed-in users" on public.post_comments;
create policy "Comments are visible to signed-in users"
  on public.post_comments for select to authenticated using (true);

drop policy if exists "Comment as myself" on public.post_comments;
create policy "Comment as myself"
  on public.post_comments for insert to authenticated with check (author_id = auth.uid());

-- Delete your own comment, or any comment on your own post
drop policy if exists "Delete comments" on public.post_comments;
create policy "Delete comments"
  on public.post_comments for delete to authenticated
  using (
    author_id = auth.uid()
    or exists (select 1 from public.posts p where p.id = post_comments.post_id and p.author_id = auth.uid())
  );

-- ============ Reports (you review these in the Supabase table editor) ============
create table if not exists public.post_reports (
  reporter_id uuid not null references auth.users (id) on delete cascade,
  post_id uuid not null references public.posts (id) on delete cascade,
  reason text,
  created_at timestamptz not null default now(),
  primary key (reporter_id, post_id)
);

alter table public.post_reports enable row level security;

drop policy if exists "Report as myself" on public.post_reports;
create policy "Report as myself"
  on public.post_reports for insert to authenticated with check (reporter_id = auth.uid());

drop policy if exists "See my own reports" on public.post_reports;
create policy "See my own reports"
  on public.post_reports for select to authenticated using (reporter_id = auth.uid());
