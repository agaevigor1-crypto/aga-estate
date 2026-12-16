type ListingLocation = {
  title: string;
  district?: string | null;
  complex?: string | null;
  residential_complex?: string | null;
  landmark?: string | null;
};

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
  let title = listing.title.trim();
  const complex = String(listing.complex ?? listing.residential_complex ?? "").replace(/^\s*ЖК\s*/i, "").trim();
  const landmark = cleanListingLandmark(listing.landmark);
  const district = String(listing.district ?? "").trim();
  // Avoid appending a location a second time when a CRM already put it at the end.
  if (landmark) {
    const escaped = landmark.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    title = title.replace(new RegExp(`\\s*[·|,;]\\s*${escaped}\\s*$`, "i"), "").trim();
  }
  // CRM imports often append a comma-separated list of nearby landmarks to the title.
  // Keep the actual property headline concise; location is shown in its own field.
  if (landmark && title.toLocaleLowerCase("ru").includes(landmark.toLocaleLowerCase("ru"))) {
    const index = title.toLocaleLowerCase("ru").indexOf(landmark.toLocaleLowerCase("ru"));
    title = `${title.slice(0, index)} ${title.slice(index + landmark.length)}`;
  }
  title = title
    .replace(/(?:ориентир(?:ы)?|ор-р)\s*[:—–-].*$/i, "")
    .replace(/\s*[·|,;]+\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
  const parts = title.split(/\s*[|·]\s*/).map((part) => part.trim()).filter(Boolean);
  // Long CRM titles frequently put a list of landmarks in their own final segment.
  const seen = new Set<string>();
  const conciseParts = parts.filter((part) => {
    if (/(?:ориентир|ближайшее метро|посольств|ул\.?\s|улица|м\.?\s*\()/i.test(part)) return false;
    const normalized = part.toLocaleLowerCase("ru").replace(/[^\p{L}\p{N}]+/gu, "");
    if (seen.has(normalized)) return false;
    seen.add(normalized);
    return true;
  });
  const headline = (conciseParts.length ? conciseParts : parts).slice(0, 6).join(" · ");
  const location = complex || district;
  if (!location || headline.toLocaleLowerCase("ru").includes(location.toLocaleLowerCase("ru"))) return headline;
  return `${headline} · ${complex ? "ЖК " : ""}${location}`;
}
