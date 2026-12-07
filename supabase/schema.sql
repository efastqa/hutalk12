-- Run this once in your Supabase Dashboard -> SQL Editor
-- Creates the HUTA Marketplace persistence table and public media bucket.

create table if not exists public.huta_collections (
  collection_key text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

-- Keep table private to your Express backend (SUPABASE_SERVICE_ROLE_KEY only)
alter table public.huta_collections enable row level security;

-- Create public media storage bucket for ad images, banners & videos
insert into storage.buckets (id, name, public)
values ('huta-media', 'huta-media', true)
on conflict (id) do update set public = true;

-- Allow public read access for uploaded marketplace images and videos
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Public read huta-media'
  ) then
    create policy "Public read huta-media"
      on storage.objects for select
      using (bucket_id = 'huta-media');
  end if;
end $$;
