begin;

-- Анкеты «Работа» и предложения с сайта. Читают только модераторы, пишут гости через функцию.
create table public.site_messages (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('job', 'suggestion')),
  name text not null default '' check (char_length(name) <= 80),
  phone text not null default '' check (phone = '' or phone ~ '^\+[1-9][0-9]{7,14}$'),
  body text not null default '' check (char_length(body) <= 1000),
  status text not null default 'new' check (status in ('new', 'sent', 'done')),
  created_at timestamptz not null default now()
);

create index site_messages_queue on public.site_messages (created_at) where status = 'new';

alter table public.site_messages enable row level security;
revoke all on public.site_messages from public, anon, authenticated;
grant select, update (status) on public.site_messages to authenticated;

create policy moderators_read_site_messages on public.site_messages for select to authenticated
  using ((select auth.jwt() -> 'app_metadata' -> 'aga_moderator') = 'true'::jsonb);
create policy moderators_update_site_messages on public.site_messages for update to authenticated
  using ((select auth.jwt() -> 'app_metadata' -> 'aga_moderator') = 'true'::jsonb)
  with check ((select auth.jwt() -> 'app_metadata' -> 'aga_moderator') = 'true'::jsonb);

create function public.submit_site_message(message_kind text, sender_name text, sender_phone text, message_body text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  cleaned_name text := btrim(coalesce(sender_name, ''));
  cleaned_phone text := btrim(coalesce(sender_phone, ''));
  cleaned_body text := btrim(coalesce(message_body, ''));
begin
  if message_kind is null or message_kind not in ('job', 'suggestion')
     or char_length(cleaned_name) > 80 or char_length(cleaned_body) > 1000
     or (cleaned_phone <> '' and cleaned_phone !~ '^\+[1-9][0-9]{7,14}$') then
    raise exception using message = 'message_invalid';
  end if;
  if (message_kind = 'job' and (char_length(cleaned_name) < 2 or cleaned_phone = ''))
     or (message_kind = 'suggestion' and char_length(cleaned_body) < 3) then
    raise exception using message = 'message_invalid';
  end if;
  -- Одна очередь на все отправки, чтобы ограничения нельзя было обойти параллельными запросами.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('site_messages', 0));
  if (select count(*) from public.site_messages m where m.created_at > now() - interval '1 hour') >= 40
     or (cleaned_phone <> '' and (
       select count(*) from public.site_messages m
       where m.phone = cleaned_phone and m.kind = message_kind and m.created_at > now() - interval '1 day') >= 3) then
    raise exception using message = 'message_rate_limit';
  end if;
  insert into public.site_messages (kind, name, phone, body)
  values (message_kind, cleaned_name, cleaned_phone, cleaned_body);
end;
$$;

revoke execute on function public.submit_site_message(text, text, text, text) from public, anon, authenticated;
grant execute on function public.submit_site_message(text, text, text, text) to anon, authenticated;

commit;
