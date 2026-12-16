begin;

create or replace function public.submit_property_comment(listing_id uuid, comment_body text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  author uuid := auth.uid();
  cleaned text := regexp_replace(comment_body, '^[[:space:]]+|[[:space:]]+$', '', 'g');
  normalized text := regexp_replace(translate(lower(coalesce(comment_body, '')), 'ё', 'е'), '[^а-яa-z0-9]+', '', 'g');
begin
  if author is null or not exists (
    select 1 from auth.users u where u.id = author and (u.email_confirmed_at is not null or u.phone_confirmed_at is not null)
  ) then
    raise exception using message = 'comment_login_required';
  end if;
  if cleaned is null or char_length(cleaned) not between 3 and 1000 then
    raise exception using message = 'comment_invalid_length';
  end if;
  -- A fast lexical safety filter blocks common profanity, slurs and direct personal abuse.
  -- Safe comments from confirmed accounts are published immediately below.
  if normalized ~ '(бляд(ь|ств|инк|от)|блят|су[кч]а|муд(ак|ил)|мраз|дебил|идиот|пизд|ху[йиея]|еб(ан|ат|лан|нут|уч)|нахуй|fuck|shit|bitch|asshole|idiot|moron|лох|урод|туп(ой|ая|ые)|коз[её]л|ничтож|ублюд|сволоч|манк[уъ]?р?т)' then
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
  insert into public.property_comments (property_id, author_id, body, status)
  values (listing_id, author, cleaned, 'approved');
end;
$$;

revoke execute on function public.submit_property_comment(uuid, text) from public, anon, authenticated;
grant execute on function public.submit_property_comment(uuid, text) to authenticated;

commit;
