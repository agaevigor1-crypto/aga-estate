-- Give automatic submissions a decision and keep old pending records out of duplicate checks.
begin;

create or replace function public.save_property_submission_checked(
  listing_id uuid, expected_revision integer, fields jsonb, photos text[], action text
) returns public.property_submissions
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  item public.property_submissions;
  next_status text := 'draft';
  reason text;
  flag text;
  listing_text text;
  serial_key bigint;
begin
  if uid is null or not exists (select 1 from auth.users u where u.id = uid and (u.email_confirmed_at is not null or u.phone_confirmed_at is not null))
     or listing_id is null or expected_revision is null or expected_revision < 0
     or action is null or action not in ('save','submit','archive') then
    raise exception 'Недопустимое действие.';
  end if;
  select * into item from public.property_submissions
    where id = listing_id and owner_id = uid for update;
  if found then
    if item.revision <> expected_revision or item.status not in ('draft','rejected','pending') then
      raise exception 'Объявление изменилось. Обновите кабинет.';
    end if;
  elsif expected_revision <> 0 or action = 'archive' then
    raise exception 'Объявление недоступно.';
  end if;
  if action = 'archive' then
    update public.property_submissions set status = 'archived', revision = revision + 1, updated_at = now()
      where id = listing_id and owner_id = uid returning * into item;
    return item;
  end if;
  if jsonb_typeof(fields) is distinct from 'object' or octet_length(fields::text) > 20000 or
     photos is null or cardinality(photos) > 20 or
     (select count(distinct p) from unnest(photos) p) <> cardinality(photos) or exists (
       select 1 from unnest(photos) p where
         p not like (uid::text || '/' || listing_id::text || '/%') or not exists (
           select 1 from storage.objects o where o.bucket_id = 'property-submission-photos' and o.name = p
         )
     ) then
    raise exception 'Проверьте данные и фотографии.';
  end if;

  if action = 'submit' then
    listing_text := lower(coalesce(fields->>'title','') || ' ' || coalesce(fields->>'description',''));
    if length(trim(coalesce(fields->>'title',''))) not between 8 and 120 or
       length(trim(coalesce(fields->>'description',''))) not between 30 and 3000 or
       coalesce(fields->>'category','') not in ('sale','rent','newbuild','houses') or
       length(trim(coalesce(fields->>'district',''))) = 0 or
       coalesce(fields->>'phone','') !~ '^[+]?[0-9() -]{9,20}$' then
      reason := 'Укажите категорию, район, телефон, заголовок и описание объекта.';
    elsif cardinality(photos) = 0 then
      reason := 'Добавьте хотя бы одну фотографию.';
    elsif coalesce(fields->>'price','') !~ '^[0-9]{1,12}([.][0-9]{1,2})?$' or
          coalesce(fields->>'area','') !~ '^[0-9]{1,8}([.][0-9]{1,2})?$' or
          coalesce(fields->>'floor','') !~ '^[0-9]{1,3}$' or
          coalesce(fields->>'totalFloors','') !~ '^[0-9]{1,3}$' then
      reason := 'Укажите цену, площадь, этаж и этажность числами.';
    elsif (fields->>'price')::numeric <= 0 or (fields->>'area')::numeric <= 0 or
          (fields->>'totalFloors')::integer < 1 or
          (fields->>'floor')::integer > (fields->>'totalFloors')::integer then
      reason := 'Цена и площадь должны быть больше нуля, а этаж не может превышать этажность.';
    elsif listing_text ~ '(^|[^а-яёa-z0-9_])(бля(д[а-яё]*)?|мудак[а-яё]*|хуй[а-яё]*|пизд[а-яё]*)([^а-яёa-z0-9_]|$)' then
      reason := 'В тексте найдена недопустимая лексика. Исправьте её и отправьте объявление повторно.';
    elsif listing_text ~ '(казино|пассивный доход|заработок без вложений|ставки на спорт|онлайн казино)' then
      reason := 'Текст содержит признаки спама. Оставьте сведения об объекте недвижимости.';
    elsif listing_text ~ '(^|[^а-яё])(продам|продаю|продаётся|продается)[[:space:]]+(автомобиль|смартфон|ноутбук)([^а-яё]|$)' then
      reason := 'Объявление не относится к недвижимости.';
    else
      if listing_text !~ '(квартир|новостро|недвижим|дом|участ|помещен|комнат|аренд|офис|xonadon|kvartira|ijara|hovli|qavat|uy)' then
        flag := 'Проверьте тематику: в тексте не найдены признаки объявления о недвижимости.';
      end if;
      if listing_text ~ 'https?://.*https?://' then
        flag := concat_ws(' ', flag, 'Несколько внешних ссылок: проверьте на спам.');
      end if;
      serial_key := hashtextextended(lower(trim(fields->>'title')) || ':' || trim(fields->>'price'), 0);
      perform pg_advisory_xact_lock(serial_key);
      if exists (select 1 from public.property_submissions s
        where s.id <> listing_id and s.status = 'published' and
          lower(trim(s.payload->>'title')) = lower(trim(fields->>'title')) and
          trim(s.payload->>'price') = trim(fields->>'price') and
          lower(trim(s.payload->>'district')) = lower(trim(fields->>'district'))) then
        flag := concat_ws(' ', flag, 'Возможный дубль по заголовку, району и цене.');
      end if;
    end if;
    next_status := case when reason is null then 'pending' else 'rejected' end;
  end if;

  if item.id is null then
    insert into public.property_submissions(id,owner_id,status,payload,photo_paths,moderation_note,review_flag)
    values (listing_id,uid,next_status,fields,photos,reason,flag) returning * into item;
  else
    update public.property_submissions set status = next_status, payload = fields, photo_paths = photos,
      moderation_note = reason, review_flag = flag, revision = revision + 1, updated_at = now()
    where id = listing_id and owner_id = uid returning * into item;
  end if;
  return item;
