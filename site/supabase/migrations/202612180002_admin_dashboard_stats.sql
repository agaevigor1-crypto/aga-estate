-- Aggregate site visits for the administrator dashboard. No session identifiers are returned.
create or replace function public.get_admin_dashboard_stats(p_days integer default 7)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  local_today date := (now() at time zone 'Asia/Tashkent')::date;
  result jsonb;
begin
  if coalesce(auth.jwt()->'app_metadata'->'aga_moderator', 'false'::jsonb) <> 'true'::jsonb then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_days is null or p_days not in (7, 30, 90) then
    raise exception 'Unsupported reporting period' using errcode = '22023';
  end if;

  with visits as (
    select started_at, duration_seconds, page_views, entry_path, referrer_host
    from public.site_visits
    where started_at >= ((local_today - (p_days - 1))::timestamp at time zone 'Asia/Tashkent')
      and started_at < ((local_today + 1)::timestamp at time zone 'Asia/Tashkent')
  ), daily as (
    select d.day::date as day, count(v.started_at)::integer as sessions,
      coalesce(sum(v.page_views), 0)::bigint as page_views
    from generate_series((local_today - (p_days - 1))::timestamp, local_today::timestamp, interval '1 day') d(day)
    left join visits v on (v.started_at at time zone 'Asia/Tashkent')::date = d.day::date
    group by d.day
  ), sources as (
    select coalesce(nullif(referrer_host, ''), 'Прямой переход') as name, count(*)::integer as sessions
    from visits group by 1 order by count(*) desc, 1 limit 5
  ), pages as (
    select split_part(entry_path, '?', 1) as name, count(*)::integer as sessions
    from visits group by 1 order by count(*) desc, 1 limit 5
  )
  select jsonb_build_object(
    'sessions', count(*)::integer,
    'page_views', coalesce(sum(page_views), 0),
    'average_duration_seconds', coalesce(round(avg(duration_seconds)), 0)::integer,
    'daily', (select coalesce(jsonb_agg(to_jsonb(d) order by d.day), '[]'::jsonb) from daily d),
    'sources', (select coalesce(jsonb_agg(to_jsonb(s) order by s.sessions desc, s.name), '[]'::jsonb) from sources s),
    'pages', (select coalesce(jsonb_agg(to_jsonb(p) order by p.sessions desc, p.name), '[]'::jsonb) from pages p),
    'published_properties', (select count(*) from public.properties where is_published = true),
    'pending_submissions', (select count(*) from public.property_submissions where status = 'pending'),
    'rejected_submissions', (select count(*) from public.property_submissions where status = 'rejected')
  ) into result from visits;
  return result;
end;
$$;

revoke all on function public.get_admin_dashboard_stats(integer) from public, anon;
grant execute on function public.get_admin_dashboard_stats(integer) to authenticated;
