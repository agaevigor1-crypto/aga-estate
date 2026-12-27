import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { cache } from "react";
import { readNewsDraft } from "../../lib/instagram-news";
import { cleanSummary } from "../../lib/property-news-summary.mjs";
import { getPropertyNews } from "../../lib/property-news-feed";
import type { PropertyNews } from "../../lib/property-news";
import { getSiteLanguage } from "../../lib/site-language-server";
import { siteText } from "../../lib/site-language";

type Params = { params: Promise<{ id: string }> };

/** The feed keeps 16 stories. Links from older Instagram posts are answered from the saved posts. */
const findStory = cache(async (id: string): Promise<PropertyNews | null> => {
  if (!/^[a-z0-9-]{3,60}$/.test(id)) return null;
  const story = (await getPropertyNews()).find((article) => article.id === id);
  if (story) return story;
  try {
    const saved = await readNewsDraft(id);
    if (!saved || saved.status === "draft") return null;
    const text = saved.caption.split(/\n\s*\n/).find((part) => part.trim() !== saved.title && !/^(?:🔗|💬|Источник|Оригинал|Подробнее|Читать)/u.test(part.trim())) ?? "";
    return { id, title: saved.title, date: saved.published_at.slice(0, 10), publishedAt: saved.published_at,
      summary: cleanSummary(text, saved.title) || undefined, source: { name: saved.source_name, url: saved.source_url } };
  } catch {
    return null;
  }
});

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const story = await findStory((await params).id);
  if (!story) return { title: "Новости недвижимости" };
  // Short announcements with a link to the publisher are for readers, not for search results.
  return { title: story.title, description: story.summary, robots: { index: false, follow: true },
    openGraph: { type: "article", title: story.title, description: story.summary } };
}

export default async function NewsStoryPage({ params }: Params) {
  const story = await findStory((await params).id);
  if (!story) redirect("/news");
  const [language, news] = await Promise.all([getSiteLanguage(), getPropertyNews()]);
  const txt = (ru: string, uz: string, en: string) => siteText(language, ru, uz, en);
  const locale = language === "EN" ? "en-US" : language === "UZ" ? "uz-UZ" : "ru-RU";
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "Asia/Tashkent" }).format(new Date(story.publishedAt ?? story.date));
  const more = news.filter(({ id }) => id !== story.id).slice(0, 4);
  return <main className="bg-[#faf7f7] text-[#25171d]">
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <article>
        <p className="text-sm text-[#66525a]"><time dateTime={story.publishedAt ?? story.date}>{date}</time> · {story.source.name}</p>
        <h1 className="mt-3 text-3xl font-bold leading-tight sm:text-4xl">{language === "UZ" ? story.titleUz ?? story.title : story.title}</h1>
        {story.summary && <p className="mt-5 text-lg leading-8 text-[#4b3540]">{story.summary}</p>}
        <a href={story.source.url} target="_blank" rel="noopener noreferrer" className="mt-6 flex min-h-14 items-center justify-center rounded-xl bg-[#781e38] px-6 py-3 text-center text-lg font-semibold text-white hover:bg-[#651b2d]">{txt("Читать полностью", "To‘liq o‘qish", "Read in full")} · {story.source.name} ↗</a>
      </article>

      <section className="mt-8 rounded-2xl border border-[#e8dce0] bg-white p-5 sm:p-6">
        <h2 className="text-xl font-bold">{txt("Ищете квартиру в Ташкенте?", "Toshkentda kvartira qidiryapsizmi?", "Looking for a flat in Tashkent?")}</h2>
        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          {([["/catalog?category=newbuild", txt("Новостройки", "Yangi qurilishlar", "New builds")], ["/catalog?category=sale", txt("Все квартиры", "Barcha kvartiralar", "All flats")], ["/guides", txt("Полезное", "Foydali", "Guides")]] as const).map(([href, label]) =>
            <Link key={href} href={href} className="flex min-h-12 items-center justify-center rounded-xl border border-[#781e38] px-3 text-center font-semibold text-[#781e38] hover:bg-[#f8edf0]">{label}</Link>)}
        </div>
      </section>

      {more.length > 0 && <section className="mt-8">
        <h2 className="text-xl font-bold">{txt("Ещё новости", "Boshqa yangiliklar", "More news")}</h2>
        <ul className="mt-2 divide-y divide-[#eadde1]">
          {more.map((item) => <li key={item.id}><Link href={`/news/${item.id}`} className="block py-3 leading-6 text-[#781e38] hover:underline">{language === "UZ" ? item.titleUz ?? item.title : item.title}</Link></li>)}
        </ul>
        <Link href="/news" className="mt-2 inline-block py-2 font-semibold text-[#781e38] underline underline-offset-4">{txt("Все новости", "Barcha yangiliklar", "All news")}</Link>
      </section>}
    </div>
  </main>;
}
