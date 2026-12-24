import { tashkentDistricts } from "./districts";
import { propertyAmenities, type PropertyAmenityId } from "./property-amenities";

export type QuickFill = {
  category: "sale" | "rent" | "newbuild" | "houses";
  title?: string; district?: string; complex?: string; rooms?: string; area?: string;
  floor?: string; totalFloors?: string; price?: string; phone?: string;
  mortgage: boolean; amenities: PropertyAmenityId[];
};

// Keywords the owner uses for districts. Two different matches mean that a person must choose.
const districtWords: Record<string, RegExp> = {
  "almazarskiy": /алмазар|olmazor/i,
  "bektemirskiy": /бектемир|bektemir/i,
  "mirabadskiy": /мир[ао]бад|mirobod|госпитальн|космонавт/i,
  "mirzo-ulugbekskiy": /мирзо[\s-]*улугбе?к|mirzo[\s-]*ulug|буюк\s+ипак|карасу|ттз/i,
  "sergeliyskiy": /сергел|sergeli/i,
  "uchtepskiy": /учтеп|uchtepa/i,
  "chilanzarskiy": /чил[ао]нзар|chilonzor/i,
  "shaykhantakhurskiy": /шайхант|shayxontohur/i,
  "yunusabadskiy": /юнус\s*[ао]б[ао]д|yunusobod/i,
  "yakkasarayskiy": /яккасар[ао]й|yakkasaroy/i,
  "yashnabadiskiy": /яшн[ао]бад|yashnobod/i,
  "yangikhaetskiy": /янгиха[ёе]т|yangihayot/i,
};

const number = (value?: string) => value?.replace(/\s/g, "").replace(",", ".");

export function findDistrict(text: string) {
  // «… район» written in full is stronger than a landmark on the border of two districts.
  const named = tashkentDistricts.filter(({ name }) => new RegExp(`${name.slice(0, -2)}[а-яё]*\\s*(?:район|р-н)`, "i").test(text));
  const found = named.length ? named : tashkentDistricts.filter(({ slug }) => districtWords[slug]?.test(text));
  return found.length === 1 ? found[0].name : undefined;
}

function findPrice(text: string, rent: boolean) {
  const amount = "(\\d{1,3}(?:[ .,\\u00a0]\\d{3})+|\\d{2,8})";
  const thousands = text.match(new RegExp(`(?:цена|стоимость|narxi?)[^\\d\\n]{0,24}(\\d{2,4})\\s*(?:тыс|ming)`, "i"));
  if (thousands) return String(Number(thousands[1]) * 1000);
  // After a price cut the latest price is written last: «295 000  285 000», «новая цена».
  const labelled = [...text.matchAll(new RegExp(`(?:цена|стоимость|narxi?)[^\\d\\n]{0,24}${amount}(?:\\s{2,}${amount})?`, "gi"))].at(-1);
  const found = labelled ? labelled[2] ?? labelled[1] : text.match(new RegExp(`${amount}\\s*(?:\\$|у\\.?\\s?е|usd)`, "i"))?.[1];
  const price = Number(found?.replace(/\D/g, ""));
  // Sums, a rent-sized sale or a sale-sized rent are left for the person to enter.
  if (!price || (rent ? price > 20_000 : price < 3_000 || price > 20_000_000)) return undefined;
  return String(price);
}

/** Reads a listing written as plain text. Anything uncertain stays empty. */
export function readListingText(source: string): QuickFill {
  const text = source.normalize("NFKC").replace(/м2|м\^2/gi, "м2");
  const one = (pattern: RegExp) => text.match(pattern)?.[1];
  const deal = text.replace(/(?:под|для)\s+аренд[а-яё]*|арендатор[а-яё]*|сдан[а-яё]*\s+в\s+аренду/gi, " ");
  const rent = !/прода[её]тся|продам|продаю|продажа|sotiladi|сотилади/i.test(deal) && (/аренд|сда[её]тся\s+(?!в\s+(?:чернов|эксплуатац))|\bijara/i.test(deal) || /(?:^|\s)(?:сдам|сдаю)(?=\s)/i.test(deal));
  const house = /(?:^|[^а-яё])(?:дом(?!\s*(?:кирпич|панел|монолит))|коттедж|участок|hovli)(?![а-яё])/i.test(text) && /сот(?:ок|ки|ка)|sotix|участ|коттедж|прода[её]тся\s+дом/i.test(text);
  const layout = text.match(/(?:([1-9])\s*в\s*)?([1-9]\d?)\s*\/\s*(\d{1,2})\s*\/\s*(\d{1,2})(?!\d)/);
  const sane = layout && Number(layout[3]) <= Number(layout[4]) ? layout : null;
  const converted = text.match(/(?<![\d/.,])([1-9])\s*-?\s*х?\s*в\s*([1-9])(?!\d|[.,]\d|\s*(?:мин|час|шаг))/i);
  const rebuilt = converted && Number(converted[2]) > Number(converted[1]) && Number(converted[2]) - Number(converted[1]) <= 2 ? converted[2] : undefined;
  const floors = text.match(/этаж\s*[:\-–]?\s*(\d{1,2})\s*(?:из|\/)\s*(\d{1,2})/i) ?? text.match(/(\d{1,2})\s*(?:из|\/)\s*(\d{1,2})\s*этаж/i);
  const complex = text.match(/(?:^|[^а-яё])ЖК\s*[:«"“]*\s*([^\s«»"”,;.\n][^«»"”,;\n]{1,40})/i)?.[1].trim();

  const rooms = rebuilt ?? sane?.[2] ?? one(/(?<!\d)([1-9]\d?)\s*-?\s*х?\s*-?\s*комн/i) ?? one(/комнат[а-яё]*\s*[:\-–]\s*([1-9]\d?)/i);
  const area = number(one(/(?<![\d.,])(\d{2,4}(?:[.,]\d{1,2})?)\s*(?:м2|m2|кв(?:адрат[а-яё]*)?(?![а-яё]))/i) ?? one(/площадь\s*[:\-–]?\s*(\d{2,4}(?:[.,]\d{1,2})?)/i));
  const floor = sane?.[3] ?? floors?.[1] ?? one(/этаж\s*[:\-–]\s*(\d{1,2})/i);
  const totalFloors = sane?.[4] ?? floors?.[2] ?? one(/этажность\s*[:\-–]?\s*(\d{1,2})/i);
  const district = findDistrict(text);
  const phone = text.match(/(?<!\d)\+?998(?:[ ()-]*\d){9}(?!\d)/)?.[0];
  const amenities = propertyAmenities
    .filter(({ id, terms }) => terms.test(text) || (id === "appliances" && /техника/i.test(text)))
    .map(({ id }) => id);

  // Owner's rule: only a named residential complex makes a flat a new building.
  const category = rent ? "rent" : house ? "houses" : complex ? "newbuild" : "sale";
  const kind = house ? "Дом" : rooms ? `${rooms}-комнатная квартира` : "";
  const title = kind && [kind, area && `${area.replace(".", ",")} м²`, complex ? `ЖК ${complex}` : district && `${district} район`].filter(Boolean).join(", ").slice(0, 120);
  return {
    category, title: title || undefined, district, complex, rooms, area, floor, totalFloors,
    price: findPrice(text, rent), phone: phone && "+" + phone.replace(/\D/g, ""),
    mortgage: /ипотек/i.test(text) && !/(?:без|не\s+подходит\s+под|нет)\s+ипотек|ипотек[а-яё]*\s*[:\-–]?\s*(?:нет|не)/i.test(text), amenities,
  };
}
