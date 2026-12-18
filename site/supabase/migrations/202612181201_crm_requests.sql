begin;

create table public.crm_requests (
  id uuid primary key,
  number bigint generated always as identity unique,
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('selection','suggestion','complaint')),
  phone text not null check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  name text not null check (length(name) <= 100),
  message text not null check (length(message) <= 2000 and (kind = 'selection' or length(message) > 0)),
  deal text check (deal in ('buy','rent')),
  district text not null check (length(district) <= 100),
  budget text not null check (length(budget) <= 100),
  rooms text not null check (length(rooms) <= 25),
  property_id uuid references public.properties(id) on delete set null,
  source text not null check (source in ('site','telegram','instagram')),
  campaign text not null check (length(campaign) <= 100),
  consent_at timestamptz not null default now(),
  status text not null default 'new' check (status in ('new','working','sent','viewing','closed')),
  assignee uuid references auth.users(id) on delete set null,
  follow_up_at timestamptz,
  check (kind = 'selection' or status not in ('sent','viewing'))
);

create index crm_requests_phone_created on public.crm_requests (phone, created_at desc);
create index crm_requests_created on public.crm_requests (created_at desc);
alter table public.crm_requests enable row level security;
revoke all on public.crm_requests from anon, authenticated;
grant select on public.crm_requests to authenticated;
grant update (status, assignee, follow_up_at) on public.crm_requests to authenticated;

create policy crm_staff_read on public.crm_requests for select to authenticated
  using (auth.jwt()->'app_metadata'->'aga_moderator' = 'true'::jsonb);
create policy crm_staff_update on public.crm_requests for update to authenticated
  using (auth.jwt()->'app_metadata'->'aga_moderator' = 'true'::jsonb)
  with check (auth.jwt()->'app_metadata'->'aga_moderator' = 'true'::jsonb);

create table public.crm_intake_limits (
  bucket text primary key,
  window_start timestamptz not null,
  attempts integer not null
);
create index crm_intake_limits_window on public.crm_intake_limits (window_start);
alter table public.crm_intake_limits enable row level security;
revoke all on public.crm_intake_limits from anon, authenticated;

create function public.crm_submit(payload jsonb, visitor_bucket text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  saved_number bigint;
  counter integer;
  request_id uuid := (payload->>'id')::uuid;
  request_phone text := payload->>'phone';
  property uuid := (payload->>'propertyId')::uuid;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(request_id::text, 20261218));
  select number into saved_number from public.crm_requests where id = request_id and phone = request_phone;
  if found then return saved_number; end if;

  insert into public.crm_intake_limits as limits values (visitor_bucket, now(), 1)
  on conflict (bucket) do update set
    attempts = case when limits.window_start < now() - interval '15 minutes' then 1 else limits.attempts + 1 end,
    window_start = case when limits.window_start < now() - interval '15 minutes' then now() else limits.window_start end
  returning attempts into counter;
  delete from public.crm_intake_limits where window_start < now() - interval '1 day';
  if counter > 10 then return null; end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(request_phone, 20261219));
  if (select count(*) from public.crm_requests
      where phone = request_phone and created_at > now() - interval '1 hour') >= 5 then
    return null;
  end if;

  insert into public.crm_requests
    (id, kind, phone, name, message, deal, district, budget, rooms, property_id, source, campaign)
  values (request_id, payload->>'kind', request_phone, payload->>'name', payload->>'message',
    payload->>'deal', payload->>'district', payload->>'budget', payload->>'rooms',
    (select id from public.properties where id = property and is_published),
    payload->>'source', payload->>'campaign')
  returning number into saved_number;
  return saved_number;
end;
$$;

revoke all on function public.crm_submit(jsonb, text) from public, anon, authenticated;
grant execute on function public.crm_submit(jsonb, text) to service_role;

commit;
