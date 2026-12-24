import { telegramChannel } from "../lib/social-links";
import type { Metadata } from "next";
import Link from "next/link";
import { getDeveloperPromotions, getPropertyNews } from "../lib/property-news-feed";
import { getSiteLanguage } from "../lib/site-language-server";
import { siteText } from "../lib/site-language";

export const metadata: Metadata = {
  title: "Новости недвижимости | A.G.A. Estate",
  description: "Новости рынка недвижимости Узбекистана со ссылками на первоисточники.",
};

export default async function NewsPage() {
  const [propertyNews, promotions] = await Promise.all([getPropertyNews(), getDeveloperPromotions()]);
  const language = await getSiteLanguage();
  const locale = language === "EN" ? "en-US" : language === "UZ" ? "uz-UZ" : "ru-RU";
  const dateLocaleFormat = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "Asia/Tashkent" });
  const publicationLocaleFormat = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Tashkent" });
  return (
    <>
      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
        <h1 className="text-3xl font-semibold text-[#252020] sm:text-5xl">{siteText(language, "Новости недвижимости", "Ko‘chmas mulk yangiliklari", "Real estate news")}</h1>
        <a href={telegramChannel} className="mt-4 inline-block text-sm font-semibold text-[#781e38] underline underline-offset-4">{siteText(language, "Канал A.G.A. Estate в Telegram", "A.G.A. Estate Telegram kanali", "A.G.A. Estate on Telegram")}</a>
        <div className="mt-8 divide-y divide-[#eadde1] border-y border-[#eadde1]">
          {propertyNews.map((article) => (
            <article key={article.id} id={article.id} className="scroll-mt-40 py-7 sm:py-9">
              <time dateTime={article.publishedAt ?? article.date} className="text-xs text-[#66525a]">
                {article.publishedAt
                  ? publicationLocaleFormat.format(new Date(article.publishedAt))
                  : dateLocaleFormat.format(new Date(article.date))}
              </time>
              <h2 className="mt-2 text-xl font-semibold text-[#252020] sm:text-2xl"><Link href={`/news/${article.id}`} className="hover:text-[#781e38] hover:underline">{language === "UZ" ? article.titleUz ?? article.title : article.title}</Link></h2>
              {article.summary && <p className="mt-3 max-w-prose leading-7 text-[#4b3540]">{article.summary}</p>}
              <a href={article.source.url} className="mt-4 inline-block text-sm font-semibold text-[#781e38] underline underline-offset-4">
                {siteText(language, "Источник:", "Manba:", "Source:")} {article.source.name}
              </a>
            </article>
          ))}
        </div>
        <aside className="mt-6 rounded-xl border border-[#eadde1] bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#a34d68]">{siteText(language, "Покупателям", "Xaridorlarga", "For buyers")}</p>
          <h2 className="mt-2 text-lg font-semibold text-[#28171e]">{siteText(language, "Готовитесь к просмотру квартиры?", "Kvartirani ko‘rishga tayyorlanyapsizmi?", "Preparing for an apartment viewing?")}</h2>
          <p className="mt-2 text-sm leading-6 text-[#66525a]">{siteText(language, "Сохраните практический чеклист и сравнивайте объекты по одним и тем же пунктам.", "Amaliy ro‘yxatni saqlang va obyektlarni bir xil mezonlar bo‘yicha solishtiring.", "Save the practical checklist and compare properties using the same criteria.")}</p>
          <a href="/guides/checklist-osmotra-kvartiry" className="mt-3 inline-block text-sm font-semibold text-[#781e38] underline underline-offset-4">{siteText(language, "Открыть чеклист осмотра →", "Ko‘rik ro‘yxatini ochish →", "Open viewing checklist →")}</a>
        </aside>
        <section id="promotions" aria-labelledby="promotions-heading" className="mt-8 scroll-mt-40 rounded-2xl border border-[#eadde1] bg-[#fff8fa] p-5 sm:p-7">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
            <h2 id="promotions-heading" className="text-xl font-semibold text-[#781e38] sm:text-2xl">{siteText(language, "Акции застройщиков", "Quruvchilar aksiyalari", "Developer offers")}</h2>
            <a href="https://nrg-bi.uz/uz-ru/promotion" className="text-sm text-[#781e38] underline underline-offset-4">{siteText(language, "Все акции NRG‑BI", "Barcha NRG‑BI aksiyalari", "All NRG‑BI offers")}</a>
          </div>
          {promotions.length > 0 ? (
            <ul className="mt-2 divide-y divide-[#eadde1]">
              {promotions.map((promo) => (
                <li key={promo.url} className="py-3">
                  <a href={promo.url} className="font-medium text-[#30212a] hover:underline focus-visible:underline">
                    {promo.title}
                  </a>
                  <p className="mt-1 text-sm text-[#66525a]">NRG‑BI · {siteText(language, "до", "gacha", "until")} <time dateTime={promo.endsOn}>{dateLocaleFormat.format(new Date(promo.endsOn))}</time></p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-[#66525a]">{siteText(language, "Действующие предложения можно проверить на сайте NRG‑BI.", "Amaldagi takliflarni NRG‑BI saytida tekshiring.", "Check current offers on the NRG‑BI website.")}</p>
          )}
        </section>
      </main>
    </>
  );
}
