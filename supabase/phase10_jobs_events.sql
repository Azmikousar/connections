-- Phase 10: Jobs & Careers + Events
-- Run in Supabase → SQL Editor AFTER phase9_leads_analytics.sql. Safe to run more than once.

-- ================= JOBS =================
create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 3 and 120),
  description text check (char_length(description) <= 4000),
  job_type text not null default 'full_time' check (job_type in ('full_time', 'part_time', 'contract', 'freelance', 'internship')),
  work_mode text not null default 'onsite' check (work_mode in ('onsite', 'remote', 'hybrid')),
  city text,
  salary_min numeric(12, 2) check (salary_min is null or salary_min >= 0),
  salary_max numeric(12, 2) check (salary_max is null or salary_max >= 0),
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now()
);
create index if not exists jobs_business_idx on public.jobs (business_id);
create index if not exists jobs_created_idx on public.jobs (created_at desc);

alter table public.jobs enable row level security;

drop policy if exists "Browse jobs" on public.jobs;
create policy "Browse jobs" on public.jobs for select to authenticated
  using (status = 'open' or exists (select 1 from public.businesses b where b.id = jobs.business_id and b.owner_id = auth.uid()));

drop policy if exists "Owners post jobs" on public.jobs;
create policy "Owners post jobs" on public.jobs for insert to authenticated
  with check (exists (select 1 from public.businesses b where b.id = jobs.business_id and b.owner_id = auth.uid()));

drop policy if exists "Owners update jobs" on public.jobs;
create policy "Owners update jobs" on public.jobs for update to authenticated
  using (exists (select 1 from public.businesses b where b.id = jobs.business_id and b.owner_id = auth.uid()))
  with check (exists (select 1 from public.businesses b where b.id = jobs.business_id and b.owner_id = auth.uid()));

drop policy if exists "Owners delete jobs" on public.jobs;
create policy "Owners delete jobs" on public.jobs for delete to authenticated
  using (exists (select 1 from public.businesses b where b.id = jobs.business_id and b.owner_id = auth.uid()));

create table if not exists public.job_applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id) on delete cascade,
  applicant_id uuid not null references auth.users (id) on delete cascade,
  applicant_name text,
  contact text,
  resume_link text,
  cover_note text check (char_length(cover_note) <= 2000),
  status text not null default 'applied' check (status in ('applied', 'shortlisted', 'rejected', 'hired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (job_id, applicant_id)
);
create index if not exists job_applications_job_idx on public.job_applications (job_id, created_at desc);
create index if not exists job_applications_user_idx on public.job_applications (applicant_id, created_at desc);

-- Applying: job must be open, not your own business
create or replace function public.prepare_application()
returns trigger language plpgsql security definer set search_path = public as $$
declare j public.jobs; owner uuid;
begin
  select * into j from public.jobs where id = new.job_id;
  if not found or j.status <> 'open' then
    raise exception 'This job is no longer open';
  end if;
  select owner_id into owner from public.businesses where id = j.business_id;
  if owner = new.applicant_id then
    raise exception 'You cannot apply to your own job';
  end if;
  new.status := 'applied';
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists prepare_application on public.job_applications;
create trigger prepare_application before insert on public.job_applications
  for each row execute function public.prepare_application();

-- Employers can only change the status
create or replace function public.guard_application_update()
returns trigger language plpgsql as $$
begin
  if coalesce(auth.role(), '') = 'authenticated' then
    new.job_id := old.job_id;
    new.applicant_id := old.applicant_id;
    new.applicant_name := old.applicant_name;
    new.contact := old.contact;
    new.resume_link := old.resume_link;
    new.cover_note := old.cover_note;
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists guard_application_update on public.job_applications;
create trigger guard_application_update before update on public.job_applications
  for each row execute function public.guard_application_update();

alter table public.job_applications enable row level security;

drop policy if exists "See applications" on public.job_applications;
create policy "See applications" on public.job_applications for select to authenticated
  using (
    applicant_id = auth.uid()
    or exists (select 1 from public.jobs j join public.businesses b on b.id = j.business_id
               where j.id = job_applications.job_id and b.owner_id = auth.uid())
  );

drop policy if exists "Apply" on public.job_applications;
create policy "Apply" on public.job_applications for insert to authenticated with check (applicant_id = auth.uid());

drop policy if exists "Employer updates status" on public.job_applications;
create policy "Employer updates status" on public.job_applications for update to authenticated
  using (exists (select 1 from public.jobs j join public.businesses b on b.id = j.business_id
                 where j.id = job_applications.job_id and b.owner_id = auth.uid()));

drop policy if exists "Withdraw application" on public.job_applications;
create policy "Withdraw application" on public.job_applications for delete to authenticated
  using (applicant_id = auth.uid());

create table if not exists public.saved_jobs (
  user_id uuid not null references auth.users (id) on delete cascade,
  job_id uuid not null references public.jobs (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, job_id)
);
alter table public.saved_jobs enable row level security;
drop policy if exists "My saved jobs" on public.saved_jobs;
create policy "My saved jobs" on public.saved_jobs for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ================= EVENTS =================
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references auth.users (id) on delete cascade,
  business_id uuid references public.businesses (id) on delete set null,
  title text not null check (char_length(btrim(title)) between 3 and 120),
  description text check (char_length(description) <= 3000),
  kind text not null default 'offline' check (kind in ('online', 'offline')),
  location text,
  join_link text,
  starts_at timestamptz not null,
  ends_at timestamptz,
  capacity integer check (capacity is null or capacity > 0),
  price numeric(12, 2) not null default 0 check (price >= 0),
  cover_url text,
  status text not null default 'active' check (status in ('active', 'cancelled')),
  going_count integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists events_start_idx on public.events (starts_at);
create index if not exists events_host_idx on public.events (host_id);

create or replace function public.guard_event_update()
returns trigger language plpgsql as $$
begin
  if coalesce(auth.role(), '') = 'authenticated' then
    new.host_id := old.host_id;
    if coalesce(current_setting('app.event_sync', true), '') <> '1' then
      new.going_count := old.going_count;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists guard_event_update on public.events;
create trigger guard_event_update before update on public.events
  for each row execute function public.guard_event_update();

alter table public.events enable row level security;

drop policy if exists "Browse events" on public.events;
create policy "Browse events" on public.events for select to authenticated using (true);

drop policy if exists "Host events" on public.events;
create policy "Host events" on public.events for insert to authenticated
  with check (
    host_id = auth.uid()
    and (business_id is null or exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()))
  );