end;
$$;

revoke all on function public.save_property_submission_checked(uuid,integer,jsonb,text[],text)
  from public, anon, authenticated;

create or replace function public.save_property_submission(
  listing_id uuid, expected_revision integer, fields jsonb, photos text[], action text
) returns public.property_submissions
language plpgsql security definer set search_path = '' as $$
declare
  item public.property_submissions;
  public_id uuid;
begin
  item := public.save_property_submission_checked(listing_id, expected_revision, fields, photos, action);
  if action <> 'submit' or item.status <> 'pending' then
    return item;
  end if;

  if item.review_flag is not null then
    update public.property_submissions
      set status = 'rejected', moderation_note = item.review_flag
      where id = item.id returning * into item;
    return item;
  end if;

  if coalesce((select manual_review from public.guest_listing_moderation for share), true) then
    update public.property_submissions
      set moderation_note = 'Включена ручная проверка. Объявление ожидает решения модератора.'
      where id = item.id returning * into item;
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

-- When automatic review resumes, make unresolved older submissions actionable.
-- Preserve the link and state of any listing already published in the catalog.
create function public.resolve_legacy_guest_reviews()
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.property_submissions s
    set status = 'published', moderation_note = null, review_flag = null,
        revision = revision + 1, updated_at = now()
    where s.status = 'pending' and exists (
      select 1 from public.properties p where p.id = s.published_property_id and p.is_published
    );

  update public.property_submissions
    set status = 'rejected',
        moderation_note = 'Предыдущая проверка не завершилась. Откройте объявление и отправьте его повторно.',
        review_flag = null, revision = revision + 1, updated_at = now()
    where status = 'pending';
end;
$$;
revoke all on function public.resolve_legacy_guest_reviews() from public, anon, authenticated;

create or replace function public.guest_listing_review_mode(new_mode boolean default null)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if (auth.jwt()->'app_metadata'->'aga_moderator') is distinct from 'true'::jsonb then
    raise exception 'Moderator access required' using errcode = '42501';
  end if;
  if new_mode is not null then
    update public.guest_listing_moderation set manual_review = new_mode;
    if not new_mode then
      perform public.resolve_legacy_guest_reviews();
    end if;
  end if;
  return (select manual_review from public.guest_listing_moderation);
end;
$$;

select public.resolve_legacy_guest_reviews()
  where not coalesce((select manual_review from public.guest_listing_moderation), true);

commit;
