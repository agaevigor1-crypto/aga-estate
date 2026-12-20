begin;

create table public.guest_listing_moderation (
  singleton boolean primary key default true check (singleton),
  manual_review boolean not null default false
);
insert into public.guest_listing_moderation default values;
alter table public.guest_listing_moderation enable row level security;
revoke all on public.guest_listing_moderation from anon, authenticated;

create function public.guest_listing_review_mode(new_mode boolean default null)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if (auth.jwt()->'app_metadata'->'aga_moderator') is distinct from 'true'::jsonb then
    raise exception 'Moderator access required' using errcode = '42501';
  end if;
  if new_mode is not null then
    update public.guest_listing_moderation set manual_review = new_mode;
  end if;
  return (select manual_review from public.guest_listing_moderation);
end;
$$;
revoke all on function public.guest_listing_review_mode(boolean) from public, anon;
grant execute on function public.guest_listing_review_mode(boolean) to authenticated;

create function public.is_published_guest_photo(photo_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.property_submissions s
    join public.properties p on p.id = s.published_property_id
    join public.property_images i on i.property_id = p.id
    where p.is_published and s.status = 'published'
      and photo_path = any(s.photo_paths) and i.storage_path = 'guest/' || photo_path
  );
$$;
revoke all on function public.is_published_guest_photo(text) from public;
grant execute on function public.is_published_guest_photo(text) to anon, authenticated;

alter policy submission_photo_restrict_read on storage.objects using (
  bucket_id <> 'property-submission-photos'
  or (storage.foldername(name))[1] = (select auth.uid())::text
  or (select auth.jwt()->'app_metadata'->>'aga_moderator') = 'true'
  or public.is_published_guest_photo(name)
);
create policy published_guest_photo_read on storage.objects for select to anon, authenticated
using (bucket_id = 'property-submission-photos' and public.is_published_guest_photo(name));

alter function public.save_property_submission(uuid,integer,jsonb,text[],text)
rename to save_property_submission_checked;
revoke all on function public.save_property_submission_checked(uuid,integer,jsonb,text[],text)
from public, anon, authenticated;

create function public.save_property_submission(
  listing_id uuid, expected_revision integer, fields jsonb, photos text[], action text
) returns public.property_submissions
language plpgsql security definer set search_path = '' as $$
declare
  item public.property_submissions;
  public_id uuid;
begin
  item := public.save_property_submission_checked(listing_id, expected_revision, fields, photos, action);
  if action <> 'submit' or item.status <> 'pending' or item.review_flag is not null
     or coalesce((select manual_review from public.guest_listing_moderation for share), true) then
    return item;
  end if;

  public_id := gen_random_uuid();
  insert into public.properties (
    id, slug, title, category, deal_type, district, address, landmark,
    residential_complex, rooms, area, floor, total_floors, price, currency,
    condition, description, seller_phone, status, is_published, published_at, features
  ) values (
    public_id, 'guest-' || public_id, trim(fields->>'title'),
    case fields->>'category' when 'houses' then 'house' when 'newbuild' then 'newbuild' else 'apartment' end,
    case fields->>'category' when 'rent' then 'rent' else 'sale' end,
    trim(fields->>'district'), nullif(trim(fields->>'address'), ''), nullif(trim(fields->>'landmark'), ''),
    nullif(trim(fields->>'complex'), ''),
    case when fields->>'rooms' ~ '^[0-9]{1,3}$' then (fields->>'rooms')::integer end,
    (fields->>'area')::numeric, (fields->>'floor')::integer, (fields->>'totalFloors')::integer,
    (fields->>'price')::numeric, 'USD', nullif(trim(fields->>'condition'), ''),
    trim(fields->>'description'), trim(fields->>'phone'), 'published', true, now(),
    jsonb_build_object('layout', fields->>'layout', 'amenities', fields->'amenities',
      'mortgage_available', fields->'mortgage_available', 'mortgage_amount', fields->'mortgage_amount')
  );
  insert into public.property_images (property_id, storage_path, sort_order)
  select public_id, 'guest/' || photo.path, (photo.ordinal - 1)::integer
  from unnest(item.photo_paths) with ordinality as photo(path, ordinal);
  update public.property_submissions set status = 'published', published_property_id = public_id
  where id = item.id returning * into item;
  return item;
end;
$$;
revoke all on function public.save_property_submission(uuid,integer,jsonb,text[],text) from public, anon;
grant execute on function public.save_property_submission(uuid,integer,jsonb,text[],text) to authenticated;

commit;
