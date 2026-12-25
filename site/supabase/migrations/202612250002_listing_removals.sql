begin;

-- Журнал удалённых объявлений и ответы мини-опроса. Читают только модераторы.
create table public.listing_removals (
  id bigint generated always as identity primary key,
  target_id text not null,
  source text not null check (source in ('site', 'owner')),
  title text not null default '',
  category text not null default '',
  deal_type text not null default '',
  listed_at timestamptz,
  removed_at timestamptz not null default now(),
  reason text not null default '' check (reason in ('', 'aga', 'self', 'not_selling', 'mistake', 'unhappy')),
  issues text[] not null default '{}' check (issues <@ array['service', 'slow', 'site', 'calls', 'terms']),
  comment text not null default '' check (char_length(comment) <= 500)
);

create index listing_removals_date on public.listing_removals (removed_at);
create unique index listing_removals_owner_once on public.listing_removals (target_id) where source = 'owner';

alter table public.listing_removals enable row level security;
revoke all on public.listing_removals from public, anon, authenticated;

-- Любое удаление объявления попадает в журнал, кто бы его ни удалил.
create function public.log_listing_removal()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.listing_removals (target_id, source, title, category, deal_type, listed_at)
  values (old.id::text, 'site', coalesce(old.title, ''), coalesce(old.category, ''), coalesce(old.deal_type, ''),
    coalesce(old.published_at, old.created_at));
  return old;
end;
$$;
revoke execute on function public.log_listing_removal() from public, anon, authenticated;
create trigger log_listing_removal before delete on public.properties
  for each row execute function public.log_listing_removal();

create function public.submit_removal_survey(target text, answer_reason text, answer_issues text[], answer_comment text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  note text := left(btrim(coalesce(answer_comment, '')), 500);
begin
  if (select auth.jwt() -> 'app_metadata' -> 'aga_moderator') = 'true'::jsonb then
    update public.listing_removals r
      set reason = coalesce(answer_reason, ''), issues = coalesce(answer_issues, '{}'), comment = note
      where r.id = (select max(l.id) from public.listing_removals l where l.target_id = target and l.source = 'site');
    if found then return; end if;
  end if;
  -- Владелец отвечает только за своё объявление, уже убранное в архив.
  insert into public.listing_removals (target_id, source, title, listed_at, reason, issues, comment)
  select s.id::text, 'owner', left(coalesce(s.payload ->> 'title', ''), 200), s.created_at,
    coalesce(answer_reason, ''), coalesce(answer_issues, '{}'), note
  from public.property_submissions s
  where s.id::text = target and s.owner_id = (select auth.uid()) and s.status = 'archived'
  on conflict (target_id) where source = 'owner' do nothing;
end;
$$;
revoke execute on function public.submit_removal_survey(text, text, text[], text) from public, anon, authenticated;
grant execute on function public.submit_removal_survey(text, text, text[], text) to authenticated;

create function public.get_listing_stats()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if (select auth.jwt() -> 'app_metadata' -> 'aga_moderator') is distinct from 'true'::jsonb then
    raise exception using message = 'forbidden';
  end if;
  return (
    with active as (
      select coalesce(p.deal_type, '') as deal_type from public.properties p where p.is_published
    ),
    gone as (select * from public.listing_removals where source = 'site'),
    added as (
      select p.created_at as at from public.properties p
      union all select g.listed_at from gone g where g.listed_at is not null
    ),
    days as (
      select d::date as day from generate_series(
        (now() at time zone 'Asia/Tashkent')::date - 29, (now() at time zone 'Asia/Tashkent')::date, interval '1 day') d
    ),
    months as (
      select (date_trunc('month', now() at time zone 'Asia/Tashkent') - make_interval(months => n))::date as month
      from generate_series(0, 11) n
    )
    select jsonb_build_object(
      'active', (select count(*) from active),
      'sale', (select count(*) from active where deal_type <> 'rent'),
      'rent', (select count(*) from active where deal_type = 'rent'),
      'hidden', (select count(*) from public.properties p where not p.is_published),
      'removed', (select count(*) from gone),
      'life_days', (select round(avg(extract(epoch from removed_at - listed_at) / 86400)::numeric, 1) from gone where listed_at is not null),
      'days', (select jsonb_agg(jsonb_build_object('date', d.day,
          'added', (select count(*) from added a where (a.at at time zone 'Asia/Tashkent')::date = d.day),
          'removed', (select count(*) from gone g where (g.removed_at at time zone 'Asia/Tashkent')::date = d.day)) order by d.day desc) from days d),
      'months', (select jsonb_agg(jsonb_build_object('date', m.month,
          'added', (select count(*) from added a where date_trunc('month', a.at at time zone 'Asia/Tashkent')::date = m.month),
          'removed', (select count(*) from gone g where date_trunc('month', g.removed_at at time zone 'Asia/Tashkent')::date = m.month)) order by m.month desc) from months m),
      'reasons', (select coalesce(jsonb_object_agg(t.reason, t.total), '{}') from (
          select reason, count(*) as total from public.listing_removals where reason <> '' group by reason) t),
      'issues', (select coalesce(jsonb_object_agg(t.issue, t.total), '{}') from (
          select u.issue, count(*) as total from public.listing_removals r, unnest(r.issues) as u(issue) group by u.issue) t),
      'comments', (select coalesce(jsonb_agg(jsonb_build_object('title', c.title, 'comment', c.comment, 'at', c.removed_at) order by c.removed_at desc), '[]') from (
          select title, comment, removed_at from public.listing_removals where comment <> '' order by removed_at desc limit 20) c)
    )
  );
end;
$$;
revoke execute on function public.get_listing_stats() from public, anon, authenticated;
grant execute on function public.get_listing_stats() to authenticated;

commit;
