import type { Metadata } from "next";
import SiteHeader from "../components/SiteHeader";
import { getPropertyNews } from "../lib/property-news-feed";

export const metadata: Metadata = {
  title: "Новости недвижимости | A.G.A. Estate",
  description: "Новости рынка недвижимости Узбекистана со ссылками на первоисточники.",
};

const dateFormat = new Intl.DateTimeFormat("ru-RU", {
  dateStyle: "long",
  timeZone: "Asia/Tashkent",
});

export default async function NewsPage() {
  const propertyNews = await getPropertyNews();
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
        <h1 className="text-3xl font-semibold text-[#252020] sm:text-5xl">Новости недвижимости</h1>
        <div className="mt-8 divide-y divide-[#eadde1] border-y border-[#eadde1]">
          {propertyNews.map((article) => (
            <article key={article.id} id={article.id} className="scroll-mt-40 py-7 sm:py-9">
              <time dateTime={article.date} className="text-sm text-[#66525a]">
                {dateFormat.format(new Date(article.date))}
              </time>
              <h2 className="mt-2 text-xl font-semibold text-[#252020] sm:text-2xl">{article.title}</h2>
              {article.summary && <p className="mt-3 max-w-prose leading-7 text-[#4b3540]">{article.summary}</p>}
              <a href={article.source.url} className="mt-4 inline-block text-sm font-semibold text-[#781e38] underline underline-offset-4">
                Источник: {article.source.name}
              </a>
            </article>
          ))}
        </div>
      </main>
    </>
  );
}
