import { districtSearchAliases } from "./listing-districts";

type SearchValue = string | number | null | undefined;
export type SearchableListing = Partial<Record<
  "title" | "description" | "district" | "complex" | "address" | "landmark" |
  "renovation" | "condition" | "layout" | "category" | "propertyType" | "dealType" |
  "rooms" | "area" | "floor" | "totalFloors" | "price", SearchValue
>>;

const cyrillic: Record<string, string> = {
  а:"a", б:"b", в:"v", г:"g", д:"d", е:"e", ё:"yo", ж:"zh", з:"z", и:"i", й:"y",
  к:"k", л:"l", м:"m", н:"n", о:"o", п:"p", р:"r", с:"s", т:"t", у:"u", ф:"f",
  х:"h", ц:"ts", ч:"ch", ш:"sh", щ:"shch", ы:"y", э:"e", ю:"yu", я:"ya",
  ў:"o", қ:"q", ғ:"g", ҳ:"h", ъ:"", ь:"",
};

function tokens(value: SearchValue): string[] {
  const normalized = String(value ?? "").toLocaleLowerCase().normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "").replace(/[‘’ʻʼ`'´]/g, "")
    .replace(/[а-яёўқғҳ]/g, letter => cyrillic[letter] ?? letter)
    .replace(/kh/g, "h").replace(/x/g, "h");
  return normalized.match(/[\p{L}\p{N}]+/gu) ?? [];
}

// Common names and translations used in listings and search queries.
const concepts: readonly (readonly string[])[] = [
  ["квартира", "квартиры", "kvartira", "apartment", "apartments", "flat", "xonadon"],
  ["дом", "дома", "house", "houses", "hovli", "hovlilar", "uy"],
  ["продажа", "продать", "sale", "sell", "sotuv", "sotiladi"],
  ["аренда", "снять", "rent", "rental", "ijara", "ijaraga"],
  ["новостройка", "новостройки", "newbuild", "newbuilds", "yangi", "qurilish"],
  ["коммерческая", "коммерческий", "commercial", "tijorat"],
  ["комната", "комнаты", "комнат", "room", "rooms", "xona", "xonali"],
  ["ремонт", "ремонтом", "renovated", "renovation", "tamir", "ta’mir"],
  ["этаж", "этажей", "floor", "floors", "qavat"],
  ["ташкент", "tashkent", "toshkent"],
  ...Object.values(districtSearchAliases),
];
const normalizedConcepts = concepts.map(group => [...new Set(group.flatMap(tokens))]);

// Build safe literal terms for a database prefilter. Full matching is still
// performed by matchesListingSearch after the database has limited the rows.
export function listingCandidateTerms(query: string): string[] {
  // Метки объявлений вида ▫️A13: на русской раскладке набирают «А13», в тексте стоит латинская A.
  const raw = (query.slice(0, 160).match(/[\p{L}\p{N}]+/gu) ?? []).map(word => word.replace(/^[аАa](?=\d+$)/, "A"));
  const ignored = new Set(["na", "v", "vo", "po", "s", "i", "u", "rayon", "rayone", "district", "tumani", "in", "on", "the", "of", "for"]);
  const groups = [...concepts, ...Object.entries(districtSearchAliases).map(([name, aliases]) => [name, ...aliases])];
  const candidates = raw.flatMap(word => {
    const normalized = tokens(word)[0];
    if (!normalized || ignored.has(normalized)) return [];
    const matching = groups.filter(group => group.some(alias => tokens(alias).some(part => wordMatches(normalized, part))));
    const district = matching.some(group => group.some(alias => Object.hasOwn(districtSearchAliases, alias)));
    return [{ word, matching, rank: (district ? 100 : matching.length ? 0 : 50) + Math.min(normalized.length, 30) }];
  }).sort((a, b) => b.rank - a.rank);
  if (!candidates.length) return [];
  const best = candidates[0];
  return [...new Set([best.word, ...best.matching.flatMap(group => group.flatMap(alias => alias.match(/[\p{L}\p{N}]+/gu) ?? []))]
    .filter(word => word.length > 0 && word.length <= 64))].slice(0, 32);
}

function closeSpelling(a: string, b: string): boolean {
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1 || /\d/.test(a + b)) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (a.length === b.length && a[i] === b[j + 1] && a[i + 1] === b[j]) {
      i += 2; j += 2;
    } else {
      if (a.length >= b.length) i++;
      if (b.length >= a.length) j++;
    }
    if (++edits > 1) return false;
  }
  return edits + a.length - i + b.length - j <= 1;
}

function wordMatches(query: string, word: string): boolean {
  return query === word || (query.length >= 3 && word.includes(query)) || closeSpelling(query, word);
}

export function matchesListingSearch(query: string, listing: SearchableListing): boolean {
  const stopWords = new Set(["na", "v", "vo", "po", "s", "i", "u", "rayon", "rayone", "district", "tumani", "in", "on", "the", "of", "for"]);
  const terms = tokens(query.slice(0, 160)).filter(term => !stopWords.has(term));
  if (!terms.length) return true;
  const fields = [listing.title, listing.description, listing.district, listing.complex, listing.address,
    listing.landmark, listing.renovation, listing.condition, listing.layout, listing.category,
    listing.propertyType, listing.dealType, listing.rooms, listing.area, listing.floor,
    listing.totalFloors, listing.price,
    Number(listing.rooms) > 0 ? "комната" : "", Number(listing.floor) > 0 ? "этаж" : "",
    !listing.propertyType && (listing.category === "sale" || listing.category === "rent") ? "квартира" : ""];
  const words = new Set(fields.flatMap(value =>
    typeof value === "string" || typeof value === "number" ? tokens(value) : []));
  return terms.every(term => {
    const groups = normalizedConcepts.filter(group => group.some(word => wordMatches(term, word)));
    return [...words].some(word => wordMatches(term, word) ||
      groups.some(group => group.some(alias => wordMatches(alias, word))));
  });
}
