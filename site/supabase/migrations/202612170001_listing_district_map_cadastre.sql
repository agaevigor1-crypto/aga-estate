begin;

create function public.is_supported_listing_district(value text)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(value, '') in (
    'Алмазарский', 'Бектемирский', 'Мирабадский', 'Мирзо-Улугбекский',
    'Сергелийский', 'Учтепинский', 'Чиланзарский', 'Шайхантахурский',
    'Юнусабадский', 'Яккасарайский', 'Яшнабадский', 'Янгихаётский'
  );
$$;

create function public.listing_map_point(value jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select case
    when jsonb_typeof(value->'lat') = 'number' and jsonb_typeof(value->'lng') = 'number'
    then case when abs((value->>'lat')::numeric) <= 85 and abs((value->>'lng')::numeric) <= 180
      then jsonb_build_object('lat', value->'lat', 'lng', value->'lng') end
  end;
$$;

create table public.property_cadastre_reviews (
  property_id uuid primary key references public.properties(id) on delete cascade,
  identity jsonb not null,
  source_name text not null check (source_name in ('registry', 'extract')),
  checked_by uuid not null,
  checked_at timestamptz not null default now()
);
alter table public.property_cadastre_reviews enable row level security;
revoke all on public.property_cadastre_reviews from public, anon, authenticated;

create function public.cadastre_identity(item public.properties)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_array(
    trim(item.features->>'cadastral_number'), trim(item.address), item.district,
    item.category, item.residential_complex, item.title, item.area, item.rooms, item.floor,
    public.listing_map_point(item.features->'location')
  );
$$;

create function public.validate_property_identity()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if not public.is_supported_listing_district(new.district) then
      raise exception 'Выберите район объекта из списка.';
    end if;
  elsif new.district is distinct from old.district or (new.is_published and not old.is_published) then
    if not public.is_supported_listing_district(new.district) then
      raise exception 'Выберите район объекта из списка.';
    end if;
  end if;

  if new.features is null then
    if tg_op = 'UPDATE' then
      delete from public.property_cadastre_reviews r where r.property_id = new.id;
    end if;
    return new;
  end if;
  if jsonb_typeof(new.features) <> 'object' then
    raise exception 'Некорректные характеристики объекта.';
  end if;
  new.features := (new.features - 'cadastral_verification' - 'location') ||
    jsonb_strip_nulls(jsonb_build_object('location', public.listing_map_point(new.features->'location')));

  if tg_op = 'UPDATE' then
    delete from public.property_cadastre_reviews r
      where r.property_id = new.id and r.identity is distinct from public.cadastre_identity(new);
    if exists (select 1 from public.property_cadastre_reviews r where r.property_id = new.id) then
      new.features := new.features || '{"cadastral_verification":"confirmed"}'::jsonb;
    end if;
  end if;
  return new;
end;
$$;

create trigger validate_property_identity
before insert or update on public.properties
for each row execute function public.validate_property_identity();

create function public.sync_submission_identity()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  point jsonb;
  cadastral_number text;
begin
  if new.status = 'pending' and not public.is_supported_listing_district(new.payload->>'district') then
    raise exception 'Выберите район объекта из списка.';
  end if;
  if tg_op = 'UPDATE' and old.status = 'pending' and new.status = 'published' then
    point := public.listing_map_point(new.payload->'location');
    cadastral_number := nullif(trim(new.payload->>'cadastral_number'), '');
    if length(cadastral_number) > 48 then cadastral_number := null; end if;
    if point is not null or cadastral_number is not null then
      update public.properties p set features =
        coalesce(p.features, '{}'::jsonb) || jsonb_strip_nulls(jsonb_build_object(
          'location', coalesce(public.listing_map_point(p.features->'location'), point),
          'cadastral_number', coalesce(nullif(trim(p.features->>'cadastral_number'), ''), cadastral_number)
        )) where p.id = new.published_property_id;
    end if;
  end if;
  return new;
end;
$$;

create trigger sync_submission_identity
before insert or update on public.property_submissions
for each row execute function public.sync_submission_identity();

create function public.review_property_cadastre(
  property_id uuid, expected_number text, expected_address text, official_number text, source_name text
) returns void language plpgsql security definer set search_path = '' as $$
declare
  item public.properties;
  cadastral_number text;
  normalized_number text;
begin
  if auth.uid() is null or coalesce(auth.jwt()->'app_metadata'->>'aga_moderator', '') <> 'true' then
    raise exception 'Сверку подтверждает модератор.';
  end if;
  select * into item from public.properties p where p.id = property_id for update;
  cadastral_number := trim(item.features->>'cadastral_number');
  if item.id is null or cadastral_number is distinct from trim(expected_number)
    or trim(item.address) is distinct from trim(expected_address) then
    raise exception 'Объект изменился. Откройте его заново.';
  end if;

  if official_number is null and source_name is null then
    delete from public.property_cadastre_reviews r where r.property_id = item.id;
  else
    normalized_number := regexp_replace(cadastral_number, '[[:space:]]', '', 'g');
    if coalesce(source_name, '') not in ('registry', 'extract')
      or coalesce(normalized_number, '') !~ '^[0-9]+([:-][0-9]+)+$'
      or length(normalized_number) > 48
      or normalized_number is distinct from regexp_replace(official_number, '[[:space:]]', '', 'g')
      or coalesce(trim(item.address), '') = '' then
      raise exception 'Проверьте совпадение кадастрового номера и выберите источник для этого типа недвижимости.';
    end if;
    delete from public.property_cadastre_reviews r where r.property_id = item.id;
    insert into public.property_cadastre_reviews(property_id, identity, source_name, checked_by)
      values (item.id, public.cadastre_identity(item), source_name, auth.uid());
  end if;

  update public.properties p set features = p.features where p.id = item.id;
end;
$$;
revoke all on function public.review_property_cadastre(uuid,text,text,text,text) from public, anon;
grant execute on function public.review_property_cadastre(uuid,text,text,text,text) to authenticated;

commit;
