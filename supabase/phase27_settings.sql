-- Phase 27: Settings (notification preferences, account requests). Run in the Supabase SQL Editor. Safe to run twice.
create table if not exists public.user_prefs (
  user_id uuid primary key references auth.users (id) on delete cascade,
  muted text[] not null default '{}',
  updated_at timestamptz not null default now()
);
alter table public.user_prefs enable row level security;
drop policy if exists "prefs own" on public.user_prefs;
create policy "prefs own" on public.user_prefs for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists public.account_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('deactivate', 'delete')),
  reason text check (reason is null or char_length(reason) <= 500),
  status text not null default 'open' check (status in ('open', 'done', 'cancelled')),
  created_at timestamptz not null default now()
);
create unique index if not exists account_requests_open_idx on public.account_requests (user_id) where status = 'open';
alter table public.account_requests enable row level security;
drop policy if exists "acct req own read" on public.account_requests;
create policy "acct req own read" on public.account_requests for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "acct req own insert" on public.account_requests;
create policy "acct req own insert" on public.account_requests for insert to authenticated with check (user_id = auth.uid() and status = 'open');
drop policy if exists "acct req own cancel" on public.account_requests;
create policy "acct req own cancel" on public.account_requests for update to authenticated using (user_id = auth.uid() and status = 'open') with check (user_id = auth.uid() and status = 'cancelled');
drop policy if exists "acct req admin" on public.account_requests;
create policy "acct req admin" on public.account_requests for update to authenticated using (public.is_admin()) with check (public.is_admin());