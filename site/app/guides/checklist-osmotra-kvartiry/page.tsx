import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "../../components/SiteHeader";

const siteUrl = "https://www.agaestate.uz";
const pageUrl = siteUrl + "/guides/checklist-osmotra-kvartiry";

export const metadata: Metadata = {
  title: "Как осмотреть квартиру перед покупкой: чеклист",
  description: "Практический чеклист для просмотра квартиры: планировка, состояние, дом и вопросы продавцу. Сравните подходящие объекты в каталоге A.G.A. Estate.",
  alternates: { canonical: "/guides/checklist-osmotra-kvartiry" },
  openGraph: {
    type: "article",
    url: pageUrl,
    title: "Чеклист осмотра квартиры перед покупкой | A.G.A. Estate",
    description: "Что проверить в квартире и доме, какие вопросы задать продавцу и как сравнить варианты после просмотра.",
  },
};

const articleData = {
  "@context": "https://schema.org",
  "@type": "Article",
  headline: "Чеклист осмотра квартиры перед покупкой",
  description: "Практический порядок осмотра квартиры и список вопросов для продавца.",
  mainEntityOfPage: pageUrl,
  datePublished: "2026-12-15",
  dateModified: "2026-12-15",
  inLanguage: "ru-UZ",
  author: { "@id": siteUrl + "/#organization" },
  publisher: { "@id": siteUrl + "/#organization" },
};

const breadcrumbData = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Главная", item: siteUrl },
    { "@type": "ListItem", position: 2, name: "Каталог недвижимости", item: siteUrl + "/catalog" },
    { "@type": "ListItem", position: 3, name: "Чеклист осмотра квартиры", item: pageUrl },
  ],
};

const checklist = [
  {
    title: "До просмотра",
    items: [
      "Сверьте с объявлением район, адрес или ориентир, число комнат, площадь, этаж и этажность дома. Запишите то, что нужно уточнить на месте.",
      "Уточните, что входит в цену: мебель, техника, парковочное место или другие предметы, указанные продавцом.",
      "Попросите подтвердить время встречи и контакт человека, который покажет объект.",
    ],
  },
  {
    title: "Подойдите к дому",
    items: [
      "Оцените состояние подъезда, входной группы, лифта и общих зон. Отметьте, что именно увидели, без догадок о причинах.",
      "Посмотрите, удобно ли подойти к дому и найти нужный подъезд. Если для вас важны шум, парковка или транспорт, проверьте это лично в подходящее время.",
      "Спросите, какие регулярные расходы относятся к дому и где можно уточнить их размер.",
    ],
  },
  {
    title: "Осмотрите квартиру",
    items: [
      "Сопоставьте фактическую планировку с фотографиями и описанием. Проверьте, удобно ли расставить вашу мебель и хватает ли мест для хранения.",
      "Осмотрите окна, двери, стены и потолок. Обратите внимание на видимые следы влаги, трещины, запахи и состояние отделки; при сомнениях попросите пояснение.",
      "Проверьте при обычном использовании свет, воду, слив, вентиляцию и доступные выключатели. Не разбирайте оборудование и не вмешивайтесь в инженерные системы.",
      "Оцените естественное освещение и уровень шума в комнатах. Запишите время осмотра: впечатление от света и шума может меняться в течение дня.",
    ],
  },
  {
    title: "Задайте продавцу вопросы",
    items: [
      "Какие особенности или неисправности продавец считает важным сообщить?",
      "Что остаётся в квартире после продажи, а что продавец заберёт?",
      "Когда можно будет передать квартиру и какие условия по срокам нужно заранее обсудить?",
      "Какие сведения о доме, ремонте и расходах продавец может подтвердить документами или квитанциями?",
      "Какие пункты объявления требуют уточнения: площадь, этаж, состояние, комплектация или цена?",
    ],
  },
];

export default function ApartmentViewingGuidePage() {
  return (
    <main className="min-h-screen bg-[#faf7f7] text-[#25171d]">
      <SiteHeader />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(articleData).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbData).replace(/</g, "\\u003c") }} />
      <article className="mx-auto max-w-4xl px-5 py-10 sm:px-6 sm:py-14">
        <nav aria-label="Хлебные крошки" className="mb-7 text-sm text-[#806b74]">
          <ol className="flex flex-wrap items-center gap-2">
            <li><Link href="/" className="hover:text-[#8b304c] hover:underline">Главная</Link></li>
            <li aria-hidden="true">›</li>
            <li><Link href="/catalog" className="hover:text-[#8b304c] hover:underline">Каталог</Link></li>
            <li aria-hidden="true">›</li>
            <li aria-current="page">Чеклист осмотра квартиры</li>
          </ol>
        </nav>
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#a34d68]">Полезное · A.G.A. Estate</p>
        <h1 className="mt-3 text-3xl font-semibold leading-tight sm:text-5xl">Чеклист осмотра квартиры перед покупкой</h1>
        <p className="mt-5 max-w-3xl text-base leading-7 text-[#5f4b54]">
          На просмотре легко забыть важные детали. Идите по одному списку: сначала сравните объявление с объектом, затем осмотрите квартиру и дом, а после встречи запишите ответы продавца.
        </p>
        <div className="mt-6 rounded-xl border border-[#eadde1] bg-white p-4 text-sm leading-6 text-[#66525a]">
          Этот список помогает организовать просмотр и сравнить варианты. Он не заменяет отдельную техническую проверку объекта и уточнение условий сделки у профильных специалистов.
        </div>

        <div className="mt-8 space-y-7">
          {checklist.map((section, index) => (
            <section key={section.title} className="rounded-2xl border border-[#eadde1] bg-white p-5 shadow-sm sm:p-7">
              <h2 className="text-xl font-semibold sm:text-2xl"><span className="mr-2 text-[#a34d68]">0{index + 1}</span>{section.title}</h2>
              <ul className="mt-4 space-y-3">
                {section.items.map((item) => (
                  <li key={item} className="flex gap-3 leading-7 text-[#4b3540]">
                    <span aria-hidden="true" className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#a34d68]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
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
