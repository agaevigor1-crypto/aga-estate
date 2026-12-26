export const OWN_PHONE = "+998887519999";

// С кодом 998 ловим любой номер, без кода только с настоящими кодами операторов, чтобы не стирать суммы.
const PHONE = /(?<![\d+])(?:\+?998[\s().-]*\d{2}|(?:8[\s().-]*)?\(?(?:20|33|50|55|71|77|78|88|9[013457-9])\)?)[\s().-]*\d{3}[\s.-]*\d{2}[\s.-]*\d{2}(?!\d)(?![\s]*(?:сум|so['’ʻ]?m|уе|у\.е|\$))/gi;
const CONTACT = /(?:https?:\/\/|www\.|t\.me\/)\S+|(?<![\w.])@\w{3,}/gi;
const LABEL = /^[\s\p{Extended_Pictographic}️]*(?:тел(?:ефон)?|tel(?:efon)?|контакт\w*|для связи|звоните|murojaat|aloqa|риэлтор|менеджер|агент)?[\s.:,;\-–—/|()+]*$/iu;

/** Убирает чужие номера, @ники и ссылки и ставит наш номер. */
export function cleanListing(text) {
  const lines = String(text ?? "").split("\n").flatMap(line => {
    const cleaned = line.replace(PHONE, "").replace(CONTACT, "").replace(/[ \t]{2,}/g, " ").trimEnd();
    if (cleaned === line.trimEnd()) return [cleaned];
    return LABEL.test(cleaned) ? [] : [cleaned];
  });
  const body = lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  return `${body}\n\n📞 ${OWN_PHONE}`.trim();
}
