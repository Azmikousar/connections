-- Phase 11: Learning (courses, lessons, enrolment, progress)
-- Run in Supabase → SQL Editor AFTER phase10_jobs_events.sql. Safe to run more than once.

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  instructor_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 3 and 120),
  description text check (char_length(description) <= 3000),
  level text not null default 'beginner' check (level in ('beginner', 'intermediate', 'advanced')),
  price numeric(12, 2) not null default 0 check (price >= 0),
  cover_url text,
  published boolean not null default false,
  enrolled_count integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists courses_instructor_idx on public.courses (instructor_id);
create index if not exists courses_created_idx on public.courses (created_at desc);

create or replace function public.guard_course_update()
returns trigger language plpgsql as $$
begin
  if coalesce(auth.role(), '') = 'authenticated' then
    new.instructor_id := old.instructor_id;
    if coalesce(current_setting('app.course_sync', true), '') <> '1' then
      new.enrolled_count := old.enrolled_count;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists guard_course_update on public.courses;
create trigger guard_course_update before update on public.courses
  for each row execute function public.guard_course_update();

alter table public.courses enable row level security;
drop policy if exists "Browse courses" on public.courses;
create policy "Browse courses" on public.courses for select to authenticated using (published or instructor_id = auth.uid());
drop policy if exists "Create courses" on public.courses;
create policy "Create courses" on public.courses for insert to authenticated with check (instructor_id = auth.uid());
drop policy if exists "Edit my courses" on public.courses;
create policy "Edit my courses" on public.courses for update to authenticated using (instructor_id = auth.uid()) with check (instructor_id = auth.uid());
drop policy if exists "Delete my courses" on public.courses;
create policy "Delete my courses" on public.courses for delete to authenticated using (instructor_id = auth.uid());

-- Lesson titles are public (so people can see the outline); the lesson content is protected below
create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  position integer not null default 0,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  is_preview boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists lessons_course_idx on public.lessons (course_id, position);

alter table public.lessons enable row level security;
drop policy if exists "See lessons" on public.lessons;
create policy "See lessons" on public.lessons for select to authenticated
  using (exists (select 1 from public.courses c where c.id = lessons.course_id and (c.published or c.instructor_id = auth.uid())));
drop policy if exists "Add lessons" on public.lessons;
create policy "Add lessons" on public.lessons for insert to authenticated
  with check (exists (select 1 from public.courses c where c.id = lessons.course_id and c.instructor_id = auth.uid()));
drop policy if exists "Edit lessons" on public.lessons;
create policy "Edit lessons" on public.lessons for update to authenticated
  using (exists (select 1 from public.courses c where c.id = lessons.course_id and c.instructor_id = auth.uid()))
  with check (exists (select 1 from public.courses c where c.id = lessons.course_id and c.instructor_id = auth.uid()));
drop policy if exists "Delete lessons" on public.lessons;
create policy "Delete lessons" on public.lessons for delete to authenticated
  using (exists (select 1 from public.courses c where c.id = lessons.course_id and c.instructor_id = auth.uid()));

create table if not exists public.lesson_content (
  lesson_id uuid primary key references public.lessons (id) on delete cascade,
  course_id uuid not null references public.courses (id) on delete cascade,
  body text check (char_length(body) <= 20000),
  video_url text
);
create index if not exists lesson_content_course_idx on public.lesson_content (course_id);

-- ============ Enrolment ============
create table if not exists public.enrollments (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  user_name text,
  status text not null default 'active' check (status in ('active', 'pending')),
  created_at timestamptz not null default now(),
  unique (course_id, user_id)
);
create index if not exists enrollments_user_idx on public.enrollments (user_id);

create or replace function public.prepare_enrollment()
returns trigger language plpgsql security definer set search_path = public as $$
declare c public.courses;
begin
  select * into c from public.courses where id = new.course_id;
  if not found or not c.published then
    raise exception 'This course is not available';
  end if;
  if c.instructor_id = new.user_id then
    raise exception 'You are the instructor of this course';
  end if;
  new.status := case when c.price = 0 then 'active' else 'pending' end;
  return new;
end;
$$;
drop trigger if exists prepare_enrollment on public.enrollments;
create trigger prepare_enrollment before insert on public.enrollments
  for each row execute function public.prepare_enrollment();

create or replace function public.guard_enrollment_update()
returns trigger language plpgsql as $$
begin
  if coalesce(auth.role(), '') = 'authenticated' then
    new.course_id := old.course_id;
    new.user_id := old.user_id;
    new.user_name := old.user_name;
    new.created_at := old.created_at;
  end if;
  return new;
end;
$$;
drop trigger if exists guard_enrollment_update on public.enrollments;
create trigger guard_enrollment_update before update on public.enrollments
  for each row execute function public.guard_enrollment_update();

