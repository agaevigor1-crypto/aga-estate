begin;

-- Private administrative bookkeeping. These records do not move money or change provider limits.
create table public.admin_service_accounts (
  id uuid primary key default gen_random_uuid(),
  code text unique,
  name text not null check (char_length(name) between 2 and 100),
  kind text not null check (kind in ('prepaid', 'budget')),
  unit text not null check (unit in ('USD', 'UZS', 'EUR', 'TON', 'STAR', 'CREDIT')),
  low_threshold numeric(24,8) check (low_threshold >= 0 and low_threshold <= 1000000000000),
  dashboard_url text,
  created_at timestamptz not null default now()
);

create table public.admin_service_entries (
  id uuid primary key,
  account_id uuid not null references public.admin_service_accounts(id),
  kind text not null check (kind in ('topup', 'expense', 'refund', 'balance')),
  amount numeric(24,8) not null check (amount >= 0 and amount <= 1000000000000 and (kind = 'balance' or amount > 0)),
  entry_date date not null,
  note text not null default '' check (char_length(note) <= 300),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index admin_service_entries_account_date on public.admin_service_entries(account_id, entry_date desc, created_at desc);

create table public.telegram_gateway_observations (
  request_hash text primary key check (request_hash ~ '^[0-9a-f]{64}$'),
  request_cost numeric(24,8) check (request_cost >= 0 and request_cost <= 1000000000000),
  remaining_credits numeric(24,8) check (remaining_credits >= 0 and remaining_credits <= 1000000000000),
  refunded boolean not null default false,
  observed_at timestamptz not null default now(),
  check (request_cost is not null or remaining_credits is not null)
);
create index telegram_gateway_observations_time on public.telegram_gateway_observations(observed_at desc);

alter table public.admin_service_accounts enable row level security;
alter table public.admin_service_entries enable row level security;
alter table public.telegram_gateway_observations enable row level security;
revoke all on public.admin_service_accounts, public.admin_service_entries, public.telegram_gateway_observations from public, anon, authenticated;

insert into public.admin_service_accounts (code, name, kind, unit, dashboard_url) values
  ('telegram-gateway', 'Telegram Gateway', 'prepaid', 'CREDIT', 'https://gateway.telegram.org/'),
  ('telegram-ads', 'Telegram Ads', 'prepaid', 'USD', 'https://ads.telegram.org/'),
  ('supabase', 'Supabase', 'budget', 'USD', 'https://supabase.com/dashboard'),
  ('vercel', 'Vercel', 'budget', 'USD', 'https://vercel.com/dashboard'),
  ('google-ads', 'Google Ads', 'budget', 'USD', 'https://ads.google.com/'),
  ('meta-ads', 'Meta Ads', 'budget', 'USD', 'https://business.facebook.com/adsmanager/');

-- Gateway reports its own credits. The threshold uses the same unit.
update public.admin_service_accounts set low_threshold = 10 where code = 'telegram-gateway';

create function public.require_balance_admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if coalesce(auth.jwt()->'app_metadata'->'aga_moderator', 'false'::jsonb) <> 'true'::jsonb then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
end;
$$;

create function public.get_admin_service_balances() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  perform public.require_balance_admin();
  with accounts as (
    select a.*, case when count(e.id) filter (where e.kind in ('topup','balance')) = 0 then null else
      coalesce((select b.amount from public.admin_service_entries b where b.account_id = a.id and b.kind = 'balance'
        order by b.entry_date desc, b.created_at desc, b.id desc limit 1), 0)
      + coalesce(sum(case when e.kind in ('topup','refund') then e.amount when e.kind = 'expense' then -e.amount else 0 end)
        filter (where last_balance.id is null or (e.entry_date, e.created_at, e.id) > (last_balance.entry_date, last_balance.created_at, last_balance.id)), 0)
      end as balance
    from public.admin_service_accounts a
    left join lateral (select b.id, b.entry_date, b.created_at from public.admin_service_entries b
      where b.account_id = a.id and b.kind = 'balance' order by b.entry_date desc, b.created_at desc, b.id desc limit 1) last_balance on true
    left join public.admin_service_entries e on e.account_id = a.id
    group by a.id, last_balance.id, last_balance.entry_date, last_balance.created_at
  )
  select jsonb_build_object(
    'accounts', (select coalesce(jsonb_agg(to_jsonb(a) order by a.created_at, a.name), '[]'::jsonb) from accounts a),
    'entries', (select coalesce(jsonb_agg(to_jsonb(e) order by e.entry_date desc, e.created_at desc), '[]'::jsonb)
      from (select id, account_id, kind, amount, entry_date, note, created_at from public.admin_service_entries
        order by entry_date desc, created_at desc limit 100) e),
    'gateway', jsonb_build_object(
      'latest', (select to_jsonb(o) from (select remaining_credits, observed_at from public.telegram_gateway_observations
        where remaining_credits is not null order by observed_at desc limit 1) o),
      'reported_cost_30d', (select coalesce(sum(request_cost) filter (where not refunded), 0) from public.telegram_gateway_observations
        where observed_at >= now() - interval '30 days'),
      'observations_30d', (select count(*) from public.telegram_gateway_observations where observed_at >= now() - interval '30 days')
    )
  ) into result;
  return result;
end;
$$;

create function public.admin_add_service_account(p_name text, p_kind text, p_unit text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare result uuid;
begin
  perform public.require_balance_admin();
  if p_name is null or char_length(trim(p_name)) not between 2 and 100 or p_kind not in ('prepaid','budget')
    or p_unit not in ('USD','UZS','EUR','TON','STAR','CREDIT') then raise exception 'Invalid account'; end if;
  perform pg_catalog.pg_advisory_xact_lock(7812741);
  if (select count(*) from public.admin_service_accounts) >= 100 or exists (
    select 1 from public.admin_service_accounts where lower(name) = lower(trim(p_name))) then raise exception 'Account already exists or limit reached'; end if;
  insert into public.admin_service_accounts(name, kind, unit) values (trim(p_name), p_kind, p_unit) returning id into result;
  return result;
end;
$$;

create function public.admin_set_service_settings(p_id uuid, p_unit text, p_threshold numeric) returns void
language plpgsql security definer set search_path = '' as $$
declare old_unit text;
begin
  perform public.require_balance_admin();
  if p_unit is null or p_unit not in ('USD','UZS','EUR','TON','STAR','CREDIT') or
    (p_threshold is not null and (p_threshold::text in ('NaN','Infinity','-Infinity') or p_threshold < 0 or p_threshold > 1000000000000)) then
    raise exception 'Invalid settings'; end if;
  select unit into old_unit from public.admin_service_accounts where id = p_id for update;
  if not found then raise exception 'Account not found'; end if;
  if p_unit <> 'CREDIT' and exists (select 1 from public.admin_service_accounts where id = p_id and code = 'telegram-gateway') then
    raise exception 'Gateway is measured in credits'; end if;
  if old_unit <> p_unit and exists (select 1 from public.admin_service_entries where account_id = p_id) then
    raise exception 'Currency cannot change after entries'; end if;
  update public.admin_service_accounts set unit = p_unit, low_threshold = p_threshold where id = p_id;
end;
$$;

create function public.admin_record_service_entry(p_account_id uuid, p_id uuid, p_kind text, p_amount numeric, p_date date, p_note text) returns uuid
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_balance_admin();
  if p_id is null or p_kind is null or p_kind not in ('topup','expense','refund','balance') or p_amount is null
    or p_amount::text in ('NaN','Infinity','-Infinity') or p_amount < 0 or p_amount > 1000000000000
    or (p_kind <> 'balance' and p_amount = 0) or p_date is null or p_date > (now() at time zone 'Asia/Tashkent')::date
    or p_date < date '2000-01-01' or char_length(coalesce(p_note,'')) > 300 then raise exception 'Invalid entry'; end if;
  perform 1 from public.admin_service_accounts where id = p_account_id for update;
  if not found then raise exception 'Account not found'; end if;
  insert into public.admin_service_entries(id, account_id, kind, amount, entry_date, note, created_by)
    values (p_id, p_account_id, p_kind, p_amount, p_date, coalesce(p_note,''), auth.uid()) on conflict (id) do nothing;
  if not exists (select 1 from public.admin_service_entries e where e.id = p_id and e.account_id = p_account_id
    and e.kind = p_kind and e.amount = p_amount and e.entry_date = p_date and e.note = coalesce(p_note,'')) then
    raise exception 'Entry identifier already used';
  end if;
  return p_id;
end;
$$;

create function public.record_telegram_gateway_observation(p_hash text, p_cost numeric, p_remaining numeric, p_refunded boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_hash is null or p_hash !~ '^[0-9a-f]{64}$' or (p_cost is null and p_remaining is null)
    or (p_cost is not null and (p_cost::text in ('NaN','Infinity','-Infinity') or p_cost < 0 or p_cost > 1000000000000))
    or (p_remaining is not null and (p_remaining::text in ('NaN','Infinity','-Infinity') or p_remaining < 0 or p_remaining > 1000000000000)) then
    raise exception 'Invalid observation'; end if;
  insert into public.telegram_gateway_observations(request_hash, request_cost, remaining_credits, refunded)
    values (p_hash, p_cost, p_remaining, coalesce(p_refunded,false)) on conflict (request_hash) do nothing;
end;
$$;

revoke all on function public.require_balance_admin(), public.get_admin_service_balances(),
  public.admin_add_service_account(text,text,text), public.admin_set_service_settings(uuid,text,numeric),
  public.admin_record_service_entry(uuid,uuid,text,numeric,date,text),
  public.record_telegram_gateway_observation(text,numeric,numeric,boolean) from public, anon, authenticated;
grant execute on function public.get_admin_service_balances(), public.admin_add_service_account(text,text,text),
  public.admin_set_service_settings(uuid,text,numeric), public.admin_record_service_entry(uuid,uuid,text,numeric,date,text) to authenticated;
grant execute on function public.record_telegram_gateway_observation(text,numeric,numeric,boolean) to service_role;

commit;
