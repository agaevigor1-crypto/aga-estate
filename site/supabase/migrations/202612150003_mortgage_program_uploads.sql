begin;

create table public.mortgage_program_updates (
  id uuid primary key default gen_random_uuid(),
  programs jsonb not null check (jsonb_typeof(programs) = 'array' and jsonb_array_length(programs) between 1 and 300),
  uploaded_by uuid not null references auth.users(id),
  uploaded_at timestamptz not null default now()
);
alter table public.mortgage_program_updates enable row level security;
revoke all on public.mortgage_program_updates from public, anon, authenticated;
grant select on public.mortgage_program_updates to anon, authenticated;
create policy mortgage_program_updates_public_read on public.mortgage_program_updates
  for select to anon, authenticated using (true);
create policy mortgage_program_updates_moderator_insert on public.mortgage_program_updates
  for insert to authenticated with check (
    uploaded_by = (select auth.uid()) and (select auth.jwt()->'app_metadata'->'aga_moderator') = 'true'::jsonb
  );

commit;
