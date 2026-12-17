begin;

create table public.partner_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  kind text not null check (kind in ('agent', 'agency')),
  display_name text not null check (char_length(display_name) between 2 and 120),
  agency_name text not null default '' check (char_length(agency_name) <= 160),
  phone text not null check (phone ~ '^\+[1-9][0-9]{8,14}$'),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  review_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.partner_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.partner_profiles(user_id) on delete cascade,
  program text not null check (program in ('joint_sale', 'client_search')),
  property_id uuid references public.properties(id) on delete set null,
  details jsonb not null,
  status text not null default 'new' check (status in ('new', 'review', 'accepted', 'closed', 'rejected')),
  response text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index partner_requests_owner on public.partner_requests(user_id, created_at desc);
create index partner_requests_review on public.partner_requests(status, created_at desc);

create function public.partner_can_manage() returns boolean
language sql stable set search_path = '' as $$
  select auth.uid() is not null and coalesce(auth.jwt()->'app_metadata'->>'aga_moderator', '') = 'true'
$$;
revoke all on function public.partner_can_manage() from public;
grant execute on function public.partner_can_manage() to authenticated;

alter table public.partner_profiles enable row level security;
alter table public.partner_requests enable row level security;
revoke all on public.partner_profiles, public.partner_requests from public, anon, authenticated;
grant select on public.partner_profiles, public.partner_requests to authenticated;
create policy partner_profile_read on public.partner_profiles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.partner_can_manage()));
create policy partner_request_read on public.partner_requests for select to authenticated
  using (user_id = (select auth.uid()) or (select public.partner_can_manage()));

create function public.partner_apply(
  partner_kind text, partner_name text, agency text, contact_phone text
) returns public.partner_profiles
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  item public.partner_profiles;
  normalized_phone text := regexp_replace(coalesce(contact_phone, ''), '[^0-9+]', '', 'g');
begin
  if uid is null or not exists (
    select 1 from auth.users u where u.id = uid
      and (u.email_confirmed_at is not null or u.phone_confirmed_at is not null)
  ) then raise exception 'Подтвердите вход в кабинет.'; end if;
  if partner_kind is null or partner_kind not in ('agent', 'agency')
    or char_length(trim(coalesce(partner_name, ''))) not between 2 and 120
    or char_length(trim(coalesce(agency, ''))) > 160
    or (partner_kind = 'agency' and char_length(trim(coalesce(agency, ''))) < 2)
    or normalized_phone !~ '^\+[1-9][0-9]{8,14}$'
  then raise exception 'Проверьте имя, агентство и телефон.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));
  select * into item from public.partner_profiles where user_id = uid;
  if found and item.status = 'approved' then raise exception 'Профиль уже подтверждён.'; end if;
  insert into public.partner_profiles(user_id, kind, display_name, agency_name, phone)
  values (uid, partner_kind, trim(partner_name), trim(coalesce(agency, '')), normalized_phone)
  on conflict (user_id) do update set kind = excluded.kind, display_name = excluded.display_name,
    agency_name = excluded.agency_name, phone = excluded.phone, status = 'pending',
    review_note = '', updated_at = now()
  returning * into item;
  return item;
end;
$$;

create function public.partner_submit(program_type text, listing_id uuid, input_details jsonb)
returns public.partner_requests
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  item public.partner_requests;
  clean_details jsonb;
