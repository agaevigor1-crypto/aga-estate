begin;

create table public.property_conversations (
  id uuid primary key default gen_random_uuid(),
  property_id uuid references public.properties(id) on delete set null,
  property_title text not null,
  customer_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (property_id, customer_id)
);
create index property_conversations_customer_recent on public.property_conversations (customer_id, created_at desc);
create index property_conversations_recent on public.property_conversations (updated_at desc);

create table public.property_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.property_conversations(id) on delete cascade,
  from_agency boolean not null,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index property_messages_conversation_recent on public.property_messages (conversation_id, created_at desc, id);

create table public.property_message_blocks (
  customer_id uuid primary key references auth.users(id) on delete cascade
);

alter table public.property_conversations enable row level security;
alter table public.property_messages enable row level security;
alter table public.property_message_blocks enable row level security;
revoke all on public.property_conversations, public.property_messages, public.property_message_blocks from public, anon, authenticated;
grant select on public.property_conversations, public.property_messages, public.property_message_blocks to authenticated;

create policy conversations_participants on public.property_conversations for select to authenticated
using (customer_id = (select auth.uid()) or ((select auth.jwt())->'app_metadata'->'aga_moderator') = 'true'::jsonb);
create policy messages_participants on public.property_messages for select to authenticated
using (exists (select 1 from public.property_conversations c where c.id = conversation_id));
create policy blocks_participants on public.property_message_blocks for select to authenticated
using (customer_id = (select auth.uid()) or ((select auth.jwt())->'app_metadata'->'aga_moderator') = 'true'::jsonb);

create function public.send_property_message(listing_id uuid, thread_id uuid, message_body text, message_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  agency boolean := coalesce((auth.jwt()->'app_metadata'->'aga_moderator') = 'true'::jsonb, false);
  cleaned text := btrim(message_body);
  thread public.property_conversations%rowtype;
begin
  if actor is null or not exists (
    select 1 from auth.users u where u.id = actor and u.email_confirmed_at is not null
  ) then raise exception 'email_required'; end if;
  if cleaned is null or char_length(cleaned) not between 1 and 2000
    or message_id is null or (listing_id is null) = (thread_id is null)
  then raise exception 'invalid_message'; end if;

  if thread_id is not null then
    select * into thread from public.property_conversations c
    where c.id = thread_id and (agency or c.customer_id = actor);
    if not found then raise exception 'thread_not_found'; end if;
  elsif agency then
    raise exception 'thread_not_found';
  end if;

  -- Share the customer lock with block changes and concurrent sends.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(coalesce(thread.customer_id, actor)::text, 341));
  if exists (select 1 from public.property_message_blocks b where b.customer_id = coalesce(thread.customer_id, actor))
  then raise exception 'messaging_blocked'; end if;

  if thread_id is null then
    select * into thread from public.property_conversations c
    where c.property_id = listing_id and c.customer_id = actor;
    if not found then
      if (select count(*) from public.property_conversations c
          where c.customer_id = actor and c.created_at > now() - interval '1 hour') >= 5
      then raise exception 'thread_limit'; end if;
      insert into public.property_conversations (property_id, property_title, customer_id)
      select p.id, p.title, actor from public.properties p where p.id = listing_id and p.is_published
      returning * into thread;
      if not found then raise exception 'listing_unavailable'; end if;
    end if;
  end if;

  if exists (select 1 from public.property_messages m where m.id = message_id and m.conversation_id = thread.id
      and m.from_agency = agency and m.body = cleaned) then return thread.id; end if;
  insert into public.property_messages (id, conversation_id, from_agency, body)
  values (message_id, thread.id, agency, cleaned);
  update public.property_conversations set updated_at = now() where id = thread.id;
  return thread.id;
end;
$$;

create function public.set_property_message_block(thread_id uuid, should_block boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare target uuid;
begin
  if auth.uid() is null or (auth.jwt()->'app_metadata'->'aga_moderator') is distinct from 'true'::jsonb
  then raise exception 'moderator_required'; end if;
  select customer_id into target from public.property_conversations where id = thread_id;
  if not found or should_block is null then raise exception 'thread_not_found'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(target::text, 341));
  if should_block then
    insert into public.property_message_blocks (customer_id) values (target) on conflict do nothing;
  else
    delete from public.property_message_blocks where customer_id = target;
  end if;
end;
$$;

revoke all on function public.send_property_message(uuid, uuid, text, uuid) from public, anon;
revoke all on function public.set_property_message_block(uuid, boolean) from public, anon;
grant execute on function public.send_property_message(uuid, uuid, text, uuid) to authenticated;
grant execute on function public.set_property_message_block(uuid, boolean) to authenticated;
commit;
