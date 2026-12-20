begin;

-- Only a keyed hash is stored. A day follows the local time in Tashkent.
create table public.telegram_otp_send_limits (
  phone_hash text not null check (phone_hash ~ '^[0-9a-f]{64}$'),
  send_day date not null,
  attempts smallint not null check (attempts between 1 and 5),
  primary key (phone_hash, send_day)
);

alter table public.telegram_otp_send_limits enable row level security;
revoke all on table public.telegram_otp_send_limits from public, anon, authenticated, service_role;

-- Reserve before contacting Telegram. The conflict update is atomic across requests.
create function public.reserve_telegram_otp_send(p_phone_hash text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  accepted boolean;
  today date := (pg_catalog.timezone('Asia/Tashkent', pg_catalog.now()))::date;
begin
  if p_phone_hash is null or p_phone_hash !~ '^[0-9a-f]{64}$' then
    return false;
  end if;

  insert into public.telegram_otp_send_limits as limits (phone_hash, send_day, attempts)
  values (p_phone_hash, today, 1)
  on conflict (phone_hash, send_day) do update
    set attempts = limits.attempts + 1
    where limits.attempts < 5
  returning true into accepted;

  return coalesce(accepted, false);
end;
$$;

revoke all on function public.reserve_telegram_otp_send(text) from public, anon, authenticated;
grant execute on function public.reserve_telegram_otp_send(text) to service_role;

commit;
