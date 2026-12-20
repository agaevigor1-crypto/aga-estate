begin;

create or replace function public.publish_bulk_listing_with_phone(listing_id uuid, listing jsonb, photo_paths text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  inserted_id uuid;
begin
  if auth.uid() is null or (auth.jwt()->'app_metadata'->'aga_moderator') is distinct from 'true'::jsonb then
    raise exception 'Moderator access required' using errcode = '42501';
  end if;

  if listing_id is null
    or nullif(btrim(listing->>'title'), '') is null
    or nullif(btrim(listing->>'district'), '') is null
    or coalesce(listing->>'price', '') !~ '^[0-9]{1,14}(\.[0-9]{1,4})?$'
    or coalesce(listing->>'category', '') not in ('apartment', 'house', 'newbuild', 'commercial')
    or coalesce(listing->>'deal_type', '') not in ('sale', 'rent')
    or coalesce(listing->>'seller_phone', '') !~ '^\+998[0-9]{9}$'
    or coalesce(cardinality(photo_paths), 0) not between 1 and 20 then
    raise exception 'Invalid listing data';
  end if;
  if (listing->>'price')::numeric <= 0 then
    raise exception 'Price must be positive';
  end if;

  if exists (
    select 1 from unnest(photo_paths) as path(name)
    where path.name is null
      or path.name !~ ('^' || listing_id::text || '/bulk-[0-9]+-[a-f0-9]{64}\.(jpg|jpeg|png|webp|gif)$')
      or not exists (
        select 1 from storage.objects o where o.bucket_id = 'property-photos' and o.name = path.name
      )
  ) then
    raise exception 'Invalid or missing listing photos';
  end if;

  insert into public.properties (
    id, slug, title, category, deal_type, district, address, landmark, residential_complex,
    rooms, area, floor, total_floors, price, currency, condition, description, seller_phone, status, is_published, published_at
  ) values (
    listing_id, 'bulk-' || listing_id::text, btrim(listing->>'title'), listing->>'category', listing->>'deal_type',
    btrim(listing->>'district'), nullif(btrim(listing->>'address'), ''), nullif(btrim(listing->>'landmark'), ''),
    nullif(btrim(listing->>'residential_complex'), ''),
    nullif(btrim(listing->>'rooms'), '')::integer,
    nullif(replace(btrim(listing->>'area'), ',', '.'), '')::numeric,
    nullif(btrim(listing->>'floor'), '')::integer, nullif(btrim(listing->>'total_floors'), '')::integer,
    (listing->>'price')::numeric, 'USD', nullif(btrim(listing->>'condition'), ''),
    nullif(btrim(listing->>'description'), ''), listing->>'seller_phone', 'published', true, now()
  )
  on conflict (id) do nothing
  returning id into inserted_id;

  if inserted_id is not null then
    insert into public.property_images (property_id, storage_path, sort_order)
    select inserted_id, path.name, (path.position - 1)::integer
    from unnest(photo_paths) with ordinality as path(name, position);
  end if;
end;
$$;

revoke all on function public.publish_bulk_listing_with_phone(uuid, jsonb, text[]) from public, anon;
grant execute on function public.publish_bulk_listing_with_phone(uuid, jsonb, text[]) to authenticated;

commit;
