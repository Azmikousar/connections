-- Phase 19: @username on profiles + reposts
-- Run in Supabase → SQL Editor AFTER phase18. Safe to run more than once.

-- ============ Usernames ============
alter table public.profiles add column if not exists username text;
alter table public.profiles drop constraint if exists profiles_username_format;
alter table public.profiles add constraint profiles_username_format
  check (username is null or username ~ '^[a-z0-9._]{3,30}$');
create unique index if not exists profiles_username_key on public.profiles (lower(username));

-- picks a free username like "azmikousar" or "azmikousar7"
create or replace function public.make_username(seed text)
returns text language plpgsql as $$
declare base text; cand text; n int := 0;
begin
  base := regexp_replace(lower(coalesce(seed, '')), '[^a-z0-9._]', '', 'g');
  if char_length(base) < 3 then base := 'user' || base; end if;
  base := left(base, 24);
  cand := base;
  while exists (select 1 from public.profiles where lower(username) = cand) loop
    n := n + 1;
    cand := base || n::text;
  end loop;
  return cand;
end;
$$;

create or replace function public.profile_default_username()
returns trigger language plpgsql security definer set search_path = public as $$
declare em text;
begin
  if new.username is null then
    select split_part(email, '@', 1) into em from auth.users where id = new.id;
    new.username := public.make_username(coalesce(nullif(new.full_name, ''), em));
  end if;
  return new;
end;
$$;
drop trigger if exists profile_default_username on public.profiles;
create trigger profile_default_username before insert on public.profiles
  for each row execute function public.profile_default_username();

-- give everyone who already has a profile a username
do $$
declare r record;
begin
  for r in
    select p.id, coalesce(nullif(p.full_name, ''), split_part(u.email, '@', 1)) as seed
    from public.profiles p left join auth.users u on u.id = p.id
    where p.username is null
  loop
    update public.profiles set username = public.make_username(r.seed) where id = r.id;
  end loop;
end $$;

-- ============ Reposts ============
alter table public.posts add column if not exists repost_count integer not null default 0;

create or replace function public.guard_post_insert()
returns trigger language plpgsql as $$
begin
  if coalesce(auth.role(), '') = 'authenticated' then
    new.like_count := 0;
    new.comment_count := 0;
    new.repost_count := 0;
  end if;
  return new;
end;
$$;

create table if not exists public.post_reposts (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index if not exists post_reposts_user_idx on public.post_reposts (user_id, created_at desc);

create or replace function public.bump_repost_count()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update public.posts set repost_count = repost_count + 1 where id = new.post_id;
  else
    update public.posts set repost_count = greatest(repost_count - 1, 0) where id = old.post_id;
  end if;
  return null;
end;
$$;
drop trigger if exists bump_repost_count on public.post_reposts;
create trigger bump_repost_count after insert or delete on public.post_reposts
  for each row execute function public.bump_repost_count();

alter table public.post_reposts enable row level security;

drop policy if exists "Reposts are visible" on public.post_reposts;
create policy "Reposts are visible" on public.post_reposts for select to authenticated using (true);
drop policy if exists "Repost as myself" on public.post_reposts;
create policy "Repost as myself" on public.post_reposts for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "Undo my repost" on public.post_reposts;
create policy "Undo my repost" on public.post_reposts for delete to authenticated using (user_id = auth.uid());
