create table public.catalog_banner_modes (
  position text primary key check (position in ('left', 'right')),
  mode text not null check (mode in ('auto', 'manual', 'off'))
);

alter table public.catalog_banner_modes enable row level security;
revoke all on public.catalog_banner_modes from anon, authenticated;
grant select on public.catalog_banner_modes to anon, authenticated;
grant insert, update on public.catalog_banner_modes to authenticated;

create policy "Read catalog banner modes"
  on public.catalog_banner_modes for select using (true);

create policy "Set catalog banner modes"
  on public.catalog_banner_modes for all to authenticated
  using ((auth.jwt()->'app_metadata'->'aga_moderator') = 'true'::jsonb)
  with check ((auth.jwt()->'app_metadata'->'aga_moderator') = 'true'::jsonb);
