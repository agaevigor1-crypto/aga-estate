export const OWN_PHONE = "+998887519999";

// Номера с "+" и с кодом 998 убираем всегда. Без кода только с настоящими кодами операторов
// и только если рядом нет слова "цена" или валюты, чтобы не стирать суммы.
const FULL = /(?:\+(?:[\s().-]*\d){10,14}|(?<!\d)998(?:[\s().-]*\d){9})(?!\d)/g;
const LOCAL = /(?<!\d)(?:8[\s().-]*)?\(?(?:20|33|50|55|71|77|78|88|9[013457-9])\)?[\s().-]*\d{3}[\s.-]*\d{2}[\s.-]*\d{2}(?!\d)/g;
const MONEY_AFTER = /^\s*(?:сум|сўм|so['’ʻ]?m|uzs|уе|у\.\s?е|y\.?e\b|\$|usd|долл)/i;
const MONEY_BEFORE = /(?:цена|стоимость|narx\w*|\$)\s*[:\-–—]?\s*$/i;
function withoutPhones(line) {
  return line.replace(FULL, "").replace(LOCAL, (match, offset, whole) =>
    MONEY_AFTER.test(whole.slice(offset + match.length)) || MONEY_BEFORE.test(whole.slice(0, offset)) ? match : "");
}
const CONTACT = /(?:https?:\/\/|tg:\/\/|www\.|(?:t\.me|telegram\.(?:me|dog)|wa\.me|instagram\.com)\/)\S+|(?<![\w.])@\w{3,}/gi;
const LABEL = /^[\s\p{Extended_Pictographic}️]*(?:тел(?:ефон)?|tel(?:efon)?|контакт\w*|для связи|звоните|murojaat|aloqa|риэлтор|менеджер|агент)?[\s.:,;\-–—/|()+]*$/iu;

/** Убирает чужие номера, @ники и ссылки и ставит наш номер. */
export function cleanListing(text, limit = 1024) {
  const lines = String(text ?? "").split("\n").flatMap(line => {
    const cleaned = withoutPhones(line.replace(CONTACT, "")).replace(/[ \t]{2,}/g, " ").trimEnd();
    if (cleaned === line.trimEnd()) return [cleaned];
    return LABEL.test(cleaned) ? [] : [cleaned];
  });
  const body = lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  // Telegram принимает подпись к фото до 1024 знаков: сокращаем конец текста, номер оставляем.
  const tail = `\n\n📞 ${OWN_PHONE}`;
  const fitted = body.length + tail.length > limit ? body.slice(0, limit - tail.length - 1).replace(/[\uD800-\uDBFF]$/, "") + "…" : body;
  return `${fitted}${tail}`.trim();
}
