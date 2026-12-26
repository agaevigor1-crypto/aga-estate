-- Подбор в Telegram (AGA-45). Доступ только у сервера (service role).
create table if not exists public.telegram_alerts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  link_code text not null unique,
  chat_id bigint,
  sent jsonb not null default '[]'::jsonb,
  checked_at timestamptz not null default '1970-01-01',
  created_at timestamptz not null default now()
);
alter table public.telegram_alerts enable row level security;
revoke all on public.telegram_alerts from anon, authenticated;
grant select, insert, update, delete on public.telegram_alerts to service_role;
