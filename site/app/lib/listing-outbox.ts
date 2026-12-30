// Тексты и имена для кнопок «В канал» и «В папку». Чистые функции: без сети и базы.

export const AGENCY_PHONE = "+998887519999";

export type OutboxListing = {
  id: string;
  propertyType: "apartment" | "newbuild" | "houses" | "commercial";
  dealType: "sale" | "rent";
  district: string;
  address: string;
  landmark: string;
  complex: string;
  rooms: number;
  area: number;
  floor: number;
  totalFloors: number;
  price: number;
  currency: string;
  condition: string;
  description: string;
  sotkaPrice: string;
  sellerName: string;
  ownerPhone: string;
};

/** Чужие телефоны, @контакты и ссылки в канал не попадают ни из одного поля. */
export function withoutContacts(value: string) {
  return value
    .replace(/(?:https?:\/\/|www\.|t\.me\/)\S+/gi, " ")
    .replace(/@[a-z0-9_]{3,}/gi, " ")
    .replace(/\+?\d(?:[\s().-]*\d){8,}/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s,;:.·—–-]+|[\s,;:·—–-]+$/g, "")
    .trim();
}

const plain = (value: string) => value.replace(/\s+/g, " ").trim();
// Пробел между тысячами обычный: неразрывный ломает поиск папки по имени.
const money = (value: number) => Math.round(value).toLocaleString("ru-RU").replace(/\s/g, " ");
const complexName = (value: string) => plain(value).replace(/^ЖК\s*/i, "");
const unit = (currency: string) => currency === "UZS" ? "сум" : "у.е.";

/** Метка из текста объявления (▫️A13), а если её нет, своя: S и начало номера объекта. */
export function listingMark(listing: Pick<OutboxListing, "id" | "description">) {
  const found = listing.description.match(/▫️?\s*([AА]\d{1,6})(?!\d)/i);
  return found ? found[1].toUpperCase().replace("А", "A") : "S" + listing.id.replace(/-/g, "").slice(0, 6).toUpperCase();
}

const CAPTION_LIMIT = 1024;

/** Подпись к альбому в том же порядке строк, что и у постов канала. */
export function channelCaption(listing: OutboxListing) {
  const clean = (value: string, limit = 120) => withoutContacts(value).slice(0, limit).trim();
  const district = clean(listing.district).replace(/\s+район$/i, "");
  const complex = clean(complexName(listing.complex));
  const landmark = clean(listing.landmark);
  const address = clean(listing.address);
  const home = listing.propertyType === "apartment" || listing.propertyType === "newbuild";
  const kind = { apartment: "квартира", newbuild: "квартира в новостройке", houses: "дом или участок", commercial: "коммерческое помещение" }[listing.propertyType];
  const rows = [
    `${listing.dealType === "rent" ? "Аренда" : "Продажа"}: ${kind}`,
    district && (/\s/.test(district) ? district : `${district} район`),
    complex && `ЖК ${complex}`,
    address,
    landmark && `Ориентир: ${landmark}`,
    listing.rooms > 0 && `Количество комнат: ${listing.rooms}`,
    listing.floor > 0 && `Этаж: ${listing.floor}`,
    listing.totalFloors > 0 && `Этажность: ${listing.totalFloors}`,
    listing.area > 0 && `Общая площадь: ${String(listing.area).replace(".", ",")} кв.м.`,
    clean(listing.condition) && `Состояние: ${clean(listing.condition).toLocaleLowerCase("ru")}`,
  ].filter((row): row is string => Boolean(row));
  const perMeter = listing.dealType === "sale" && listing.currency === "USD" && listing.propertyType !== "houses" && listing.area > 0
    ? `📐 Цена за м²: ${money(listing.price / listing.area)} $`
    : listing.sotkaPrice && `📐 Цена за сотку: ${listing.sotkaPrice}`;
  const tags = [
    home && listing.rooms > 0 && `#${listing.rooms}ком`,
    district && "#" + district.replace(/[^\p{L}\p{N}]+/gu, "_").replace(/^_|_$/g, ""),
    listing.dealType === "rent" ? "#аренда" : "#продажа",
    listing.propertyType === "newbuild" && "#новостройки",
    listing.propertyType === "houses" && "#дома",
    listing.propertyType === "commercial" && "#коммерческие",
  ].filter(Boolean).join(" ");
  const tail = [
    `💸 Цена: ${money(listing.price)} ${unit(listing.currency)}`,
    perMeter || null,
    "",
    `Телефон: ${AGENCY_PHONE}`,
    "",
    tags,
    `▫️${listingMark(listing)}`,
  ].filter((row) => typeof row === "string").join("\n");
  const body = rows.map((row) => "✅ " + row).join("\n");
  const head = "🏠 A.G.A. ESTATE/ETAGI\n\n";
  return head + body.slice(0, CAPTION_LIMIT - head.length - tail.length - 2) + "\n\n" + tail;
}

