-- Phase 17: richer profile (headline, location, website, social links)
-- Run in Supabase → SQL Editor. Safe to run more than once.

alter table public.profiles add column if not exists headline text;
alter table public.profiles add column if not exists location text;
alter table public.profiles add column if not exists website text;
alter table public.profiles add column if not exists instagram text;
alter table public.profiles add column if not exists youtube text;
alter table public.profiles add column if not exists linkedin text;

alter table public.profiles drop constraint if exists profiles_extra_lengths;
alter table public.profiles add constraint profiles_extra_lengths check (
  char_length(headline) <= 80 and char_length(location) <= 60 and char_length(website) <= 200
  and char_length(instagram) <= 200 and char_length(youtube) <= 200 and char_length(linkedin) <= 200
);
