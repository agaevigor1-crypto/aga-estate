export const PODBOR_BOT = "aga_estate_podbor_bot";
export const PER_RUN = 5;

/** Новогодние подборки проверяются только на сайте, поэтому их не рассылаем. */
export function usableSearches(searches) {
  return searches.filter(query => query && !new URLSearchParams(query).has("newYear"));
}

export function startCode(text) {
  const match = /^\/start(?:@\w+)?\s+([a-f0-9]{32})$/.exec(String(text ?? "").trim());
  return match ? match[1] : null;
}

/** Номер из текста объявления тоже не должен попасть в сообщение. Ссылки не трогаем. */
function withoutPhones(line) {
  if (line.startsWith("https://")) return line;
  return line.replace(/(?:\+(?:[\s().-]*\d){10,14}|(?<!\d)998(?:[\s().-]*\d){9})(?!\d)/g, "")
    .replace(/(?<!\d)(?:8[\s().-]*)?\(?(?:20|33|50|55|71|77|78|88|9[013457-9])\)?[\s().-]*\d{3}[\s.-]*\d{2}[\s.-]*\d{2}(?!\d)/g, "")
    .trim();
}

/** В сообщении нет телефона продавца: только сведения об объекте и ссылка на сайт. */
export function alertText(property) {
  const facts = [
    property.rooms ? `${property.rooms}-комн.` : "",
    property.area ? `${property.area} м²` : "",
    property.floor ? `этаж ${property.floor}${property.totalFloors ? "/" + property.totalFloors : ""}` : "",
  ].filter(Boolean).join(", ");
  const price = property.price ? `${Number(property.price).toLocaleString("ru-RU")} ${property.currency}` : "";
  return ["🏠 Новое по вашему подбору", property.title, facts, property.district, price && `Цена: ${price}`,
    `https://www.agaestate.uz/property/${property.id}`].filter(Boolean).map(withoutPhones).join("\n");
}
