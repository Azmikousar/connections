-- Phase 20: richer event pages (tagline, agenda, activities, benefits, organizer)
-- Run once in the Supabase SQL Editor. Safe to run again.
alter table public.events
  add column if not exists tagline text,
  add column if not exists objectives jsonb not null default '[]'::jsonb,
  add column if not exists agenda jsonb not null default '[]'::jsonb,
  add column if not exists activities jsonb not null default '[]'::jsonb,
  add column if not exists benefits jsonb not null default '[]'::jsonb,
  add column if not exists what_to_bring jsonb not null default '[]'::jsonb,
  add column if not exists organizer_name text,
  add column if not exists organizer_link text;
