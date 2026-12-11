-- Restrict existing write grants to the same role used by the admin interface.
do $$
declare
  target_table text;
  admin_role constant text := '((select auth.jwt())->''app_metadata''->''aga_moderator'') = ''true''::jsonb';
begin
  foreach target_table in array array['properties', 'property_images'] loop
    execute format('alter table public.%I enable row level security', target_table);
    execute format('create policy "Admin required for insert" on public.%I as restrictive for insert with check (%s)', target_table, admin_role);
    execute format('create policy "Admin required for update" on public.%I as restrictive for update using (%s) with check (%s)', target_table, admin_role, admin_role);
    execute format('create policy "Admin required for delete" on public.%I as restrictive for delete using (%s)', target_table, admin_role);
  end loop;
end $$;

create policy "Admin required to upload listing photos" on storage.objects
  as restrictive for insert
  with check (bucket_id <> 'property-photos' or ((select auth.jwt())->'app_metadata'->'aga_moderator') = 'true'::jsonb);

create policy "Admin required to update listing photos" on storage.objects
  as restrictive for update
  using (bucket_id <> 'property-photos' or ((select auth.jwt())->'app_metadata'->'aga_moderator') = 'true'::jsonb)
  with check (bucket_id <> 'property-photos' or ((select auth.jwt())->'app_metadata'->'aga_moderator') = 'true'::jsonb);

create policy "Admin required to delete listing photos" on storage.objects
  as restrictive for delete
  using (bucket_id <> 'property-photos' or ((select auth.jwt())->'app_metadata'->'aga_moderator') = 'true'::jsonb);
