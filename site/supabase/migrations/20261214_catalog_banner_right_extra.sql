alter table public.catalog_banners
  drop constraint catalog_banners_position_check,
  add constraint catalog_banners_position_check
    check (position in ('left', 'right', 'right-extra'));
