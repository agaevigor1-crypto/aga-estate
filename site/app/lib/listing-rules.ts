/** The owner's rules for reading listings. Every mistake he reports becomes a rule here and a case in tests/listing-rules.test.cjs. */

/** "Riverside!Расположение: …", "Меридиан 4 этаж", «Yunusabad residence” → the name alone. */
export function cleanComplex(value: string | null | undefined) {
  return String(value ?? "")
    .replace(/^\s*ЖК\s*/i, "")
    .replace(/!?\s*(?:расположение|адрес|ориентир|район)\s*:.*$/i, "")
    .replace(/[\s,]+\d{1,2}\s*-?\s*(?:й\s*)?этаж.*$/i, "")
    .replace(/[«»"“”]/g, "")
    .replace(/[\s!.,;:–—-]+$/, "")
    .trim();
}

/** The stored name, or the one the text places the flat in. "Напротив ЖК …" is only a landmark. */
export function listingComplex(stored: string | null | undefined, text: string) {
  return cleanComplex(stored) || cleanComplex(text.match(/(?<!\p{L})в\s+ЖК\s+[«"“]?([\p{L}\d][^«»"“”\n—–,.;|·]{1,40})/iu)?.[1]);
}

/** Titles made by the old import repeat the same leftovers. */
export function cleanTitle(title: string, complex: string | null | undefined) {
  const dirty = String(complex ?? "").replace(/^\s*ЖК\s*/i, "").trim();
  const clean = cleanComplex(complex);
  const next = dirty && clean && dirty !== clean && title.includes(dirty) ? title.replace(dirty, clean) : title;
  return next.replace(/\s{2,}/g, " ").trim();
}

/** A flat for sale in a named residential complex belongs to new buildings. */
export function isNewBuilding(complex: string, dealType: "sale" | "rent") {
  return dealType === "sale" && complex !== "";
}

/** «1 в 2» is a two-room flat. The stored number is replaced only when the text says what it was rebuilt from or into. */
export function resultingRooms(stored: number, text: string) {
  const near = (rooms: number) => rooms > stored && rooms - stored <= 2;
  const russian = text.match(/(?<![\d/.,])([1-9])\s*-?\s*х?\s*в\s*([1-9])(?!\d|[.,]\d|\s*(?:мин|час|шаг))/i);
  if (russian && Number(russian[1]) === stored && near(Number(russian[2]))) return Number(russian[2]);
  const uzbek = text.match(/([1-9])\s*(?:xonali|хонали)\s+(?:qilib|қилиб|килиб)/i);
  if (uzbek && stored > 0 && near(Number(uzbek[1]))) return Number(uzbek[1]);
  return stored;
}
