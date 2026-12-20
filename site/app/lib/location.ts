import { tashkentDistricts } from "./districts";
import { districtText } from "./site-language";
import type { SiteLanguage } from "../components/SiteLanguage";

export const regions = [
  {
    id: "tashkent-city",
    RU: "город Ташкент",
    UZ: "Toshkent shahri",
    EN: "Tashkent city",
  },
  {
    id: "tashkent-region",
    RU: "Ташкентская область",
    UZ: "Toshkent viloyati",
    EN: "Tashkent region",
  },
];
export const [capital, province] = regions;
export const towns = [
  ["nurafshon", "Нурафшон", "Nurafshon", "Nurafshon"],
  ["angren", "Ангрен", "Angren", "Angren"],
  ["bekobod", "Бекабад", "Bekobod", "Bekabad"],
  ["chirchiq", "Чирчик", "Chirchiq", "Chirchiq"],
  ["olmaliq", "Алмалык", "Olmaliq", "Almalyk"],
  ["ohangaron", "Ахангаран", "Ohangaron", "Akhangaran"],
  ["yangiyol", "Янгиюль", "Yangiyo‘l", "Yangiyul"],
  ["gazalkent", "Газалкент", "G‘azalkent", "Gazalkent"],
  ["parkent", "Паркент", "Parkent", "Parkent"],
  ["piskent", "Пскент", "Piskent", "Piskent"],
  ["chinoz", "Чиназ", "Chinoz", "Chinaz"],
  ["keles", "Келес", "Keles", "Keles"],
  ["dostobod", "Дустабад", "Do‘stobod", "Dustabad"],
  ["oqqorgon", "Аккурган", "Oqqo‘rg‘on", "Akkurgan"],
  ["boka", "Бука", "Bo‘ka", "Buka"],
  ["yangiobod", "Янгиабад", "Yangiobod", "Yangiabad"],
].map(([id, RU, UZ, EN]) => ({ id, RU, UZ, EN }));
export const districts = tashkentDistricts.map(({ slug, name }) => ({
  id: slug,
  RU: name,
  UZ: districtText("UZ", name),
  EN: districtText("EN", name),
}));
export const entries = [
  ...districts.map((d) => ({
    region: capital.id,
    city: "",
    district: d.id,
    label: d.RU,
  })),
  ...towns.map((t) => ({
    region: province.id,
    city: t.id,
    district: "",
    label: t.RU,
  })),
];
function normalize(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[‘’ʻʼ']/g, "")
    .replace(/\s+/g, " ");
}
const aliases = new Map<string, (typeof entries)[number]>();
for (const entry of entries) {
  const item = entry.city
    ? towns.find((t) => t.id === entry.city)!
    : districts.find((d) => d.id === entry.district)!;
  for (const name of [
    item.RU,
    item.UZ,
    item.EN,
    ...(entry.district ? [item.RU + " район"] : []),
  ])
    aliases.set(normalize(name), entry);
}
export function resolveLocation(value: string) {
  return aliases.get(normalize(value));
}
export function storedLabel(value: string, data: unknown) {
  if (!data || typeof data !== "object") return value;
  const ids = data as Record<string, unknown>;
  return (
    entries.find(
      (e) =>
        e.region === ids.region &&
        e.city === ids.city &&
        e.district === ids.district,
    )?.label ?? value
  );
}
export function locationData(value: string) {
  const item = resolveLocation(value);
  return item
    ? { region: item.region, city: item.city, district: item.district }
    : undefined;
}
export function locationText(value: string, language: SiteLanguage) {
  const item = resolveLocation(value);
  if (!item) return value;
  return item.city
    ? province[language] +
        " · " +
        towns.find((t) => t.id === item.city)![language]
    : capital[language] + " · " + districtText(language, item.label);
}
export function matchesLocation(
  value: string,
  filters: { region: string; city: string; district: string; q: string },
) {
  const item = resolveLocation(value);
  const region = regions.find(
    (r) =>
      r.id === item?.region ||
      normalize(value) === normalize(r.RU) ||
      normalize(value) === normalize(r.EN) ||
      normalize(value) === normalize(r.UZ),
  );
  if (filters.region && region?.id !== filters.region) return false;
  if (filters.city && item?.city !== filters.city) return false;
  if (
    filters.district &&
    filters.district !== value &&
    !(
      item?.district &&
      (item.district === filters.district ||
        resolveLocation(filters.district)?.district === item.district)
    )
  )
    return false;
  const query = normalize(filters.q);
  if (!query) return true;
  const town = towns.find((t) => t.id === item?.city);
  const names = [
    value,
    region?.RU,
    region?.EN,
    region?.UZ,
    town?.RU,
    town?.EN,
    town?.UZ,
  ];
  if (region) names.push("Ташкент", "Toshkent", "Tashkent");
  return names.some((n) => n && normalize(n).includes(query));
}
