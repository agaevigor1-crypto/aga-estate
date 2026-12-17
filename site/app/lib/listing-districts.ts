export const districts = [
  "Алмазарский", "Бектемирский", "Мирабадский", "Мирзо-Улугбекский",
  "Сергелийский", "Учтепинский", "Чиланзарский", "Шайхантахурский",
  "Юнусабадский", "Яккасарайский", "Яшнабадский", "Янгихаётский",
] as const;

export type District = (typeof districts)[number];

const aliases: Record<District, readonly string[]> = {
  "Алмазарский": ["алмазар", "олмазор", "almazar", "olmazor"],
  "Бектемирский": ["бектемир", "bektemir"],
  "Мирабадский": ["мирабад", "миробад", "миробод", "mirabad", "mirobod", "mirobad"],
  "Мирзо-Улугбекский": ["мирзоулугбек", "мирзоулубек", "mirzoulugbek", "mirzoulubek"],
  "Сергелийский": ["сергели", "сиргали", "sergeli", "sirgali"],
  "Учтепинский": ["учтеп", "uchtepa"],
  "Чиланзарский": ["чиланзар", "чилонзор", "chilanzar", "chilonzor"],
  "Шайхантахурский": ["шайхантахур", "шайхонтохур", "shaykhantahur", "shayxontohur"],
  "Юнусабадский": ["юнусабад", "юнусобод", "yunusabad", "yunusobod"],
  "Яккасарайский": ["яккасарай", "яккасарой", "yakkasaray", "yakkasaroy"],
  "Яшнабадский": ["яшнабад", "яшнобод", "yashnabad", "yashnobod"],
  "Янгихаётский": ["янгихает", "янгихаят", "янгихайот", "yangihayot", "yangikhayot"],
};

export { aliases as districtSearchAliases };

export function isDistrict(value: string): value is District {
  return districts.some((district) => district === value);
}

function normalize(value: string) {
  return value.normalize("NFKC").toLocaleLowerCase("ru").replace(/ё/g, "е")
    .replace(/[‘’ʻʼ'`]/g, "").replace(/мирзо[\s‐‑–—-]+улугбек/g, "мирзоулугбек")
    .replace(/mirzo[\s‐‑–—-]+ulugbek/g, "mirzoulugbek").replace(/[‐‑–—-]/g, " ");
}

function oneEditApart(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length >= b.length) i++;
    if (b.length >= a.length) j++;
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

export function resolveDistrict(...values: string[]): District | "" {
  if (values.length === 1 && isDistrict(values[0].trim())) return values[0].trim() as District;
  const words = normalize(values.join(" ")).match(/[\p{L}\p{N}]+/gu) ?? [];
  const found = new Set<District>();
  for (const word of words) {
    for (const district of districts) {
      if (aliases[district].some((alias) => word.startsWith(alias))) found.add(district);
    }
  }
  if (found.size) return found.size === 1 ? [...found][0] : "";
  for (const word of words) {
    const stem = word.replace(/(?:ского|скому|ском|ская|ское|ские|ский|skiy|skii|tumani|district)$/u, "");
    if (stem.length < 7 || stem.length > 20) continue;
    for (const district of districts) {
      if (aliases[district].some((alias) => alias.length >= 7 && oneEditApart(stem, alias))) found.add(district);
    }
  }
  return found.size === 1 ? [...found][0] : "";
}
