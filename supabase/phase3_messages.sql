-- Phase 3: messaging (customer <-> business owner), live via Supabase Realtime
-- Run in Supabase → SQL Editor AFTER phase1_business.sql and phase1b_enquiries.sql. Safe to run more than once.

-- ============ Conversations ============
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  customer_id uuid not null references auth.users (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  customer_name text,
  last_message text,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (customer_id, business_id)
);

create index if not exists conversations_customer_idx on public.conversations (customer_id, last_message_at desc);
create index if not exists conversations_owner_idx on public.conversations (owner_id, last_message_at desc);

-- The owner is always taken from the business itself, never from the client
create or replace function public.guard_conversation_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare biz_owner uuid;
begin
  select owner_id into biz_owner from public.businesses where id = new.business_id;
  if biz_owner is null then
    raise exception 'Business not found';
  end if;
  new.owner_id := biz_owner;
  if new.customer_id = new.owner_id then
    raise exception 'You cannot message your own business';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_conversation_insert on public.conversations;
create trigger guard_conversation_insert
  before insert on public.conversations
  for each row execute function public.guard_conversation_insert();

alter table public.conversations enable row level security;

drop policy if exists "Read my conversations" on public.conversations;
create policy "Read my conversations"
  on public.conversations for select to authenticated
  using (customer_id = auth.uid() or owner_id = auth.uid());

-- A customer can start a chat with any business.
-- An owner can start one only with someone who already sent an enquiry.
drop policy if exists "Start a conversation" on public.conversations;
create policy "Start a conversation"
  on public.conversations for insert to authenticated
  with check (
    customer_id = auth.uid()
    or (
      exists (select 1 from public.businesses b where b.id = conversations.business_id and b.owner_id = auth.uid())
      and exists (select 1 from public.enquiries e where e.business_id = conversations.business_id and e.sender_id = conversations.customer_id)
    )
  );

-- ============ Messages ============
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists messages_conversation_idx on public.messages (conversation_id, created_at);

-- Keep the conversation list preview up to date
create or replace function public.touch_conversation()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.conversations
     set last_message = left(new.body, 120), last_message_at = new.created_at
   where id = new.conversation_id;
  return new;
end;
$$;

drop trigger if exists touch_conversation on public.messages;
create trigger touch_conversation
  after insert on public.messages
  for each row execute function public.touch_conversation();

-- The only thing a user may change on a message is read_at
create or replace function public.guard_message_update()
returns trigger language plpgsql as $$
begin
  if coalesce(auth.role(), '') = 'authenticated' then
    new.conversation_id := old.conversation_id;
    new.sender_id := old.sender_id;
    new.body := old.body;
    new.created_at := old.created_at;
    if old.read_at is not null then new.read_at := old.read_at; end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_message_update on public.messages;
create trigger guard_message_update
  before update on public.messages
  for each row execute function public.guard_message_update();

alter table public.messages enable row level security;

drop policy if exists "Read messages in my conversations" on public.messages;
create policy "Read messages in my conversations"
  on public.messages for select to authenticated
  using (exists (
    select 1 from public.conversations c
    where c.id = messages.conversation_id and (c.customer_id = auth.uid() or c.owner_id = auth.uid())
  ));

drop policy if exists "Send messages in my conversations" on public.messages;
create policy "Send messages in my conversations"
  on public.messages for insert to authenticated
  with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.conversations c
      where c.id = messages.conversation_id and (c.customer_id = auth.uid() or c.owner_id = auth.uid())
    )
  );

-- The receiver marks messages as read
drop policy if exists "Mark received messages read" on public.messages;
create policy "Mark received messages read"
  on public.messages for update to authenticated
  using (
    sender_id <> auth.uid()
    and exists (
      select 1 from public.conversations c
      where c.id = messages.conversation_id and (c.customer_id = auth.uid() or c.owner_id = auth.uid())
    )
  );

-- ============ Live updates ============
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;
