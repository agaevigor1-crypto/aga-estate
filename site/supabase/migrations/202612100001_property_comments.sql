begin;

create table public.property_comments (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 3 and 1000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

create index property_comments_visible on public.property_comments (property_id, created_at desc)
  where status = 'approved';
create index property_comments_queue on public.property_comments (created_at)
  where status = 'pending';

alter table public.property_comments enable row level security;
revoke all on public.property_comments from public, anon, authenticated;
grant select (id, property_id, body, status, created_at) on public.property_comments to anon, authenticated;

create policy read_approved_property_comments on public.property_comments for select to anon, authenticated
  using (status = 'approved' and exists (
    select 1 from public.properties p where p.id = property_id and p.is_published
  ));
create policy moderators_read_property_comments on public.property_comments for select to authenticated
  using ((select auth.jwt() -> 'app_metadata' -> 'aga_moderator') = 'true'::jsonb);

create function public.submit_property_comment(listing_id uuid, comment_body text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  author uuid := auth.uid();
  cleaned text := regexp_replace(comment_body, '^[[:space:]]+|[[:space:]]+$', '', 'g');
begin
  if author is null or not exists (
    select 1 from auth.users u where u.id = author and u.email_confirmed_at is not null
  ) then
    raise exception using message = 'comment_login_required';
  end if;
  if cleaned is null or char_length(cleaned) not between 3 and 1000 then
    raise exception using message = 'comment_invalid_length';
  end if;
  if translate(lower(cleaned), 'ё', 'е') ~ '(^|[^а-яa-z])(бля(дь|ть)?|сука|мудак|мразь|дебил|идиот|пизд[а-я]*|хуй[а-я]*|еблан[а-я]*|нахуй|пошел ты|fuck[a-z]*|bitch[a-z]*)([^а-яa-z]|$)' then
    raise exception using message = 'comment_language';
  end if;
  if not exists (select 1 from public.properties p where p.id = listing_id and p.is_published) then
    raise exception using message = 'comment_unavailable';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(author::text, 642019));
  if exists (
    select 1 from public.property_comments c
    where c.author_id = author and c.created_at > now() - interval '20 seconds'
  ) then
    raise exception using message = 'comment_rate_limit';
  end if;
  insert into public.property_comments (property_id, author_id, body) values (listing_id, author, cleaned);
end;
$$;

create function public.review_property_comment(comment_id uuid, approve boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if (auth.jwt() -> 'app_metadata' -> 'aga_moderator') is distinct from 'true'::jsonb or approve is null then
    raise exception using message = 'comment_moderator_required';
  end if;
  update public.property_comments
  set status = case when approve then 'approved' else 'rejected' end
  where id = comment_id and (status = 'pending' or (status = 'approved' and not approve));
  if not found then
    raise exception using message = 'comment_already_reviewed';
  end if;
end;
$$;

revoke execute on function public.submit_property_comment(uuid, text), public.review_property_comment(uuid, boolean) from public, anon, authenticated;
grant execute on function public.submit_property_comment(uuid, text), public.review_property_comment(uuid, boolean) to authenticated;

commit;