drop policy if exists "Edit my events" on public.events;
create policy "Edit my events" on public.events for update to authenticated
  using (host_id = auth.uid())
  with check (host_id = auth.uid() and (business_id is null or exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid())));

drop policy if exists "Delete my events" on public.events;
create policy "Delete my events" on public.events for delete to authenticated using (host_id = auth.uid());

create table if not exists public.event_attendees (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  attendee_name text,
  checked_in boolean not null default false,
  created_at timestamptz not null default now(),
  unique (event_id, user_id)
);
create index if not exists event_attendees_user_idx on public.event_attendees (user_id);

-- Registering: event must be active, not over, not full, not your own
create or replace function public.prepare_registration()
returns trigger language plpgsql security definer set search_path = public as $$
declare e public.events;
begin
  select * into e from public.events where id = new.event_id for update;
  if not found or e.status <> 'active' then
    raise exception 'This event is not open for registration';
  end if;
  if coalesce(e.ends_at, e.starts_at + interval '3 hours') < now() then
    raise exception 'This event has already ended';
  end if;
  if e.host_id = new.user_id then
    raise exception 'You are hosting this event';
  end if;
  if e.capacity is not null and e.going_count >= e.capacity then
    raise exception 'Sorry, this event is full';
  end if;
  new.checked_in := false;
  return new;
end;
$$;
drop trigger if exists prepare_registration on public.event_attendees;
create trigger prepare_registration before insert on public.event_attendees
  for each row execute function public.prepare_registration();

create or replace function public.sync_event_count()
returns trigger language plpgsql security definer set search_path = public as $$
declare eid uuid;
begin
  eid := coalesce(new.event_id, old.event_id);
  perform set_config('app.event_sync', '1', true);
  update public.events set going_count = (select count(*) from public.event_attendees where event_id = eid) where id = eid;
  perform set_config('app.event_sync', '', true);
  return null;
end;
$$;
drop trigger if exists sync_event_count on public.event_attendees;
create trigger sync_event_count after insert or delete on public.event_attendees
  for each row execute function public.sync_event_count();

-- Only the host may change check-in
create or replace function public.guard_attendee_update()
returns trigger language plpgsql as $$
begin
  if coalesce(auth.role(), '') = 'authenticated' then
    new.event_id := old.event_id;
    new.user_id := old.user_id;
    new.attendee_name := old.attendee_name;
    new.created_at := old.created_at;
  end if;
  return new;
end;
$$;
drop trigger if exists guard_attendee_update on public.event_attendees;
create trigger guard_attendee_update before update on public.event_attendees
  for each row execute function public.guard_attendee_update();

alter table public.event_attendees enable row level security;

drop policy if exists "See registrations" on public.event_attendees;
create policy "See registrations" on public.event_attendees for select to authenticated
  using (user_id = auth.uid() or exists (select 1 from public.events e where e.id = event_attendees.event_id and e.host_id = auth.uid()));

drop policy if exists "Register" on public.event_attendees;
create policy "Register" on public.event_attendees for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "Host checks in" on public.event_attendees;
create policy "Host checks in" on public.event_attendees for update to authenticated
  using (exists (select 1 from public.events e where e.id = event_attendees.event_id and e.host_id = auth.uid()));

drop policy if exists "Cancel registration" on public.event_attendees;
create policy "Cancel registration" on public.event_attendees for delete to authenticated using (user_id = auth.uid());

-- ================= NOTIFICATIONS =================
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('like', 'comment', 'connection_request', 'connection_accepted', 'enquiry', 'order_new', 'order_update',
                  'review', 'job_application', 'application_update', 'event_register'));

create or replace function public.notify_application()
returns trigger language plpgsql security definer set search_path = public as $$
declare j public.jobs; owner uuid;
begin
  select * into j from public.jobs where id = new.job_id;
  select owner_id into owner from public.businesses where id = j.business_id;
  if tg_op = 'INSERT' then
    insert into public.notifications (user_id, actor_id, type, business_id, preview)
    values (owner, new.applicant_id, 'job_application', j.business_id, left(j.title, 80));
  elsif old.status <> new.status then
    insert into public.notifications (user_id, actor_id, type, business_id, preview)
    values (new.applicant_id, owner, 'application_update', j.business_id, left(j.title || ' · ' || new.status, 80));
  end if;
  return null;
end;
$$;
drop trigger if exists notify_application on public.job_applications;
create trigger notify_application after insert or update on public.job_applications
  for each row execute function public.notify_application();

create or replace function public.notify_registration()
returns trigger language plpgsql security definer set search_path = public as $$
declare e public.events;
begin
  select * into e from public.events where id = new.event_id;
  insert into public.notifications (user_id, actor_id, type, preview)
  values (e.host_id, new.user_id, 'event_register', left(e.title, 80));
  return null;
end;
$$;
drop trigger if exists notify_registration on public.event_attendees;
create trigger notify_registration after insert on public.event_attendees
  for each row execute function public.notify_registration();
