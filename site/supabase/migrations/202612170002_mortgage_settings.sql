create table public.mortgage_settings (
  id integer primary key check (id = 1),
  settings jsonb not null check (
    jsonb_typeof(settings) = 'object' and
    jsonb_typeof(settings->'programs') = 'array' and
    jsonb_array_length(settings->'programs') between 1 and 500 and
    (settings->>'sheetDate') ~ '^\d{4}-\d{2}-\d{2}$'
  ),
  revision bigint not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.mortgage_settings enable row level security;
revoke all on public.mortgage_settings from anon, authenticated;
grant select on public.mortgage_settings to anon, authenticated;
grant insert, update on public.mortgage_settings to authenticated;

create policy "Read mortgage settings" on public.mortgage_settings for select using (true);
create policy "Manage mortgage settings" on public.mortgage_settings for all to authenticated
  using ((auth.jwt()->'app_metadata'->'aga_moderator') = 'true'::jsonb)
  with check ((auth.jwt()->'app_metadata'->'aga_moderator') = 'true'::jsonb);

create function public.touch_mortgage_settings() returns trigger
language plpgsql set search_path = public as $$
begin
  new.revision := old.revision + 1;
  new.updated_at := now();
  return new;
end;
$$;
create trigger touch_mortgage_settings before update on public.mortgage_settings
  for each row execute function public.touch_mortgage_settings();
