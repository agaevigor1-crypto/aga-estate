-- Enables phone-confirmed Supabase Auth accounts to use the existing
-- owner-only listing and comment workflows. This migration is prepared only;
-- do not apply it until the Preview phone provider and Telegram hook are ready.
begin;

create or replace function public.save_property_submission(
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
  if uid is null or not exists (
       select 1 from auth.users u where u.id = uid
         and (u.email_confirmed_at is not null or u.phone_confirmed_at is not null)
     )
     or listing_id is null or expected_revision is null or expected_revision < 0
     or action is null or action not in ('save','submit','archive') then
    raise exception 'Недопустимое действие.';
  end if;
  select * into item from public.property_submissions
    where id = listing_id and owner_id = uid for update;
  if found then
    if item.revision <> expected_revision or item.status not in ('draft','rejected') then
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
        where s.id <> listing_id and s.status in ('pending','published') and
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
revoke all on function public.save_property_submission(uuid,integer,jsonb,text[],text) from public;
grant execute on function public.save_property_submission(uuid,integer,jsonb,text[],text) to authenticated;

create or replace function public.submit_property_comment(listing_id uuid, comment_body text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  author uuid := auth.uid();
  cleaned text := regexp_replace(comment_body, '^[[:space:]]+|[[:space:]]+$', '', 'g');
begin
  if author is null or not exists (
    select 1 from auth.users u where u.id = author
      and (u.email_confirmed_at is not null or u.phone_confirmed_at is not null)
  ) then
    raise exception using message = 'comment_login_required';
  end if;
  if cleaned is null or char_length(cleaned) not between 3 and 1000 then
    raise exception using message = 'comment_invalid_length';
  end if;
  if translate(lower(cleaned), 'ё', 'е') ~ '(^|[^а-яa-z])(бля(дь|ть)?|сука|мудак|мразь|дебил|идиот|пизд[а-я]*|хуй[а-я]*|еблан[а-я]*|нахуй|пошел ты|fuck[a-z]*|bitch[a-z]*)([^а-яa-z]|$)' then
    raise exception using message = 'comment_language';
  end if;
  if not exists (select 1 from public.properties p where p.id = listing_id and p.is_published) then
    raise exception using message = 'comment_unavailable';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(author::text, 642019));
  if exists (
    select 1 from public.property_comments c
    where c.author_id = author and c.created_at > now() - interval '20 seconds'
  ) then
    raise exception using message = 'comment_rate_limit';
  end if;
  insert into public.property_comments (property_id, author_id, body) values (listing_id, author, cleaned);
end;
$$;
revoke execute on function public.submit_property_comment(uuid, text) from public, anon, authenticated;
grant execute on function public.submit_property_comment(uuid, text) to authenticated;

commit;
