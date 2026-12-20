-- Apply to a test database first. No existing news or Telegram records are changed.
create table public.instagram_news_settings (
  singleton boolean primary key default true check (singleton),
  mode text not null default 'manual' check (mode in ('manual', 'auto')),
  auto_since timestamptz
);
insert into public.instagram_news_settings(singleton) values (true);

create table public.instagram_news_drafts (
  id text primary key check (id ~ '^news-[a-f0-9]{16}$'),
  title text not null check (char_length(title) between 1 and 220),
  caption text not null check (char_length(caption) between 1 and 2200),
  source_name text not null,
  source_url text not null,
  editorial_method text not null default 'template' check (editorial_method in ('template', 'ai')),
  published_at timestamptz not null,
  status text not null default 'draft' check (status in ('draft', 'processing', 'published', 'uncertain')),
  request_id text,
  post_url text,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
alter table public.instagram_news_settings enable row level security;
alter table public.instagram_news_drafts enable row level security;
revoke all on public.instagram_news_settings, public.instagram_news_drafts from anon, authenticated;
grant all on public.instagram_news_settings, public.instagram_news_drafts to service_role;

-- Claim before making an external request. An interrupted request stays blocked for review.
create function public.claim_instagram_news(p_id text, p_request_id text, p_automatic boolean)
returns boolean language plpgsql security definer set search_path = public as $$
declare settings public.instagram_news_settings%rowtype;
begin
  select * into settings from public.instagram_news_settings where singleton = true for update;
  if not found then return false; end if;
  update public.instagram_news_drafts
    set status = 'processing', request_id = p_request_id, updated_at = now()
    where id = p_id and status = 'draft'
      and (not p_automatic or (settings.mode = 'auto' and settings.auto_since is not null
        and published_at >= settings.auto_since));
  return found;
end;
$$;
revoke all on function public.claim_instagram_news(text, text, boolean) from public, anon, authenticated;
grant execute on function public.claim_instagram_news(text, text, boolean) to service_role;
