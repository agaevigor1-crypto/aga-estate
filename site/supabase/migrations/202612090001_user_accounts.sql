-- Review before applying. Supports clean installs and the 20261208 account schema.
begin;

create table if not exists public.property_submissions (
  id uuid primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'draft'
    check (status in ('draft','pending','published','rejected','archived')),
  payload jsonb not null default '{}',
  photo_paths text[] not null default '{}',
  moderation_note text,
  review_flag text,
  published_property_id uuid unique references public.properties(id) on delete set null,
  revision integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.property_favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  property_id uuid not null references public.properties(id) on delete cascade,
  primary key (user_id, property_id)
);
-- Upgrade the known preliminary schema without recreating its tables.
drop trigger if exists validate_property_submission_before_insert on public.property_submissions;
alter table public.property_submissions
  add column if not exists photo_paths text[] not null default '{}',
  add column if not exists review_flag text,
  add column if not exists published_property_id uuid unique references public.properties(id) on delete set null,
  add column if not exists revision integer not null default 1,
  add column if not exists updated_at timestamptz not null default now();
alter table public.property_submissions drop constraint if exists property_submissions_status_check;
update public.property_submissions set status = 'pending',
  review_flag = concat_ws(' ', nullif(review_flag,''), 'Ранее одобрено. Проверьте связанную карточку в каталоге.')
where status = 'approved';
alter table public.property_submissions
  alter column status set default 'draft',
  add constraint property_submissions_status_check
    check (status in ('draft','pending','published','rejected','archived')),
  drop constraint if exists property_submissions_published_link;
alter table public.property_submissions add constraint property_submissions_published_link
  check (status <> 'published' or published_property_id is not null);

create index property_submissions_by_owner on public.property_submissions(owner_id, updated_at desc);
create index property_submissions_review on public.property_submissions(created_at) where status = 'pending';

alter table public.property_submissions enable row level security;
alter table public.property_favorites enable row level security;
revoke all on public.property_submissions, public.property_favorites from public, anon, authenticated;
grant select on public.property_submissions to authenticated;
grant select, insert, delete on public.property_favorites to authenticated;

drop policy if exists "Users read own favorites" on public.property_favorites;
drop policy if exists "Users add own favorites" on public.property_favorites;
drop policy if exists "Users remove own favorites" on public.property_favorites;
drop policy if exists "Users read own submissions" on public.property_submissions;
drop policy if exists "Users submit own listings" on public.property_submissions;

-- The moderator flag is assigned by the operator in trusted app_metadata.
create policy submission_owner_read on public.property_submissions for select to authenticated
using (owner_id = (select auth.uid()) or
  (select auth.jwt()->'app_metadata'->>'aga_moderator') = 'true');

create policy favorite_owner_read on public.property_favorites for select to authenticated
using (user_id = (select auth.uid()));
create policy favorite_owner_delete on public.property_favorites for delete to authenticated
using (user_id = (select auth.uid()));
create policy favorite_owner_insert on public.property_favorites for insert to authenticated
with check (user_id = (select auth.uid()) and exists (
  select 1 from public.properties p where p.id = property_id and p.is_published
));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('property-submission-photos','property-submission-photos',false,10485760,
        array['image/jpeg','image/png','image/webp']);

create policy submission_photo_read on storage.objects for select to authenticated
using (bucket_id = 'property-submission-photos' and (
  (storage.foldername(name))[1] = (select auth.uid())::text or
  (select auth.jwt()->'app_metadata'->>'aga_moderator') = 'true'
));
create policy submission_photo_create on storage.objects for insert to authenticated
with check (bucket_id = 'property-submission-photos' and
  (storage.foldername(name))[1] = (select auth.uid())::text and
  name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$');

-- Existing broadly permissive Storage policies must not expose this private bucket.
create policy submission_photo_restrict_read on storage.objects as restrictive for select to public
using (bucket_id <> 'property-submission-photos' or (
  (storage.foldername(name))[1] = (select auth.uid())::text or
  (select auth.jwt()->'app_metadata'->>'aga_moderator') = 'true'
));
create policy submission_photo_restrict_create on storage.objects as restrictive for insert to public
with check (bucket_id <> 'property-submission-photos' or (
  (storage.foldername(name))[1] = (select auth.uid())::text and
  name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$'
));
create policy submission_photo_restrict_update on storage.objects as restrictive for update to public
using (bucket_id <> 'property-submission-photos') with check (bucket_id <> 'property-submission-photos');
create policy submission_photo_restrict_delete on storage.objects as restrictive for delete to public
using (bucket_id <> 'property-submission-photos');

create function public.archive_unlinked_submission() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.published_property_id is not null and new.published_property_id is null and old.status = 'published' then
    new.status := 'archived';
    new.revision := old.revision + 1;
    new.updated_at := now();
  end if;
  return new;
end;
$$;
create trigger submission_unlinked before update of published_property_id on public.property_submissions
for each row execute function public.archive_unlinked_submission();

create function public.save_property_submission(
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
  if uid is null or not exists (select 1 from auth.users u where u.id = uid and u.email_confirmed_at is not null)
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

create function public.review_property_submission(
  listing_id uuid, expected_revision integer, decision text, note text, public_id uuid
) returns public.property_submissions
language plpgsql security definer set search_path = '' as $$
declare item public.property_submissions;
begin
  if auth.uid() is null or coalesce(auth.jwt()->'app_metadata'->>'aga_moderator','') <> 'true' then
    raise exception 'Кабинет модерации недоступен.';
  end if;
  if decision = 'published' then
    if not exists(select 1 from public.properties p where p.id = public_id and p.is_published) then
      raise exception 'Сначала опубликуйте карточку в действующей админке.';
    end if;
  elsif decision is distinct from 'rejected' or
        length(trim(coalesce(note,''))) not between 4 and 1000 then
    raise exception 'Укажите причину отклонения.';
  end if;
  update public.property_submissions set status = decision,
    moderation_note = case when decision = 'rejected' then trim(note) end,
    published_property_id = case when decision = 'published' then public_id end,
    revision = revision + 1, updated_at = now()
    where id = listing_id and revision = expected_revision and status = 'pending'
    returning * into item;
  if not found then raise exception 'Заявка уже изменена.'; end if;
  return item;
end;
$$;
revoke all on function public.review_property_submission(uuid,integer,text,text,uuid) from public;
grant execute on function public.review_property_submission(uuid,integer,text,text,uuid) to authenticated;
commit;
