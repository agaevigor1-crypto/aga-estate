const roomTag = /#[0-9]{1,2}(?:комнатная|комната|комнаты|комнат)(?:@[A-Za-z0-9_]{5,32})?(?![\p{L}\p{N}_])/giu;

function validRooms(value: number): number | null {
  return Number.isInteger(value) && value >= 1 && value <= 20 ? value : null;
}

export function detectRooms(text: string): number | null {
  const source = text.replace(roomTag, " ");
  const patterns = [
    /(?:количество\s+)?комнат(?:а|ы)?\s*[:—-]?\s*(\d{1,2})(?!\d)/giu,
    /(?<![\p{L}\p{N}])(\d{1,2})\s*[-–]?\s*[хx]?\s*[-–]?\s*(?:комнат(?:ная|ный|ное|ные|ных|ы|а)?|комн?\.?)(?![\p{L}\p{N}])/giu,
    /(?<![\d/])(\d{1,2})\s*\/\s*\d{1,2}\s*\/\s*\d{1,2}(?![\d/])/gu,
  ];
  const collect = (group: RegExp[]) => [...new Set(group.flatMap(pattern =>
    [...source.matchAll(pattern)].map(match => validRooms(Number(match[1]))).filter((n): n is number => n !== null)
  ))];
  const explicit = collect(patterns.slice(0, 2));
  if (explicit.length) return explicit.length === 1 ? explicit[0] : null;
  const layouts = collect(patterns.slice(2));
  return layouts.length === 1 ? layouts[0] : null;
}

export function roomHashtag(rooms: number, channel = "orient_luxury_uz"): string | null {
  if (validRooms(rooms) === null || !/^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(channel)) return null;
  const last = rooms % 10;
  const hundred = rooms % 100;
  const word = hundred >= 11 && hundred <= 14 ? "комнат" : last === 1 ? "комната" : last >= 2 && last <= 4 ? "комнаты" : "комнат";
  return `#${rooms}${word}@${channel}`;
}

export function withRoomHashtag(text: string, rooms?: number | null): string {
  const count = rooms == null ? detectRooms(text) : validRooms(rooms);
  if (count === null) return text;
  const tag = roomHashtag(count)!;
  const clean = text.replace(roomTag, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  return clean ? `${clean}\n\n${tag}` : tag;
}

export function telegramListingPreview(listing: {
  title: string; district: string; price: string; rooms: string; area: string;
  floor: string; total_floors: string; description: string;
}): string {
  const lines = [
    listing.title.trim(),
    listing.district.trim() && `Район: ${listing.district.trim()}`,
    listing.rooms.trim() && `Комнат: ${listing.rooms.trim()}`,
    listing.area.trim() && `Площадь: ${listing.area.trim()} м²`,
    listing.floor.trim() && listing.total_floors.trim() && `Этаж: ${listing.floor.trim()}/${listing.total_floors.trim()}`,
    listing.price.trim() && `Цена: ${listing.price.trim()} USD`,
    listing.description.trim(),
  ].filter(Boolean).join("\n");
  return withRoomHashtag(lines, listing.rooms.trim() ? Number(listing.rooms) : null);
}
