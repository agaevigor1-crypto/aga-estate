create table public.catalog_banners (
  position text primary key check (position in ('left', 'right')),
  media_path text not null,
  media_type text not null check (media_type in ('image', 'video')),
  title text not null check (length(title) between 1 and 120),
  href text check (href ~ '^https?://'),
  enabled boolean not null default false
);
alter table public.catalog_banners enable row level security;
grant select on public.catalog_banners to anon, authenticated;
grant insert, update on public.catalog_banners to authenticated;
create policy "Read active banners" on public.catalog_banners for select
  using (enabled or (auth.jwt()->'app_metadata'->'aga_moderator') = 'true'::jsonb);
create policy "Manage banners" on public.catalog_banners for all to authenticated
  using ((auth.jwt()->'app_metadata'->'aga_moderator') = 'true'::jsonb)
  with check ((auth.jwt()->'app_metadata'->'aga_moderator') = 'true'::jsonb);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('catalog-banners', 'catalog-banners', true, 15728640,
  array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm']);
create policy "Upload catalog banner" on storage.objects for insert to authenticated
  with check (bucket_id = 'catalog-banners' and
    (auth.jwt()->'app_metadata'->'aga_moderator') = 'true'::jsonb);
