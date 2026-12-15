import type { PublicProperty } from "./public-properties";

export const tashkentDistricts = [
  { slug: "almazarskiy", name: "Алмазарский", inName: "Алмазарском" },
  { slug: "bektemirskiy", name: "Бектемирский", inName: "Бектемирском" },
  { slug: "mirabadskiy", name: "Мирабадский", inName: "Мирабадском" },
  { slug: "mirzo-ulugbekskiy", name: "Мирзо-Улугбекский", inName: "Мирзо-Улугбекском" },
  { slug: "sergeliyskiy", name: "Сергелийский", inName: "Сергелийском" },
  { slug: "uchtepskiy", name: "Учтепинский", inName: "Учтепинском" },
  { slug: "chilanzarskiy", name: "Чиланзарский", inName: "Чиланзарском" },
  { slug: "shaykhantakhurskiy", name: "Шайхантахурский", inName: "Шайхантахурском" },
  { slug: "yunusabadskiy", name: "Юнусабадский", inName: "Юнусабадском" },
  { slug: "yakkasarayskiy", name: "Яккасарайский", inName: "Яккасарайском" },
  { slug: "yashnabadiskiy", name: "Яшнабадский", inName: "Яшнабадском" },
  { slug: "yangikhaetskiy", name: "Янгихаётский", inName: "Янгихаётском" },
] as const;

export type TashkentDistrict = (typeof tashkentDistricts)[number];

export function getTashkentDistrict(property: Pick<PublicProperty, "district">) {\n  const value = property.district.trim().toLocaleLowerCase("ru");\n  return tashkentDistricts.find((district) => value.startsWith(district.name.toLocaleLowerCase("ru"))) ?? null;\n}\n\nexport function getDistrictListings(properties: PublicProperty[], district: TashkentDistrict) {
  const expected = district.name.toLocaleLowerCase("ru");
  return properties.filter((property) =>
    property.district.trim().toLocaleLowerCase("ru").startsWith(expected),
  );
}
