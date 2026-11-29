-- Phase 2: image uploads (business logo/cover + profile photo)
-- Run in Supabase → SQL Editor. Safe to run more than once.

-- Columns for business images (profiles.avatar_url already exists)
alter table public.businesses add column if not exists logo_url text;
alter table public.businesses add column if not exists cover_url text;

-- Public bucket: anyone can VIEW images, only the owner can upload/change/delete their own.
-- Files live under  <user id>/<kind>/<file>  so a user can only write inside their own folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Media is publicly readable" on storage.objects;
create policy "Media is publicly readable"
  on storage.objects for select
  using (bucket_id = 'media');

drop policy if exists "Users upload to their own folder" on storage.objects;
create policy "Users upload to their own folder"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users update their own files" on storage.objects;
create policy "Users update their own files"
  on storage.objects for update to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users delete their own files" on storage.objects;
create policy "Users delete their own files"
  on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