const shortDistricts: [RegExp, string][] = [
  [/^яшн/i, "Яшнаб"], [/^юнус/i, "Юнус"], [/^мирзо/i, "Мирзо"], [/^мираб/i, "Мирабад"], [/^чилан/i, "Чиланзар"],
  [/^серг/i, "Сергели"], [/^учт/i, "Учтепа"], [/^шайх/i, "Шайхан"], [/^якк/i, "Яккасарай"], [/^алм/i, "Алмазар"],
  [/^бект/i, "Бектемир"], [/^янги/i, "Янгихаёт"],
];

/** Имя, которое примет Windows. */
export function safeName(value: string, limit = 110) {
  return value.replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, limit).replace(/[\s.]+$/, "");
}

export function tashkentDate(now: Date) {
  const [year, month, day] = new Date(now.getTime() + 5 * 3600_000).toISOString().slice(0, 10).split("-");
  return { folder: `${day},${month},${year}`, dotted: `${day}.${month}.${year}` };
}

/** Район, ЖК и ориентир, комнаты-этаж-этажность, имя собственника, цена. */
export function folderName(listing: OutboxListing) {
  const district = shortDistricts.find(([test]) => test.test(listing.district.trim()))?.[1] ?? plain(listing.district).slice(0, 20);
  const complex = complexName(listing.complex);
  const landmark = withoutContacts(listing.landmark).slice(0, 35).trim();
  const place = [complex && `ЖК ${complex.slice(0, 30).trim()}`,
    landmark && !landmark.toLocaleLowerCase("ru").includes(complex.toLocaleLowerCase("ru") || "\u0000") && landmark].filter(Boolean).join(" · ");
  const numbers = [listing.rooms, listing.floor, listing.totalFloors].filter((value) => value > 0).join("-");
  const price = `${money(listing.price)}${listing.currency === "UZS" ? " сум" : "$"}`;
  // Цена в конце имени важнее длинного ориентира, поэтому место обрезается первым.
  const end = [numbers, plain(listing.sellerName).slice(0, 25), price].filter(Boolean).join(" ");
  return safeName(`${safeName(`${district} ${place}`, 105 - end.length)} ${safeName(end)}`);
}

export function photoName(listing: OutboxListing, dotted: string, index: number, extension: string) {
  const complex = complexName(listing.complex);
  const label = complex ? `ЖК ${complex}` : withoutContacts(listing.landmark) || "AGA Estate";
  return `${safeName(`${dotted} ${label}`, 60)} — ${String(index + 1).padStart(2, "0")}.${extension}`;
}

/** Строки файла Word. Телефон собственника есть только здесь. */
export function ownerSheet(listing: OutboxListing, ownerPhone: string, siteUrl: string) {
  const rows: [string, string | number][] = [
    ["Район", listing.district], ["ЖК", complexName(listing.complex)], ["Адрес", listing.address], ["Ориентир", listing.landmark],
    ["Комнат", listing.rooms || ""], ["Этаж", listing.floor || ""], ["Этажность", listing.totalFloors || ""],
    ["Общая площадь", listing.area ? `${listing.area} м²` : ""], ["Состояние", listing.condition],
    ["Цена", `${Math.round(listing.price)} ${unit(listing.currency)}`],
  ];
  return [
    `${listing.dealType === "rent" ? "Аренда" : "Продажа"} · ${listing.district}`,
    ...rows.filter(([, value]) => String(value).trim()).map(([label, value]) => `${label}: ${value}`),
    "Описание:",
    ...listing.description.split(/\r?\n/).map((line) => line.trim()).filter(Boolean),
    `Телефон: ${AGENCY_PHONE}`,
    "Только для вас, не публиковать.",
    `Собственник: ${[plain(listing.sellerName), ownerPhone || "телефон не указан"].filter(Boolean).join(", ")}`,
    `Метка: ${listingMark(listing)}`,
    `Источник: ${siteUrl}/property/${listing.id}`,
  ];
}

const xml = (value: string) => value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Содержимое .docx: остаётся сжать в ZIP. */
export function docxParts(lines: string[]): Record<string, string> {
  const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  return {
    "[Content_Types].xml": `${head}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
    "_rels/.rels": `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
    "word/document.xml": `${head}<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${lines.map((line) => `<w:p><w:r><w:t xml:space="preserve">${xml(line)}</w:t></w:r></w:p>`).join("")}<w:sectPr/></w:body></w:document>`,
  };
}
