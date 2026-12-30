import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import LandingLinks from "../../components/LandingLinks";
import { readFilters } from "../../catalog/filters";
import { getCatalogPage, getLandingStats, type CatalogCard } from "../../lib/catalog-server";
import { landingBySlug, landingCatalogHref, landingIndexed, landingPath, type Landing, type PriceRow } from "../../lib/landing";
import { listingDisplayTitle } from "../../lib/listing-display";
import { loadMortgageSettings } from "../../mortgage/load-settings";
import { formatSheetDate, type MortgageSettings } from "../../mortgage/program-settings";

export const dynamic = "force-dynamic";
type PageProps = { params: Promise<{ slug: string }> };
const siteUrl = "https://www.agaestate.uz";
const money = (value: number) => value.toLocaleString("ru-RU");

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const landing = landingBySlug((await params).slug);
  if (!landing) return { title: "Страница не найдена", robots: { index: false, follow: true } };
  const stats = await getLandingStats();
  const path = `${landingPath}/${landing.slug}`;
  return {
    title: landing.title,
    description: landing.description,
    alternates: { canonical: path },
    // Сбой базы не должен убирать страницу из поиска.
    robots: { index: !stats || landingIndexed(landing, stats[landing.slug]?.count ?? 0), follow: true },
    openGraph: { type: "website", url: siteUrl + path, title: `${landing.title} | A.G.A. Estate`, description: landing.description },
  };
}

async function firstCards(landing: Landing): Promise<CatalogCard[]> {
  try {
    const query = landingCatalogHref(landing).split("?")[1];
    return (await getCatalogPage(readFilters(new URLSearchParams(query)))).items.slice(0, 12);
  } catch (error) {
    console.error("A.G.A Estate: failed to load landing listings", error);
    return [];
  }
}

function Prices({ caption, rows, unit }: { caption: string; rows: PriceRow[]; unit: string }) {
  if (!rows.length) return null;
  return (
    <table className="w-full overflow-hidden rounded-2xl bg-white text-left">
      <caption className="pb-3 text-left text-lg font-semibold">{caption}</caption>
      <thead><tr className="bg-[#f3eaed] text-sm text-[#57434b]"><th scope="col" className="px-4 py-2">Где или что</th><th scope="col" className="px-4 py-2">{unit}</th><th scope="col" className="px-4 py-2">Объявлений</th></tr></thead>
      <tbody>{rows.map(({ name, middle, count }) => <tr key={name} className="border-t border-[#f0e6e9]"><th scope="row" className="px-4 py-3 font-medium">{name}</th><td className="px-4 py-3 font-semibold tabular-nums">{money(middle)}</td><td className="px-4 py-3 tabular-nums text-[#6c525d]">{count}</td></tr>)}</tbody>
    </table>
  );
}

