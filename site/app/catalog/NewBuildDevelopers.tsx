import type { SiteLanguage } from "../components/SiteLanguage";
import { siteText } from "../lib/site-language";

// Стартовые цены из открытых источников. При обновлении менять и дату.
const CHECKED = "25.12.2026";
const developers = [
  { name: "Murad Buildings", project: "C1 (Center One), Яшнабад, сдача 2028", price: "от 4 291 $ за м²", href: "https://salomuy.uz/ru/housing-estate/201915" },
  { name: "NRG-BI", project: "1-комнатные в новых ЖК, сдача 2026–2028", price: "от 433,3 млн сум за квартиру", href: "https://nrg-bi.uz/uz-ru/special/kvartiry-v-tashkente/odnokomnatnye" },
  { name: "Millennium House", project: "Gardens, Ташкентский район, сдача 2027", price: "от 885 $ за м²", href: "https://salomuy.uz/ru/housing-estate/202235" },
  { name: "Avalon Residence", project: "Яшнабад, метро Тузель", price: "от 14 600 000 сум за м²", href: "https://uysot.uz/gorod-tashkent/novostroyki/avalon-residence-650" },
];

export default function NewBuildDevelopers({ language }: { language: SiteLanguage }) {
  const t = (ru: string, uz: string, en: string) => siteText(language, ru, uz, en);
  return (
    <section aria-label={t("Застройщики и цены", "Quruvchilar va narxlar", "Developers and prices")} className="mb-10">
      <h2 className="mb-4 text-xl font-semibold">{t("Застройщики и цены", "Quruvchilar va narxlar", "Developers and prices")}</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {developers.map(item => (
          <a key={item.name} href={item.href} target="_blank" rel="noopener noreferrer" className="rounded-2xl border border-[#eadde1] bg-white p-5 shadow-sm hover:border-[#781e38]">
            <span className="block font-bold text-[#781e38]">{item.name}</span>
            <span className="mt-1 block text-sm text-[#6c525d]">{item.project}</span>
            <span className="mt-3 block text-lg font-semibold">{item.price}</span>
            <span className="mt-2 block text-sm underline underline-offset-4">{t("Подробнее", "Batafsil", "Details")}</span>
          </a>
        ))}
      </div>
      <p className="mt-3 text-xs text-[#765d67]">{t(`Цены из открытых источников на ${CHECKED}. Это не оферта: наличие и стоимость уточняйте.`, `Narxlar ${CHECKED} holatiga ochiq manbalardan. Bu oferta emas, narxni aniqlashtiring.`, `Prices from public sources as of ${CHECKED}. Not an offer: please confirm availability and price.`)}</p>
      <div className="mt-5 rounded-2xl bg-[#781e38] p-6 text-center text-white">
        <p className="text-lg font-semibold">{t("Подберём профессионально и качественно квартиру любой категории", "Har qanday toifadagi kvartirani professional va sifatli tanlab beramiz", "We will professionally find you an apartment in any category")}</p>
        <a href="tel:+998887519999" className="mt-4 inline-block rounded-full bg-white px-6 py-3 text-xl font-bold text-[#781e38]">📞 +998 88 751 99 99</a>
      </div>
    </section>
  );
}
