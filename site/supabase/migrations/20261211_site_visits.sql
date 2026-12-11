create table if not exists public.site_visits (
  session_id uuid primary key,
  started_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  entry_path text not null check (length(entry_path) between 1 and 500),
  current_path text not null check (length(current_path) between 1 and 500),
  referrer_host text check (referrer_host is null or length(referrer_host) <= 255),
  page_views integer not null default 1 check (page_views >= 1)
);

create index if not exists site_visits_started_at_idx
  on public.site_visits (started_at desc);

alter table public.site_visits enable row level security;
revoke all on public.site_visits from anon, authenticated;
grant select on public.site_visits to authenticated;

create policy "Moderators can read site visits" on public.site_visits
  for select to authenticated
  using ((auth.jwt()->'app_metadata'->'aga_moderator') = 'true'::jsonb);

create or replace function public.record_site_visit(
  p_session_id uuid,
  p_path text,
  p_is_page_view boolean default false,
  p_referrer_host text default null
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_session_id is null or p_path is null
    or length(p_path) > 500 or left(p_path, 1) <> '/' then
    raise exception 'Invalid visit data';
  end if;

  insert into public.site_visits (
    session_id, started_at, last_seen_at, duration_seconds,
    entry_path, current_path, referrer_host, page_views
  ) values (
    p_session_id, now(), now(), 0,
    p_path, p_path, nullif(left(coalesce(p_referrer_host, ''), 255), ''), 1
  )
  on conflict (session_id) do update set
    duration_seconds = public.site_visits.duration_seconds + least(
      30,
      greatest(0, floor(extract(epoch from (now() - public.site_visits.last_seen_at)))::integer)
    ),
    last_seen_at = now(),
    current_path = excluded.current_path,
    page_views = public.site_visits.page_views + case when coalesce(p_is_page_view, false) then 1 else 0 end;
end;
$$;

revoke all on function public.record_site_visit(uuid, text, boolean, text) from public;
grant execute on function public.record_site_visit(uuid, text, boolean, text) to anon, authenticated;

create or replace function public.get_site_visit_stats()
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  with totals as (
    select
      count(*)::integer as total,
      count(*) filter (where started_at >=
        (date_trunc('day', now() at time zone 'Asia/Tashkent') at time zone 'Asia/Tashkent'))::integer as today,
      count(*) filter (where started_at >= now() - interval '7 days')::integer as last_7_days,
      coalesce(round(avg(duration_seconds)), 0)::integer as average_duration_seconds
    from public.site_visits
  ), recent as (
    select coalesce(jsonb_agg(to_jsonb(v) order by v.started_at desc), '[]'::jsonb) as entries
    from (
      select session_id, started_at, last_seen_at, duration_seconds,
        entry_path, current_path, referrer_host, page_views
      from public.site_visits
      order by started_at desc
      limit 200
    ) v
  )
  select jsonb_build_object(
    'total', totals.total,
    'today', totals.today,
    'last_7_days', totals.last_7_days,
    'average_duration_seconds', totals.average_duration_seconds,
    'recent', recent.entries
  )
  from totals cross join recent;
$$;

revoke all on function public.get_site_visit_stats() from public;
grant execute on function public.get_site_visit_stats() to authenticated;