function Programs({ settings }: { settings: MortgageSettings }) {
  const today = new Date().toISOString().slice(0, 10);
  // Программы только для домов одного застройщика здесь не нужны; из похожих тарифов банка берём первый.
  const seen = new Set<string>();
  const programs = settings.programs.filter(item => item.kind === "housing" && !item.developer && !/nrg/i.test(item.name) && (!item.validUntil || item.validUntil >= today))
    .filter(item => { const key = item.bank + item.name.split("·")[0].trim(); return !seen.has(key) && seen.add(key); });
  if (!programs.length) return null;
  return (
    <section className="mt-12">
      <h2 className="text-2xl font-semibold">Ипотечные программы банков</h2>
      <p className="mt-2 text-sm text-[#6c525d]">Данные калькулятора на {formatSheetDate(settings.sheetDate)}. Банк может изменить условия, уточняйте перед заявкой.</p>
      <div className="mt-4 overflow-x-auto rounded-2xl bg-white">
        <table className="w-full min-w-[36rem] text-left">
          <thead><tr className="bg-[#f3eaed] text-sm text-[#57434b]"><th scope="col" className="px-4 py-2">Банк и программа</th><th scope="col" className="px-4 py-2">Взнос от</th><th scope="col" className="px-4 py-2">Срок до</th><th scope="col" className="px-4 py-2">Сумма до</th></tr></thead>
          <tbody>{programs.map(item => <tr key={item.id} className="border-t border-[#f0e6e9]">
            <th scope="row" className="px-4 py-3 font-medium">{item.bank}<span className="block text-sm font-normal text-[#6c525d]">{item.name}</span></th>
            <td className="px-4 py-3 tabular-nums">{Math.min(...item.tariffs.map(tariff => tariff.minDown))}%</td>
            <td className="px-4 py-3 tabular-nums">{item.maxMonths ? `${Math.floor(item.maxMonths / 12)} лет` : "уточнить"}</td>
            <td className="px-4 py-3 tabular-nums">{item.maxLoan ? `${money(item.maxLoan / 1e6)} млн сум` : "уточнить"}</td>
          </tr>)}</tbody>
        </table>
      </div>
      <Link href="/mortgage" className="mt-5 inline-flex min-h-12 items-center rounded-xl bg-[#781e38] px-6 font-semibold text-white hover:bg-[#651b2d]">Рассчитать платёж</Link>
    </section>
  );
}

