import type { PublicProperty } from "./public-properties";

export const tashkentDistricts = [
  { slug: "almazarskiy", name: "Алмазарский" },
  { slug: "bektemirskiy", name: "Бектемирский" },
  { slug: "mirabadskiy", name: "Мирабадский" },
  { slug: "mirzo-ulugbekskiy", name: "Мирзо-Улугбекский" },
  { slug: "sergeliyskiy", name: "Сергелийский" },
  { slug: "uchtepskiy", name: "Учтепинский" },
  { slug: "chilanzarskiy", name: "Чиланзарский" },
  { slug: "shaykhantakhurskiy", name: "Шайхантахурский" },
  { slug: "yunusabadskiy", name: "Юнусабадский" },
  { slug: "yakkasarayskiy", name: "Яккасарайский" },
  { slug: "yashnabadiskiy", name: "Яшнабадский" },
  { slug: "yangikhaetskiy", name: "Янгихаётский" },
] as const;

export type TashkentDistrict = (typeof tashkentDistricts)[number];

export function getDistrictListings(properties: PublicProperty[], district: TashkentDistrict) {
  const expected = district.name.toLocaleLowerCase("ru");
  return properties.filter((property) =>
    property.district.trim().toLocaleLowerCase("ru").startsWith(expected),
  );
}
