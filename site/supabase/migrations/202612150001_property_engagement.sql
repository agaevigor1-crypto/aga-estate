begin;

create table public.property_likes (
  property_id uuid not null references public.properties(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (property_id, user_id)
);
create table public.property_alert_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  property_id uuid references public.properties(id) on delete cascade,
  query text,
  filters jsonb,
  check ((property_id is not null and query is null and filters is null) or
         (property_id is null and query is not null and filters is not null)),
  unique (user_id, property_id),
  unique (user_id, query)
);
create index property_alert_subscriptions_property on public.property_alert_subscriptions (property_id);
create table public.property_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  property_id uuid not null references public.properties(id) on delete cascade,
  kind text not null check (kind in ('price', 'search')),
  title text not null,
  old_price numeric,
  new_price numeric,
  currency text,
  created_at timestamptz not null default now(),
  seen boolean not null default false
);
create index property_alerts_user_recent on public.property_alerts (user_id, created_at desc);
create unique index property_alerts_one_discovery on public.property_alerts (user_id, property_id) where kind = 'search';

alter table public.property_likes enable row level security;
alter table public.property_alert_subscriptions enable row level security;
alter table public.property_alerts enable row level security;
revoke all on public.property_likes, public.property_alert_subscriptions, public.property_alerts from public, anon, authenticated;
grant select, delete on public.property_alert_subscriptions to authenticated;
grant select, update(seen) on public.property_alerts to authenticated;
create policy subscriptions_owner on public.property_alert_subscriptions for select to authenticated using (user_id = (select auth.uid()));
create policy subscriptions_remove on public.property_alert_subscriptions for delete to authenticated using (user_id = (select auth.uid()));
create policy alerts_owner on public.property_alerts for select to authenticated using (user_id = (select auth.uid()));
create policy alerts_mark_seen on public.property_alerts for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create function public.property_reaction(listing uuid, turn_on boolean default null)
returns table(like_count bigint, liked boolean)
language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if not exists (select 1 from public.properties p where p.id = listing and p.is_published)
  then raise exception 'listing_unavailable'; end if;
  if turn_on is not null then
    if actor is null or not exists (
      select 1 from auth.users u where u.id = actor and u.email_confirmed_at is not null
    ) then raise exception 'email_required'; end if;
    if turn_on then
      insert into public.property_likes values (listing, actor) on conflict do nothing;
    else
      delete from public.property_likes l where l.property_id = listing and l.user_id = actor;
    end if;
  end if;
  return query select count(*), coalesce(bool_or(l.user_id = actor), false)
    from public.property_likes l where l.property_id = listing;
end;
$$;

