begin;

-- Журнал: обновления, сбои и ежедневное число подписчиков канала. Читают и пишут только модераторы.
create table public.system_journal (
  id bigint generated always as identity primary key,
  event_key text not null unique check (char_length(event_key) between 3 and 200),
  happened_at timestamptz not null default now(),
  source text not null check (source in ('bot', 'site', 'channel')),
  kind text not null check (kind in ('update', 'crash', 'problem', 'recovered', 'snapshot')),
  author text not null default '' check (char_length(author) <= 80),
  title text not null check (char_length(title) between 1 and 300),
  details jsonb not null default '{}'::jsonb check (octet_length(details::text) <= 8000)
);

create index system_journal_recent on public.system_journal (kind, happened_at desc);

alter table public.system_journal enable row level security;
revoke all on public.system_journal from public, anon, authenticated;
grant select on public.system_journal to authenticated;

create policy moderators_read_system_journal on public.system_journal for select to authenticated
  using ((select auth.jwt() -> 'app_metadata' -> 'aga_moderator') = 'true'::jsonb);

-- Повтор той же записи не создаёт дубль; снимок канала за день обновляется.
create function public.log_system_event(
  event_key text, source text, kind text, title text,
  author text default '', details jsonb default '{}'::jsonb, happened_at timestamptz default now()
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (auth.jwt() -> 'app_metadata' -> 'aga_moderator') is distinct from 'true'::jsonb then
    raise exception 'Moderator access required' using errcode = '42501';
  end if;
  insert into public.system_journal as j (event_key, source, kind, title, author, details, happened_at)
  values (log_system_event.event_key, log_system_event.source, log_system_event.kind, left(btrim(log_system_event.title), 300),
          left(btrim(coalesce(log_system_event.author, '')), 80), coalesce(log_system_event.details, '{}'::jsonb),
          least(coalesce(log_system_event.happened_at, now()), now()))
  on conflict on constraint system_journal_event_key_key do update
    set details = excluded.details, happened_at = excluded.happened_at, title = excluded.title
    where j.kind = 'snapshot' and excluded.kind = 'snapshot';
end;
$$;

revoke execute on function public.log_system_event(text, text, text, text, text, jsonb, timestamptz) from public, anon, authenticated;
grant execute on function public.log_system_event(text, text, text, text, text, jsonb, timestamptz) to authenticated;

commit;
