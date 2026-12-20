-- Refresh directory using node tests/location.test.cjs --generate
create function public.aga_check_smart_location() returns trigger
language plpgsql set search_path = pg_catalog as $fn$
declare
  directory constant jsonb := $places${
  "Алмазарский": {
    "region": "tashkent-city",
    "city": "",
    "district": "almazarskiy"
  },
  "Бектемирский": {
    "region": "tashkent-city",
    "city": "",
    "district": "bektemirskiy"
  },
  "Мирабадский": {
    "region": "tashkent-city",
    "city": "",
    "district": "mirabadskiy"
  },
  "Мирзо-Улугбекский": {
    "region": "tashkent-city",
    "city": "",
    "district": "mirzo-ulugbekskiy"
  },
  "Сергелийский": {
    "region": "tashkent-city",
    "city": "",
    "district": "sergeliyskiy"
  },
  "Учтепинский": {
    "region": "tashkent-city",
    "city": "",
    "district": "uchtepskiy"
  },
  "Чиланзарский": {
    "region": "tashkent-city",
    "city": "",
    "district": "chilanzarskiy"
  },
  "Шайхантахурский": {
    "region": "tashkent-city",
    "city": "",
    "district": "shaykhantakhurskiy"
  },
  "Юнусабадский": {
    "region": "tashkent-city",
    "city": "",
    "district": "yunusabadskiy"
  },
  "Яккасарайский": {
    "region": "tashkent-city",
    "city": "",
    "district": "yakkasarayskiy"
  },
  "Яшнабадский": {
    "region": "tashkent-city",
    "city": "",
    "district": "yashnabadiskiy"
  },
  "Янгихаётский": {
    "region": "tashkent-city",
    "city": "",
    "district": "yangikhaetskiy"
  },
  "Нурафшон": {
    "region": "tashkent-region",
    "city": "nurafshon",
    "district": ""
  },
  "Ангрен": {
    "region": "tashkent-region",
    "city": "angren",
    "district": ""
  },
  "Бекабад": {
    "region": "tashkent-region",
    "city": "bekobod",
    "district": ""
  },
  "Чирчик": {
    "region": "tashkent-region",
    "city": "chirchiq",
    "district": ""
  },
  "Алмалык": {
    "region": "tashkent-region",
    "city": "olmaliq",
    "district": ""
  },
  "Ахангаран": {
    "region": "tashkent-region",
    "city": "ohangaron",
    "district": ""
  },
  "Янгиюль": {
    "region": "tashkent-region",
    "city": "yangiyol",
    "district": ""
  },
  "Газалкент": {
    "region": "tashkent-region",
    "city": "gazalkent",
    "district": ""
  },
  "Паркент": {
    "region": "tashkent-region",
    "city": "parkent",
    "district": ""
  },
  "Пскент": {
    "region": "tashkent-region",
    "city": "piskent",
    "district": ""
  },
  "Чиназ": {
    "region": "tashkent-region",
    "city": "chinoz",
    "district": ""
  },
  "Келес": {
    "region": "tashkent-region",
    "city": "keles",
    "district": ""
  },
  "Дустабад": {
    "region": "tashkent-region",
    "city": "dostobod",
    "district": ""
  },
  "Аккурган": {
    "region": "tashkent-region",
    "city": "oqqorgon",
    "district": ""
  },
  "Бука": {
    "region": "tashkent-region",
    "city": "boka",
    "district": ""
  },
  "Янгиабад": {
    "region": "tashkent-region",
    "city": "yangiobod",
    "district": ""
  }
}$places$::jsonb;
  record_data jsonb;
  label text;
  expected jsonb;
begin
  if tg_table_name = 'property_submissions' then
    record_data := new.payload;
    label := record_data->>'district';
  else
    record_data := new.features;
    label := new.district;
  end if;
  expected := directory->label;
  if record_data ? 'smart_location' and
     (expected is null or record_data->'smart_location' is distinct from expected) then
    raise exception 'Invalid location' using errcode = '23514';
  end if;
  -- The existing publication RPC copies the label from the submitted payload.
  if expected is not null and tg_table_name = 'properties' and
     (record_data is null or jsonb_typeof(record_data)='object') then
    new.features := coalesce(record_data,'{}'::jsonb) || jsonb_build_object('smart_location',expected);
  end if;
  return new;
end
$fn$;
create trigger aga_location_submission before insert or update of payload on public.property_submissions
for each row execute function public.aga_check_smart_location();
create trigger aga_location_property before insert or update of district,features on public.properties
for each row execute function public.aga_check_smart_location();
