type ListingLocation = {
  title: string;
  district?: string | null;
  complex?: string | null;
  residential_complex?: string | null;
  landmark?: string | null;
  rooms?: number | null;
  dealType?: string | null;
  propertyType?: string | null;
};

// Заголовок из одних служебных слов («ВТОРИЧКА», «Срочно продаётся») ничего не говорит об объекте.
const emptyWords = /(?<!\p{L})(?:вторичка|вторичн\p{L}*|новостройк\p{L}*|рынок|срочно|прода[её]тся|продам|продаю|продажа|сда[её]тся|сдаю|сдам|аренда|объявление|квартир\p{L}*|недвижимость|в|на)(?!\p{L})/giu;

function meaningfulTitle(listing: ListingLocation) {
  const title = listing.title.trim();
  if (/[\p{L}\p{N}]/u.test(title.replace(emptyWords, "")) || !listing.propertyType) return title;
  const deal = listing.dealType === "rent" ? "Аренда" : "Продажа";
  const kind = { houses: "дом или участок", commercial: "коммерческое помещение" }[listing.propertyType];
  if (kind) return `${deal}: ${kind}`;
  const rooms = Number(listing.rooms) > 0 ? `${listing.rooms}-комнатная ` : "";
  return `${deal}: ${rooms}квартира`;
}

export function cleanListingAddress(value: string | null | undefined) {
  return String(value ?? "")
    .replace(/\s*[([]?\s*(?:ориентир|ор-р|рядом с|возле)\b.*$/i, "")
    .replace(/[()[\]]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/[\s,;.-]+$/, "")
    .trim();
}

export function cleanListingLandmark(value: string | null | undefined) {
  return String(value ?? "")
    .replace(/^\s*(?:ориентир|ор-р|ориентиры)\s*[:—–-]?\s*/i, "")
    .replace(/\s*[([]?\s*$/, "")
    .replace(/^[\s()[\]]+|[\s()[\]]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function listingDisplayTitle(listing: ListingLocation) {
  const title = meaningfulTitle(listing);
  const complex = String(listing.complex ?? listing.residential_complex ?? "").replace(/^\s*ЖК\s*/i, "").trim();
  const landmark = cleanListingLandmark(listing.landmark);
  const district = String(listing.district ?? "").trim();
  const location = complex || landmark || district;
  if (!location || title.toLocaleLowerCase("ru").includes(location.toLocaleLowerCase("ru"))) return title;
  return `${title} · ${complex ? "ЖК " : ""}${location}`;
}
