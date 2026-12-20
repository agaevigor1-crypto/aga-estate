-- Optional after preview validation. No historical backfill or cadastral numbers.
begin;
create function public.aga_publish_listing_pin() returns trigger
language plpgsql security definer set search_path = pg_catalog as $$
declare
  pin jsonb := new.payload->'location';
begin
  if new.status is distinct from 'published' or new.published_property_id is null
    or jsonb_typeof(pin->'lat') is distinct from 'number'
    or jsonb_typeof(pin->'lng') is distinct from 'number' then return new; end if;
  if abs((pin->>'lat')::numeric)>85 or abs((pin->>'lng')::numeric)>180 then return new; end if;
  update public.properties p set features = coalesce(p.features,'{}'::jsonb) ||
    jsonb_build_object('location',jsonb_build_object('lat',pin->'lat','lng',pin->'lng'))
    where p.id=new.published_property_id and p.district=new.payload->>'district'
    and not (coalesce(p.features,'{}'::jsonb) ?| array['location','cadastre_review']);
  return new;
end
$$;
revoke all on function public.aga_publish_listing_pin() from public;
create trigger aga_publish_listing_pin after insert or update of status,published_property_id
on public.property_submissions for each row execute function public.aga_publish_listing_pin();
commit;
