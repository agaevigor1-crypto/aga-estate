import type { Metadata } from "next";
import Link from "next/link";
import Inspection from "./InspectionClient";

const siteUrl = "https://www.agaestate.uz";
const pageUrl = siteUrl + "/guides/checklist-osmotra-kvartiry";

export const metadata: Metadata = {
  title: "Как осмотреть квартиру перед покупкой: чек-лист",
  description: "Чек-лист для покупки квартиры в Узбекистане: материалы, документы, оплата через эскроу-счёт, риск долгостроя и вопросы продавцу или застройщику.",
  alternates: { canonical: "/guides/checklist-osmotra-kvartiry" },
  openGraph: {
    type: "article",
    url: pageUrl,
    title: "Чек-лист осмотра квартиры перед покупкой | A.G.A. Estate",
    description: "Чек-лист для покупки квартиры в Узбекистане: материалы, документы, оплата через эскроу-счёт, риск долгостроя и вопросы продавцу или застройщику.",
  },
};

const articleData = {
  "@context": "https://schema.org",
  "@type": "Article",
  headline: "Чек-лист осмотра квартиры перед покупкой",
  description: "Чек-лист для покупки квартиры в Узбекистане: материалы, документы, оплата через эскроу-счёт, риск долгостроя и вопросы продавцу или застройщику.",
  mainEntityOfPage: pageUrl,
  datePublished: "2026-12-15",
  dateModified: "2026-12-24",
  inLanguage: "ru-UZ",
  author: { "@id": siteUrl + "/#organization" },
  publisher: { "@id": siteUrl + "/#organization" },
};

const breadcrumbData = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Главная", item: siteUrl },
    { "@type": "ListItem", position: 2, name: "Полезное и нужное", item: siteUrl + "/guides" },
    { "@type": "ListItem", position: 3, name: "Чек-лист осмотра квартиры", item: pageUrl },
  ],
};

const tips = [
  ["Сначала документы, потом задаток.", "Попросите свежую выписку и сверьте владельца, адрес и площадь."],
  ["Не платите всю сумму мимо банка.", "Деньги за готовую квартиру проходят через эскроу-счёт, продавец получает их после нотариуса."],
  ["Приходите дважды.", "Днём видны свет и дефекты, вечером слышны соседи, дорога и двор."],
  ["Считайте полную цену.", "Прибавьте ремонт, оформление, парковку и ежемесячные платежи."],
  ["Вас торопят? Возьмите паузу.", "Скидка «только сегодня» и перевод на личную карту — повод всё перепроверить."],
] as const;

export default async function ApartmentViewingGuidePage({ searchParams }: {
  searchParams: Promise<{ listing?: string | string[]; mode?: string | string[] }>;
}) {
  const { listing, mode } = await searchParams;
  const id = typeof listing === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(listing) ? listing : "";
  const initialMode = mode === "build" ? "build" : "ready";
  return (
    <main lang="ru" className="min-h-screen bg-[#faf7f7] text-[#25171d]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(articleData).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbData).replace(/</g, "\\u003c") }} />
      <article className="mx-auto max-w-6xl px-4 py-7 sm:px-6 sm:py-10">
        <nav aria-label="Хлебные крошки" className="mb-6 flex flex-wrap gap-2 text-sm text-[#705963]">
          <Link href="/">Главная</Link> › <Link href="/guides">Полезное</Link> ›
          <span aria-current="page">Осмотр квартиры</span>
        </nav>
        <h1 className="max-w-3xl text-3xl font-bold leading-tight sm:text-5xl">Чек-лист осмотра квартиры перед покупкой</h1>
        <p className="mt-4 max-w-3xl leading-7 text-[#57434b]">Отмечайте, что проверили и что вызывает сомнения. В конце получите список вопросов продавцу или застройщику.</p>
        {id && <Link href={`/property/${id}`} className="mt-3 inline-block text-sm font-semibold text-[#781e38] underline">← Вернуться к объявлению</Link>}
        <section aria-labelledby="tips" className="my-6 rounded-2xl border border-[#e8dce0] bg-white p-5 sm:p-6">
          <h2 id="tips" className="text-xl font-bold">Пять главных советов</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 leading-7 marker:font-semibold marker:text-[#781e38]">
            {tips.map(([title, text]) => <li key={title}><strong>{title}</strong> <span className="text-[#59454d]">{text}</span></li>)}
          </ol>
        </section>
        <Inspection key={id + initialMode} listing={id} initialMode={initialMode} />
        <div className="my-6 max-w-3xl space-y-3 text-sm leading-6 text-[#65515a]">
          <p>Чек-лист помогает подготовиться, но не заменяет юриста, нотариуса и инженера. Прочность дома и сейсмостойкость оценивает инженер.</p>
          <p>Правила сверены <time dateTime="2026-12-24">24 декабря 2026 года</time>. Перед подписанием проверьте действующую редакцию на LexUZ. Для услуг my.gov.uz может потребоваться вход.</p>
          <p>Новый закон об эскроу для новостроек Сенат одобрил 9 декабря 2026 года, на дату сверки сообщений о его подписании нет. <Link href="/guides#new-2027" className="font-semibold text-[#781e38] underline underline-offset-4">Что изменится в 2027 году</Link></p>
        </div>
        <section className="mt-8 rounded-2xl bg-[#28171e] p-6 text-white sm:p-8">
          <h2 className="text-2xl font-semibold">После просмотра сравните варианты</h2>
          <p className="mt-3 leading-7 text-[#dfcbd1]">Для каждого объекта сохраните цену, число комнат, площадь, этаж, состояние, что остаётся в квартире, расходы по дому и ответы продавца. Так проще сопоставить объявления по одинаковым пунктам.</p>
          <div className="mt-5 flex flex-wrap gap-4 text-sm font-semibold">
            <Link href="/catalog" className="rounded-full bg-white px-5 py-3 text-[#781e38] hover:bg-[#f8e8ed]">Перейти в каталог →</Link>
            <Link href="/rayony" className="rounded-full border border-white/40 px-5 py-3 text-white hover:bg-white/10">Смотреть объекты по районам →</Link>
          </div>
        </section>
      </article>
    </main>
  );
}