begin
  if uid is null or not exists (
    select 1 from public.partner_profiles p where p.user_id = uid and p.status = 'approved'
  ) then raise exception 'Сначала подтвердите партнёрский профиль.'; end if;
  if jsonb_typeof(input_details) is distinct from 'object' or octet_length(input_details::text) > 6000 then
    raise exception 'Проверьте данные заявки.';
  end if;
  if program_type = 'joint_sale' then
    if listing_id is null or not exists (
      select 1 from public.properties p where p.id = listing_id and p.is_published
        and coalesce(p.deal_type, 'sale') = 'sale'
    ) or char_length(trim(coalesce(input_details->>'terms', ''))) not between 10 and 2000 then
      raise exception 'Выберите объект и опишите условия сотрудничества.';
    end if;
    clean_details := jsonb_build_object('terms', trim(input_details->>'terms'));
  elsif program_type = 'client_search' then
    if listing_id is not null
      or char_length(trim(coalesce(input_details->>'district', ''))) not between 2 and 120
      or coalesce(input_details->>'budget', '') !~ '^[0-9]{1,12}([.][0-9]{1,2})?$'
      or coalesce(input_details->>'currency', '') not in ('USD', 'UZS')
      or char_length(trim(coalesce(input_details->>'requirements', ''))) not between 10 and 2000
    then raise exception 'Проверьте район, бюджет и пожелания.'; end if;
    if (input_details->>'budget')::numeric <= 0 then raise exception 'Бюджет должен быть больше нуля.'; end if;
    clean_details := jsonb_build_object('district', trim(input_details->>'district'),
      'budget', input_details->>'budget', 'currency', input_details->>'currency',
      'requirements', trim(input_details->>'requirements'));
  else raise exception 'Неизвестная программа.';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 1));
  if (select count(*) from public.partner_requests r
      where r.user_id = uid and r.status in ('new', 'review', 'accepted')) >= 30 then
    raise exception 'Слишком много открытых заявок. Обратитесь к менеджеру.';
  end if;
  insert into public.partner_requests(user_id, program, property_id, details)
    values (uid, program_type, listing_id, clean_details) returning * into item;
  return item;
end;
$$;

create function public.partner_review_profile(partner_id uuid, decision text, note text)
returns public.partner_profiles
language plpgsql security definer set search_path = '' as $$
declare item public.partner_profiles;
begin
  if not public.partner_can_manage() then raise exception 'Доступ запрещён.'; end if;
  if decision is null or decision not in ('approved', 'rejected')
    or char_length(trim(coalesce(note, ''))) > 1000
    or (decision = 'rejected' and char_length(trim(coalesce(note, ''))) < 4)
  then raise exception 'Укажите решение и причину при отказе.'; end if;
  update public.partner_profiles set status = decision, review_note = trim(coalesce(note, '')), updated_at = now()
    where user_id = partner_id and status = 'pending' returning * into item;
  if not found then raise exception 'Профиль уже изменён. Обновите список.'; end if;
  return item;
end;
$$;

create function public.partner_update_request(request_id uuid, next_status text, note text)
returns public.partner_requests
language plpgsql security definer set search_path = '' as $$
declare item public.partner_requests;
begin
  if not public.partner_can_manage() then raise exception 'Доступ запрещён.'; end if;
  if next_status is null or next_status not in ('review', 'accepted', 'closed', 'rejected')
    or char_length(trim(coalesce(note, ''))) not between 4 and 1000
  then raise exception 'Укажите статус и ответ партнёру.'; end if;
  update public.partner_requests set status = next_status, response = trim(note), updated_at = now()
    where id = request_id and status in ('new', 'review', 'accepted') returning * into item;
  if not found then raise exception 'Заявка уже закрыта или изменена.'; end if;
  return item;
end;
$$;

revoke all on function public.partner_apply(text,text,text,text) from public, anon;
revoke all on function public.partner_submit(text,uuid,jsonb) from public, anon;
revoke all on function public.partner_review_profile(uuid,text,text) from public, anon;
revoke all on function public.partner_update_request(uuid,text,text) from public, anon;
grant execute on function public.partner_apply(text,text,text,text) to authenticated;
grant execute on function public.partner_submit(text,uuid,jsonb) to authenticated;
grant execute on function public.partner_review_profile(uuid,text,text) to authenticated;
grant execute on function public.partner_update_request(uuid,text,text) to authenticated;
commit;