create or replace function public.sync_course_count()
returns trigger language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  cid := coalesce(new.course_id, old.course_id);
  perform set_config('app.course_sync', '1', true);
  update public.courses set enrolled_count = (select count(*) from public.enrollments where course_id = cid and status = 'active') where id = cid;
  perform set_config('app.course_sync', '', true);
  return null;
end;
$$;
drop trigger if exists sync_course_count on public.enrollments;
create trigger sync_course_count after insert or update or delete on public.enrollments
  for each row execute function public.sync_course_count();

alter table public.enrollments enable row level security;
drop policy if exists "See enrolments" on public.enrollments;
create policy "See enrolments" on public.enrollments for select to authenticated
  using (user_id = auth.uid() or exists (select 1 from public.courses c where c.id = enrollments.course_id and c.instructor_id = auth.uid()));
drop policy if exists "Enrol" on public.enrollments;
create policy "Enrol" on public.enrollments for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "Instructor approves" on public.enrollments;
create policy "Instructor approves" on public.enrollments for update to authenticated
  using (exists (select 1 from public.courses c where c.id = enrollments.course_id and c.instructor_id = auth.uid()));
drop policy if exists "Leave course" on public.enrollments;
create policy "Leave course" on public.enrollments for delete to authenticated
  using (user_id = auth.uid() or exists (select 1 from public.courses c where c.id = enrollments.course_id and c.instructor_id = auth.uid()));

-- Lesson content: instructor, active learners, or free-preview lessons
alter table public.lesson_content enable row level security;
drop policy if exists "Read lesson content" on public.lesson_content;
create policy "Read lesson content" on public.lesson_content for select to authenticated
  using (
    exists (select 1 from public.courses c where c.id = lesson_content.course_id and c.instructor_id = auth.uid())
    or exists (select 1 from public.enrollments e where e.course_id = lesson_content.course_id and e.user_id = auth.uid() and e.status = 'active')
    or exists (select 1 from public.lessons l join public.courses c on c.id = l.course_id
               where l.id = lesson_content.lesson_id and l.is_preview and c.published)
  );
drop policy if exists "Write lesson content" on public.lesson_content;
create policy "Write lesson content" on public.lesson_content for insert to authenticated
  with check (exists (select 1 from public.courses c where c.id = lesson_content.course_id and c.instructor_id = auth.uid()));
drop policy if exists "Edit lesson content" on public.lesson_content;
create policy "Edit lesson content" on public.lesson_content for update to authenticated
  using (exists (select 1 from public.courses c where c.id = lesson_content.course_id and c.instructor_id = auth.uid()))
  with check (exists (select 1 from public.courses c where c.id = lesson_content.course_id and c.instructor_id = auth.uid()));
drop policy if exists "Delete lesson content" on public.lesson_content;
create policy "Delete lesson content" on public.lesson_content for delete to authenticated
  using (exists (select 1 from public.courses c where c.id = lesson_content.course_id and c.instructor_id = auth.uid()));

-- ============ Progress ============
create table if not exists public.lesson_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  course_id uuid not null references public.courses (id) on delete cascade,
  done_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);
alter table public.lesson_progress enable row level security;
drop policy if exists "My progress" on public.lesson_progress;
create policy "My progress" on public.lesson_progress for select to authenticated using (user_id = auth.uid());
drop policy if exists "Mark lesson done" on public.lesson_progress;
create policy "Mark lesson done" on public.lesson_progress for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.enrollments e where e.course_id = lesson_progress.course_id and e.user_id = auth.uid() and e.status = 'active')
  );
drop policy if exists "Undo lesson done" on public.lesson_progress;
create policy "Undo lesson done" on public.lesson_progress for delete to authenticated using (user_id = auth.uid());

-- ============ Notifications ============
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('like', 'comment', 'connection_request', 'connection_accepted', 'enquiry', 'order_new', 'order_update',
                  'review', 'job_application', 'application_update', 'event_register', 'enrollment', 'enrollment_update'));

create or replace function public.notify_enrollment()
returns trigger language plpgsql security definer set search_path = public as $$
declare c public.courses;
begin
  select * into c from public.courses where id = new.course_id;
  if tg_op = 'INSERT' then
    insert into public.notifications (user_id, actor_id, type, preview)
    values (c.instructor_id, new.user_id, 'enrollment',
            left(c.title || case when new.status = 'pending' then ' · awaiting your approval' else '' end, 80));
  elsif old.status = 'pending' and new.status = 'active' then
    insert into public.notifications (user_id, actor_id, type, preview)
    values (new.user_id, c.instructor_id, 'enrollment_update', left(c.title || ' · you are enrolled', 80));
  end if;
  return null;
end;
$$;
drop trigger if exists notify_enrollment on public.enrollments;
create trigger notify_enrollment after insert or update on public.enrollments
  for each row execute function public.notify_enrollment();
