-- Catalog writes are reserved for moderators with a server-managed app_metadata claim.
begin;

alter table public.properties enable row level security;
alter table public.property_images enable row level security;

grant select, insert, update, delete on public.properties, public.property_images to authenticated;

drop policy if exists aga_moderator_property_select on public.properties;
drop policy if exists aga_moderator_property_insert on public.properties;
drop policy if exists aga_moderator_property_update on public.properties;
drop policy if exists aga_moderator_property_delete on public.properties;
create policy aga_moderator_property_select on public.properties for select to authenticated
  using ((select auth.jwt()->'app_metadata'->'aga_moderator') = 'true'::jsonb);
create policy aga_moderator_property_insert on public.properties for insert to authenticated
  with check ((select auth.jwt()->'app_metadata'->'aga_moderator') = 'true'::jsonb);
create policy aga_moderator_property_update on public.properties for update to authenticated
  using ((select auth.jwt()->'app_metadata'->'aga_moderator') = 'true'::jsonb)
  with check ((select auth.jwt()->'app_metadata'->'aga_moderator') = 'true'::jsonb);
create policy aga_moderator_property_delete on public.properties for delete to authenticated
  using ((select auth.jwt()->'app_metadata'->'aga_moderator') = 'true'::jsonb);

drop policy if exists aga_moderator_image_select on public.property_images;
drop policy if exists aga_moderator_image_insert on public.property_images;
drop policy if exists aga_moderator_image_update on public.property_images;
drop policy if exists aga_moderator_image_delete on public.property_images;
create policy aga_moderator_image_select on public.property_images for select to authenticated
  using ((select auth.jwt()->'app_metadata'->'aga_moderator') = 'true'::jsonb);
create policy aga_moderator_image_insert on public.property_images for insert to authenticated
  with check ((select auth.jwt()->'app_metadata'->'aga_moderator') = 'true'::jsonb);
create policy aga_moderator_image_update on public.property_images for update to authenticated
  using ((select auth.jwt()->'app_metadata'->'aga_moderator') = 'true'::jsonb)
  with check ((select auth.jwt()->'app_metadata'->'aga_moderator') = 'true'::jsonb);
create policy aga_moderator_image_delete on public.property_images for delete to authenticated
  using ((select auth.jwt()->'app_metadata'->'aga_moderator') = 'true'::jsonb);

drop policy if exists aga_moderator_property_photo_select on storage.objects;
drop policy if exists aga_moderator_property_photo_insert on storage.objects;
drop policy if exists aga_moderator_property_photo_delete on storage.objects;
create policy aga_moderator_property_photo_select on storage.objects for select to authenticated
  using (bucket_id = 'property-photos' and (select auth.jwt()->'app_metadata'->'aga_moderator') = 'true'::jsonb);
create policy aga_moderator_property_photo_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'property-photos' and (select auth.jwt()->'app_metadata'->'aga_moderator') = 'true'::jsonb);
create policy aga_moderator_property_photo_delete on storage.objects for delete to authenticated
  using (bucket_id = 'property-photos' and (select auth.jwt()->'app_metadata'->'aga_moderator') = 'true'::jsonb);

commit;
