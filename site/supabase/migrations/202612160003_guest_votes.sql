begin;
create table public.guest_votes (
 property_id uuid references public.properties(id) on delete cascade,
 guest_id uuid,
 vote smallint not null check(vote in (-1,1)),
 primary key(property_id,guest_id)
);
alter table public.guest_votes enable row level security;
revoke all on public.guest_votes from public,anon,authenticated;
create function public.vote_on_listing(listing uuid, browser_id uuid, choice integer default null)
returns table(likes bigint, dislikes bigint, mine integer)
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();
begin
 if browser_id is null or not exists(select 1 from public.properties where id=listing and is_published) then raise exception 'invalid_listing'; end if;
 if choice is not null then
  if actor is not null or choice=0 then
   delete from public.guest_votes where property_id=listing and guest_id=browser_id;
  end if;
  if actor is not null then
   perform public.listing_reactions(listing,choice);
  elsif choice in (-1,1) then
   insert into public.guest_votes values(listing,browser_id,choice)
   on conflict(property_id,guest_id) do update set vote=excluded.vote;
  elsif choice<>0 then raise exception 'invalid_vote';
  end if;
 end if;
 return query
 select count(*) filter(where v=1),count(*) filter(where v=-1),
 coalesce(max(v) filter(where own_account),max(v) filter(where own_guest),0)::integer
 from (
 select vote v,user_id=actor own_account,false own_guest from public.listing_votes where property_id=listing
 union all
 select vote,false,guest_id=browser_id from public.guest_votes where property_id=listing
 ) votes;
end $$;
revoke all on function public.vote_on_listing(uuid,uuid,integer) from public;
grant execute on function public.vote_on_listing(uuid,uuid,integer) to anon,authenticated;
commit;
