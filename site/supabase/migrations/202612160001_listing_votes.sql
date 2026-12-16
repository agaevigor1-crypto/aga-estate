begin;
create table public.listing_votes (
  property_id uuid not null references public.properties(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  vote smallint not null check (vote in (-1,1)),
  primary key (property_id,user_id)
);
alter table public.listing_votes enable row level security;
revoke all on public.listing_votes from public, anon, authenticated;
do $$
begin
  if to_regclass('public.property_likes') is not null then
    insert into public.listing_votes(property_id,user_id,vote)
      select property_id,user_id,1 from public.property_likes;
  end if;
end $$;
create function public.listing_reactions(listing uuid, choice integer default null)
returns table(likes bigint, dislikes bigint, mine integer)
language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if not exists (select 1 from public.properties where id=listing and is_published)
    then raise exception 'listing_unavailable'; end if;
  if choice is not null then
    if actor is null or not exists (select 1 from auth.users where id=actor and (email_confirmed_at is not null or phone_confirmed_at is not null))
      then raise exception 'login_required'; end if;
    if choice=0 then
      delete from public.listing_votes where property_id=listing and user_id=actor;
    elsif choice in (-1,1) then
      insert into public.listing_votes(property_id,user_id,vote) values(listing,actor,choice)
        on conflict(property_id,user_id) do update set vote=excluded.vote;
    else raise exception 'invalid_vote';
    end if;
  end if;
  return query select count(*) filter(where vote=1), count(*) filter(where vote=-1),
    coalesce(max(vote) filter(where user_id=actor),0)::integer
    from public.listing_votes where property_id=listing;
end $$;
revoke all on function public.listing_reactions(uuid,integer) from public;
grant execute on function public.listing_reactions(uuid,integer) to anon, authenticated;
commit;
