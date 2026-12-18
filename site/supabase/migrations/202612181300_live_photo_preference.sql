-- Carry the author's cover preference into the published listing.
-- Listings without a preference keep the default live cover.
begin;

create function public.sync_submission_live_photo()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status <> 'published' or new.published_property_id is null
     or jsonb_typeof(new.payload->'live_photo_enabled') is distinct from 'boolean' then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if old.status = 'published'
       and old.published_property_id is not distinct from new.published_property_id
       and old.payload->'live_photo_enabled' is not distinct from new.payload->'live_photo_enabled' then
      return new;
    end if;
  end if;

  update public.properties p
    set features = coalesce(p.features, '{}'::jsonb)
      || jsonb_build_object('live_photo_enabled', new.payload->'live_photo_enabled')
    where p.id = new.published_property_id;
  return new;
end;
$$;

revoke all on function public.sync_submission_live_photo() from public, anon, authenticated;

create trigger sync_submission_live_photo
after insert or update of status, published_property_id, payload on public.property_submissions
for each row execute function public.sync_submission_live_photo();

-- Authors may change only the cover effect on their published listing.
create function public.set_own_listing_live_photo(listing_id uuid, expected_revision integer, enabled boolean)
returns public.property_submissions
language plpgsql security definer set search_path = '' as $$
declare
  item public.property_submissions;
begin
  if auth.uid() is null or enabled is null then
    raise exception 'Недопустимое действие.' using errcode = '42501';
  end if;
  select * into item from public.property_submissions s
    where s.id = listing_id and s.owner_id = auth.uid() for update;
  if not found or item.status <> 'published' or item.published_property_id is null
     or expected_revision is null or item.revision <> expected_revision then
    raise exception 'Объявление недоступно или изменилось.';
  end if;

  update public.properties p
    set features = coalesce(p.features, '{}'::jsonb) || jsonb_build_object('live_photo_enabled', enabled)
    where p.id = item.published_property_id and p.is_published;
  if not found then
    raise exception 'Объявление недоступно.';
  end if;

  update public.property_submissions s
    set payload = coalesce(s.payload, '{}'::jsonb) || jsonb_build_object('live_photo_enabled', enabled),
        revision = s.revision + 1, updated_at = now()
    where s.id = item.id returning * into item;
  return item;
end;
$$;

revoke all on function public.set_own_listing_live_photo(uuid,integer,boolean) from public, anon;
grant execute on function public.set_own_listing_live_photo(uuid,integer,boolean) to authenticated;

commit;