export default async function LandingPage({ params }: PageProps) {
  const landing = landingBySlug((await params).slug);
  if (!landing) notFound();
  const mortgage = landing.slug === "kvartiry-v-ipoteku";
  const [cards, allStats, settings] = await Promise.all([firstCards(landing), getLandingStats(), mortgage ? loadMortgageSettings() : null]);
  const stats = allStats?.[landing.slug];
  const url = `${siteUrl}${landingPath}/${landing.slug}`;
  const catalog = landingCatalogHref(landing);
  const rent = landing.deal === "rent";
  const unit = rent ? "у.е. в месяц" : "у.е. за м²";
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "BreadcrumbList", itemListElement: [["Главная", siteUrl], ["Недвижимость в Ташкенте", siteUrl + landingPath], [landing.short, url]].map(([name, item], index) => ({ "@type": "ListItem", position: index + 1, name, item })) },
      { "@type": "CollectionPage", name: landing.h1, description: landing.description, url, inLanguage: "ru", mainEntity: { "@type": "ItemList", numberOfItems: cards.length, itemListElement: cards.map((card, index) => ({ "@type": "ListItem", position: index + 1, name: listingDisplayTitle(card), url: `${siteUrl}/property/${card.id}` })) } },
      { "@type": "FAQPage", mainEntity: landing.faq.map(([name, text]) => ({ "@type": "Question", name, acceptedAnswer: { "@type": "Answer", text } })) },
    ],
  };
  return (
    <main lang="ru" className="min-h-screen bg-[#faf7f7] text-[#25171d]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
      <section className="bg-[#28171e] px-5 py-10 text-white sm:py-14">
        <div className="mx-auto max-w-6xl">
          <nav aria-label="Хлебные крошки" className="text-sm text-[#e0b3bf]"><ol className="flex flex-wrap gap-2"><li><Link href="/" className="underline underline-offset-4">Главная</Link></li><li aria-hidden="true">/</li><li><Link href={landingPath} className="underline underline-offset-4">Недвижимость в Ташкенте</Link></li><li aria-hidden="true">/</li><li aria-current="page">{landing.short}</li></ol></nav>
          <h1 className="mt-5 text-balance text-3xl font-semibold sm:text-5xl">{landing.h1}</h1>
          {landing.intro.map(text => <p key={text} className="mt-4 max-w-2xl leading-7 text-[#eadde1]">{text}</p>)}
          {!!stats?.count && <p className="mt-5 text-lg font-semibold">Сейчас на сайте: {money(stats.count)}{stats.from ? `, цены от ${money(stats.from)} у.е.${rent ? " в месяц" : ""}` : ""}</p>}
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href={catalog} className="inline-flex min-h-12 items-center rounded-xl bg-white px-6 font-semibold text-[#781e38]">Смотреть все с фильтрами</Link>
            <a href="tel:+998887519999" className="inline-flex min-h-12 items-center rounded-xl border border-white/40 px-6 font-semibold">+998 88 751 99 99</a>
          </div>
        </div>
      </section>
      <div className="mx-auto max-w-6xl px-5 py-10">
        {settings && <Programs settings={settings} />}
        {!!cards.length && <section className={settings ? "mt-12" : ""}>
          <h2 className="text-2xl font-semibold">{mortgage ? "Квартиры на продажу" : "Свежие объявления"}</h2>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3">
            {cards.map(card => {
              const title = listingDisplayTitle(card);
              return <article key={card.id} className="overflow-hidden rounded-2xl border border-[#eadde1] bg-white"><Link href={`/property/${card.id}`} className="block">
                <div className="aspect-[5/4] bg-[#f3eaed]">{card.photos[0] && <img src={card.photos[0]} alt={title} loading="lazy" className="h-full w-full object-cover" />}</div>
                <div className="p-3 sm:p-4"><p className="text-lg font-bold">{money(card.price)} {card.currency === "USD" ? "у.е." : card.currency}</p><h3 className="mt-1 line-clamp-2 text-sm font-semibold sm:text-base">{title}</h3>
                  <p className="mt-2 text-sm text-[#6c525d]">{[card.rooms > 0 && `${card.rooms} комн.`, card.area > 0 && `${card.area} м²`, card.floor > 0 && `${card.floor}/${card.totalFloors || "?"} этаж`].filter(Boolean).join(", ")}</p></div>
              </Link></article>;
            })}
          </div>
          <Link href={catalog} className="mt-6 inline-flex min-h-12 items-center rounded-xl bg-[#781e38] px-6 font-semibold text-white hover:bg-[#651b2d]">Показать все объявления</Link>
        </section>}
        {stats && (stats.byRooms.length > 0 || stats.byDistrict.length > 0) && <section className="mt-12">
          <h2 className="text-2xl font-semibold">Цены по объявлениям сайта</h2>
          <p className="mt-2 max-w-2xl text-sm text-[#6c525d]">Середина цен: половина объявлений дешевле, половина дороже. Это цены продавцов, а не сделок. Строки, где меньше трёх объявлений, не показываем.</p>
          <div className="mt-5 grid items-start gap-6 md:grid-cols-2"><Prices caption="По районам" rows={stats.byDistrict} unit={unit} /><Prices caption="По числу комнат" rows={stats.byRooms} unit={unit} /></div>
        </section>}
        <section className="mt-12"><h2 className="text-2xl font-semibold">Что проверить</h2><ul className="mt-4 max-w-3xl list-disc space-y-3 pl-5 leading-7">{landing.checks.map(text => <li key={text}>{text}</li>)}</ul></section>
        <section className="mt-12 max-w-3xl"><h2 className="text-2xl font-semibold">Частые вопросы</h2>{landing.faq.map(([question, answer]) => <div key={question} className="mt-6"><h3 className="text-lg font-semibold">{question}</h3><p className="mt-2 leading-7 text-[#4b3540]">{answer}</p></div>)}</section>
        <section className="mt-12"><h2 className="text-2xl font-semibold">Полезное по теме</h2><ul className="mt-4 space-y-1">{landing.links.map(([href, label]) => <li key={href}><Link href={href} className="inline-flex min-h-11 items-center font-semibold text-[#781e38] underline underline-offset-4">{label}</Link></li>)}</ul></section>
        <section className="mt-10"><h2 className="text-2xl font-semibold">Ещё в Ташкенте</h2><LandingLinks current={landing.slug} className="mt-4" /></section>
      </div>
    </main>
  );
}