create function public.save_property_alert(listing uuid, search_query text, criteria jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if actor is null or not exists (select 1 from auth.users u where u.id = actor and u.email_confirmed_at is not null)
  then raise exception 'email_required'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text, 492));
  if listing is not null then
    if search_query is not null or criteria is not null or not exists (
      select 1 from public.properties p where p.id = listing and p.is_published
    ) then raise exception 'invalid_subscription'; end if;
    if exists (select 1 from public.property_alert_subscriptions s where s.user_id = actor and s.property_id = listing) then return; end if;
  else
    if search_query is null or length(search_query) not between 1 and 2048
      or coalesce(jsonb_typeof(criteria), '') <> 'object' or criteria = '{}'::jsonb
    then raise exception 'invalid_subscription'; end if;
    if exists (
      select 1 from jsonb_each(criteria) f where
        case
          when f.key in ('minPrice','maxPrice','minArea','maxArea','minFloor','maxFloor','minFloors','maxFloors')
            then jsonb_typeof(f.value) <> 'number' or (f.value #>> '{}')::numeric < 0
          when f.key = 'category' then (f.value #>> '{}') not in ('sale','rent','newbuild','houses','commercial')
          when f.key = 'rooms' then (f.value #>> '{}') not in ('1','2','3','4','5')
          when f.key = 'renovation' then (f.value #>> '{}') not in ('yes','no')
          when f.key = 'district' then jsonb_typeof(f.value) <> 'string' or length(f.value #>> '{}') not between 1 and 120
          else true
        end
    ) then raise exception 'invalid_subscription'; end if;
    if exists (select 1 from public.property_alert_subscriptions s where s.user_id = actor and s.query = search_query) then return; end if;
  end if;
  if (select count(*) from public.property_alert_subscriptions s where s.user_id = actor) >= 100
  then raise exception 'subscription_limit'; end if;
  insert into public.property_alert_subscriptions (user_id, property_id, query, filters)
  values (actor, listing, search_query, criteria) on conflict do nothing;
end;
$$;

create function public.property_alert_in_range(value numeric, minimum jsonb, maximum jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select (minimum is null and maximum is null) or
    (coalesce(value, 0) > 0 and (minimum is null or value >= minimum::numeric) and (maximum is null or value <= maximum::numeric));
$$;

create function public.property_alert_matches(p public.properties, f jsonb)
returns boolean language sql stable set search_path = '' as $$
  select (not (f ? 'category') or case f->>'category'
    when 'sale' then coalesce(p.deal_type, '') <> 'rent'
    when 'rent' then p.deal_type = 'rent'
    when 'houses' then p.category in ('house','houses')
    else p.category = f->>'category' end)
  and (not (f ? 'district') or p.district = f->>'district')
  and (not (f ? 'rooms') or case when f->>'rooms' = '5' then p.rooms >= 5 else p.rooms = (f->>'rooms')::integer end)
  and (not (f ? 'renovation') or (case
    when condition ~ 'не указан|не известно|неизвестно' then ''
    when condition ~ 'без ремонт|без отделк|требу\S* ремонт|чернов|под чистов|предчистов|коробк' then 'no'
    when condition ~ 'ремонт|хорошее состояние|косметическ|чистов\S* отделк' then 'yes'
    else '' end) = f->>'renovation')
  and public.property_alert_in_range(case when upper(coalesce(p.currency,'USD')) = 'USD' then p.price end, f->'minPrice', f->'maxPrice')
  and public.property_alert_in_range(p.area, f->'minArea', f->'maxArea')
  and public.property_alert_in_range(p.floor, f->'minFloor', f->'maxFloor')
  and public.property_alert_in_range(p.total_floors, f->'minFloors', f->'maxFloors')
  from (select replace(lower(coalesce(p.condition,'')), 'ё','е') as condition) normalized;
$$;

create function public.record_property_alerts()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(new.is_published, false) then return new; end if;
  if tg_op = 'UPDATE' then
    if old.is_published and new.price > 0 and new.price < old.price
      and upper(coalesce(new.currency, 'USD')) = upper(coalesce(old.currency, 'USD')) then
      insert into public.property_alerts (user_id, property_id, kind, title, old_price, new_price, currency)
      select user_id, new.id, 'price', new.title, old.price, new.price, coalesce(new.currency, 'USD')
      from public.property_alert_subscriptions where property_id = new.id;
    end if;
    if old.is_published then return new; end if;
  end if;
  insert into public.property_alerts (user_id, property_id, kind, title)
  select distinct s.user_id, new.id, 'search', new.title
  from public.property_alert_subscriptions s
  where s.property_id is null and public.property_alert_matches(new, s.filters)
  on conflict do nothing;
  return new;
end;
$$;

create trigger notify_property_subscribers after insert or update of price, is_published on public.properties
for each row execute function public.record_property_alerts();

revoke execute on function public.property_reaction(uuid, boolean) from public;
revoke execute on function public.save_property_alert(uuid, text, jsonb) from public, anon;
revoke execute on function public.property_alert_in_range(numeric, jsonb, jsonb),
  public.property_alert_matches(public.properties, jsonb), public.record_property_alerts() from public, anon, authenticated;
grant execute on function public.property_reaction(uuid, boolean) to anon, authenticated;
grant execute on function public.save_property_alert(uuid, text, jsonb) to authenticated;
commit;
