-- Phase 4: Network (connection requests between people)
-- Run in Supabase → SQL Editor. Safe to run more than once.

create table if not exists public.connections (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users (id) on delete cascade,
  addressee_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (requester_id <> addressee_id)
);

-- Only one connection record per pair of people, whichever way round it was sent
create unique index if not exists connections_pair_idx
  on public.connections (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index if not exists connections_addressee_idx on public.connections (addressee_id, status);
create index if not exists connections_requester_idx on public.connections (requester_id, status);

-- New requests are always 'pending'. Only the receiver can accept, and nothing else can be edited.
create or replace function public.guard_connection()
returns trigger language plpgsql as $$
begin
  if coalesce(auth.role(), '') = 'authenticated' then
    if tg_op = 'INSERT' then
      new.status := 'pending';
      new.responded_at := null;
    else
      new.requester_id := old.requester_id;
      new.addressee_id := old.addressee_id;
      new.created_at := old.created_at;
      if old.status = 'accepted' then
        new.status := 'accepted';
        new.responded_at := old.responded_at;
      elsif new.status = 'accepted' then
        new.responded_at := now();
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_connection on public.connections;
create trigger guard_connection
  before insert or update on public.connections
  for each row execute function public.guard_connection();

alter table public.connections enable row level security;

drop policy if exists "Read my connections" on public.connections;
create policy "Read my connections"
  on public.connections for select to authenticated
  using (requester_id = auth.uid() or addressee_id = auth.uid());

drop policy if exists "Send a connection request" on public.connections;
create policy "Send a connection request"
  on public.connections for insert to authenticated
  with check (requester_id = auth.uid());

drop policy if exists "Accept a request sent to me" on public.connections;
create policy "Accept a request sent to me"
  on public.connections for update to authenticated
  using (addressee_id = auth.uid())
  with check (addressee_id = auth.uid());

-- Cancel a request, decline one, or remove a connection (either person)
drop policy if exists "Remove my connections" on public.connections;
create policy "Remove my connections"
  on public.connections for delete to authenticated
  using (requester_id = auth.uid() or addressee_id = auth.uid());
