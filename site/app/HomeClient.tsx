"use client";

import ListingSearchField from "./components/ListingSearchField";
import { LocationFields, emptyLocation } from "./components/LocationFields";
import Link from "next/link";
import HeroSkyline from "./components/HeroSkyline";
import SpecialOffersTicker from "./components/SpecialOffersTicker";
import { socialLinks, telegramChannel } from "./lib/social-links";
import type { PropertyNews } from "./lib/property-news";
import type { PublicProperty } from "./lib/public-properties";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useSiteLanguage } from "./components/SiteLanguage";
import { districtText } from "./lib/site-language";
import { NewYearBanner, NewYearRibbon } from "./components/NewYear2027";
import JournalHome from "./components/JournalHome";
import LandingLinks from "./components/LandingLinks";
import { journalPath, type factOfDay } from "./guides/zhurnal/journal";
import { NewYearHeroDecor } from "./components/NewYearDecor";

type Category = "sale" | "rent" | "newbuild" | "houses" | "commercial";
type ListingPreview = Pick<PublicProperty, "id" | "title" | "price" | "currency" | "district" | "area" | "rooms"> & {
  photo?: string;
  cadastralVerified: boolean;
};

const types: Category[] = ["sale", "rent", "newbuild", "houses", "commercial"];

const translations = {
  RU: {
    tagline: "НЕДВИЖИМОСТЬ ТАШКЕНТА",
    nav: ["Продажа", "Аренда", "Новостройки", "Дома", "Коммерческие помещения"],
    title: "Найдите пространство",
    accent: "для новой жизни",
    subtitle:
      "Недвижимость Ташкента. Проверенные предложения, удобный поиск и профессиональное сопровождение.",
    developerHeading: "Официальные сайты девелоперов-партнёров",
    developerNote: "Проекты и рендеры",
    search: "Найти недвижимость",
    location: "Район или ориентир",
    all: "Все районы",
    categories: ["Продажа", "Аренда", "Новостройки", "Дома", "Коммерческие помещения"],
    section: "Найдите свой вариант",
    sectionText: "Выберите категорию недвижимости",
    contact: "Связаться с нами",
    button: "Подобрать объект",
    footer: "Ваш надёжный партнёр в недвижимости.",
  },
  UZ: {
    tagline: "TOSHKENT KO'CHMAS MULKI",
    nav: ["Sotuv", "Ijara", "Yangi qurilishlar", "Hovlilar", "Tijorat binolari"],
    title: "Yangi makon toping",
    accent: "yangi hayot uchun",
    subtitle:
      "Toshkent ko'chmas mulki. Ishonchli takliflar, qulay qidiruv va professional xizmat.",
    developerHeading: "Hamkor quruvchilarning rasmiy saytlari",
    developerNote: "Loyihalar va renderlar",
    search: "Ko'chmas mulkni izlash",
    location: "Tuman yoki mo'ljal",
    all: "Barcha tumanlar",
    categories: ["Sotuv", "Ijara", "Yangi qurilishlar", "Hovlilar", "Tijorat binolari"],
    section: "O'z variantingizni toping",
    sectionText: "Ko'chmas mulk turini tanlang",
    contact: "Biz bilan bog'lanish",
    button: "Taklif tanlash",
    footer: "Ko'chmas mulk bo'yicha ishonchli hamkoringiz.",
  },
  EN: {
    developerHeading: "Official developer partner websites",
    developerNote: "Projects and renderings",
    tagline: "TASHKENT REAL ESTATE",
    nav: ["For sale", "Rent", "New builds", "Houses", "Commercial properties"],
    title: "Find your space",
    accent: "for a new life",
    subtitle: "Tashkent real estate. Verified listings, easy search and professional support.",
    search: "Find property",
    location: "District or landmark",
    all: "All districts",
    categories: ["For sale", "Rent", "New builds", "Houses", "Commercial properties"],
    section: "Find the right property",
    sectionText: "Choose a property category",
    contact: "Contact us",
    button: "Find a property",
    footer: "Your trusted real estate partner.",
  },
};

export default function HomeClient({ latestNews, tickerNews, latestProperties, journalFact, showNewYear, newYearOfferIds }: {
  latestNews: PropertyNews[];
  tickerNews: PropertyNews[];
  latestProperties: ListingPreview[];
  journalFact: ReturnType<typeof factOfDay>;
  showNewYear: boolean;
  newYearOfferIds: string[];
}) {
  const router = useRouter();
  const { language: lang } = useSiteLanguage();
  const [category, setCategory] = useState<Category>("sale");
  const [location, setLocation] = useState(emptyLocation);
  const t = translations[lang];
  const developerLinks = [
    { name: "MURAD BUILDINGS", href: "https://mbc.uz/", label: lang === "RU" ? "Официальный сайт" : lang === "EN" ? "Official website" : "Rasmiy sayt" },
    { name: "NRG-BI", href: "https://nrg-bi.uz/uz-ru", label: lang === "RU" ? "Официальный сайт" : lang === "EN" ? "Official website" : "Rasmiy sayt" },
    { name: "MILLENNIUM HOUSE", href: "https://millenniumhouse.uz/", label: lang === "RU" ? "Официальный сайт" : lang === "EN" ? "Official website" : "Rasmiy sayt" },
    { name: "AVALON RESIDENCE", href: "https://aparto.uz/uz-cyrl/new-buildings/avalon-residence-329", label: lang === "RU" ? "Карточка проекта" : lang === "EN" ? "Project page" : "Loyiha sahifasi" },
  ];

  function openCatalog(selectedCategory: Category = category) {
    const params = new URLSearchParams();
    params.set("category", selectedCategory);
    for (const [key,value] of Object.entries(location)) if (value) params.set(key,value);
    router.push(`/catalog?${params.toString()}`);
  }

  return (
    <main className="min-h-screen bg-[#faf8f7] text-[#252020]">

      {tickerNews.length > 0 && (
        <section aria-label={lang === "UZ" ? "Ko‘chmas mulk yangiliklari" : lang === "EN" ? "Real estate news" : "Новости недвижимости"}
          className="flex h-11 items-center gap-3 overflow-hidden border-b border-white/10 bg-[#171717] px-4 text-xs text-white sm:px-6">
          <Link href="/news" className="shrink-0 font-semibold text-white underline underline-offset-2">
            {lang === "UZ" ? "Yangiliklar" : lang === "EN" ? "News" : "Новости"}
          </Link>
          <div className="group min-w-0 flex-1 overflow-hidden" tabIndex={0}>
            <div className="news-ticker-track flex w-max items-center" aria-live="off">
              {[0, 1].map(copy => (
                <div key={copy} className="flex shrink-0 items-center" aria-hidden={copy === 1}>
                  {tickerNews.map(article => (
                    <Link key={`${copy}-${article.id}`} href={`/news#${article.id}`}
                      tabIndex={copy === 0 ? undefined : -1}
                      className="px-5 text-white hover:underline focus-visible:underline">
                      {lang === "UZ" ? article.titleUz ?? article.title : article.title} ({article.source.name})
                    </Link>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="estate-city-hero aga-winter-hero aga-winter-home relative overflow-hidden bg-[#28171e]">
        <HeroSkyline lang={lang} />
        <NewYearHeroDecor />

        <div className="relative z-[2] mx-auto grid max-w-7xl gap-8 px-6 pb-36 pt-10 sm:pb-28 lg:grid-cols-2 lg:items-center lg:pt-14">
          <div>
            <div className="mb-7 text-xs font-semibold tracking-[0.3em] text-[#d7aab5]">
              {t.tagline}
            </div>
            <h1 className="max-w-2xl text-5xl font-light leading-tight text-white md:text-7xl">
              {t.title}
              <span className="mt-2 block font-semibold text-[#d6a1af]">{t.accent}</span>
            </h1>
            <p className="mt-7 max-w-xl text-base leading-8 text-white/65">{t.subtitle}</p>
            <div className="mt-5 max-w-xl"><ListingSearchField variant="hero" /></div>
            <div className="mt-7 max-w-xl">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-white/75">{t.developerHeading}</h2>
                <span className="text-[10px] text-white/45">{t.developerNote}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {developerLinks.map((developer) => (
                  <a key={developer.name} href={developer.href} target="_blank" rel="noreferrer"
                    className="group flex min-h-14 items-center justify-between gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 transition hover:border-[#d6a1af]/70 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d6a1af]">
                    <span>
                      <span className="block text-xs font-semibold tracking-wide text-white">{developer.name}</span>
                      <span className="mt-1 block text-[10px] text-white/55">{developer.label}</span>
                    </span>

                  </a>
                ))}
              </div>
            </div>
            <div className="mt-9 flex items-center gap-4 text-sm text-white/60">
              <span className="h-px w-12 bg-[#c28b9b]" />
              A.G.A ESTATE
            </div>
          </div>

          <div className="rounded-3xl border border-white/20 bg-[#221621]/80 p-7 shadow-2xl backdrop-blur-sm">
            <div className="mb-6 text-xl font-medium text-white">{t.search}</div>

            <div className="grid grid-cols-2 gap-3">
              {t.categories.map((item, index) => (
                <button
                  key={item}
                  onClick={() => {
                    const selected = types[index];
                    setCategory(selected);
                    openCatalog(selected);
                  }}
                  className={`rounded-xl border px-3 py-4 text-sm transition ${
                    category === types[index]
                      ? "border-[#d6a1af] bg-[#651b2d] text-white"
                      : "border-white/15 bg-white/5 text-white/75 hover:bg-white/10"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>

            <div className="mt-4 grid gap-2 text-white">
              <LocationFields value={location} change={setLocation} className="mt-1 w-full rounded-xl border border-white/15 bg-[#3b2930] p-3 text-white" />
            </div>

            <button
              onClick={() => openCatalog()}
              className="mt-5 w-full rounded-xl bg-[#b66d80] px-5 py-4 font-semibold text-white transition hover:bg-[#c27e90]"
            >
              {t.button}
            </button>
            <Link href="/mortgage" className="mt-3 flex justify-center rounded-xl border border-white/20 px-4 py-3 text-sm font-semibold text-white hover:bg-white/10">
              {lang === "RU" ? "Калькулятор ипотеки" : lang === "EN" ? "Mortgage calculator" : "Ipoteka kalkulyatori"}
            </Link>
            <p className="mt-3 text-xs leading-5 text-white/60">
              {lang === "RU"
                ? "Результаты поиска будут показаны в каталоге актуальных объявлений."
                : lang === "EN" ? "Search results will appear in the current listings catalog." : "Qidiruv natijalari e'lonlar katalogida ko'rsatiladi."}
            </p>
          </div>
        </div>
      </section>

      {showNewYear && (
        <div className="px-4 sm:px-6">
          <NewYearBanner language={lang} hasOffers={newYearOfferIds.length > 0} />
        </div>
      )}

      <section aria-labelledby="journal-heading" className="mx-auto max-w-7xl px-4 pt-8 sm:px-6">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="journal-heading" className="text-2xl font-semibold md:text-3xl">{lang === "UZ" ? "A.G.A. jurnali" : lang === "EN" ? "A.G.A. Journal" : "Журнал A.G.A."}</h2>
          <Link href={journalPath} className="font-semibold text-[#8b304c] hover:underline">{lang === "UZ" ? "Barchasi (RU)" : lang === "EN" ? "All (RU)" : "Все статьи"}</Link>
        </div>
        <JournalHome lang={lang} fact={journalFact} />
      </section>

      {latestProperties.length > 0 && (
        <section aria-labelledby="latest-listings-heading" className="mx-auto max-w-7xl px-6 py-8 md:py-10">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="latest-listings-heading" className="text-2xl font-semibold md:text-3xl">
              {lang === "UZ" ? "Yangi e’lonlar" : lang === "EN" ? "Latest listings" : "Свежие объявления"}
            </h2>
            <Link href="/catalog" className="font-semibold text-[#8b304c] hover:underline">
              {lang === "UZ" ? "Barcha e’lonlar" : lang === "EN" ? "All listings" : "Все объявления"}
            </Link>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {latestProperties.map((property) => {
              const details = [
                districtText(lang, property.district),
                property.area > 0 ? `${property.area} м²` : "",
                property.rooms > 0 ? `${property.rooms} ${lang === "UZ" ? "xona" : lang === "EN" ? "rooms" : "комн."}` : "",
              ].filter(Boolean).join(" · ");
              return (
                <Link key={property.id} href={`/property/${property.id}`} className="group overflow-hidden rounded-2xl border border-[#eadde1] bg-white transition-shadow hover:shadow-md focus-visible:outline-[#8b304c]">
                  <div className="aspect-[16/10] overflow-hidden bg-[#f5e9ed]">
                    {property.photo ? (
                      // Public listing photos come from storage, as in the catalog.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={property.photo} alt="" loading="lazy" className="h-full w-full object-cover" />
                    ) : (
                      <div className="grid h-full place-items-center text-sm text-[#806b74]">
                        {lang === "UZ" ? "Surat yo‘q" : lang === "EN" ? "No photo" : "Нет фото"}
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    {newYearOfferIds.includes(property.id) && <NewYearRibbon language={lang} />}
                    <p className="text-xl font-bold text-[#28171e]">
                      {property.price.toLocaleString(lang === "UZ" ? "uz-UZ" : lang === "EN" ? "en-US" : "ru-RU")} {property.currency === "USD" && lang === "RU" ? "у.е." : property.currency}
                    </p>
                    {property.cadastralVerified && <span className="mt-1 inline-block rounded-full bg-emerald-100 px-2 py-1 text-xs font-bold text-emerald-900" title={lang === "UZ" ? "Obyekt kadastr reyestri bilan solishtirilgan" : lang === "EN" ? "Number and address manually checked by a moderator" : "Модератор сверил номер и адрес с источником. Это не гарантия юридической чистоты."}>{lang === "UZ" ? "TEKSHIRILDI" : lang === "EN" ? "VERIFIED" : "КАДАСТР СВЕРЕН"}</span>}
                    <h3 className="mt-1 line-clamp-2 font-semibold group-hover:underline">{property.title}</h3>
                    {details && <p className="mt-2 text-sm text-[#806b74]">{details}</p>}
                  </div>
                </Link>
              );
            })}
          </div>
          <div className="mt-6 flex justify-center">
            <Link href="/catalog" className="rounded-full bg-[#7a1f3d] px-8 py-3 text-base font-bold text-white shadow-sm hover:bg-[#651b2d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8b304c]">
              {lang === "UZ" ? "Yana e’lonlar" : lang === "EN" ? "More listings" : "Ещё объявления"} <span aria-hidden="true">→</span>
            </Link>
          </div>
        </section>
      )}

      <section className="mx-auto max-w-7xl px-6 pb-8 pt-4">
          <aside aria-labelledby="hero-news-heading" className="rounded-3xl bg-[#28171e] p-5 text-[#fff5f8]">
            <h2 id="hero-news-heading" className="text-lg font-semibold tracking-tight text-[#fff5f8]">
              {lang === "UZ" ? "Ko‘chmas mulk yangiliklari" : lang === "EN" ? "Real estate news" : "Новости недвижимости"}
            </h2>
            {latestNews.length > 0 && (
              <ul className="mt-2 divide-y divide-white/15">
                {latestNews.map((article) => (
                  <li key={article.id}>
                    <Link href={`/news#${article.id}`} className="block py-3 text-sm leading-snug hover:text-[#ffd5e4] hover:underline focus-visible:underline">
                      <span className="mb-1 block text-xs font-medium text-[#e5b8c9]">{article.source.name}</span>
                      {lang === "UZ" ? article.titleUz ?? article.title : article.title}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 border-t border-white/15 pt-2 text-sm font-semibold text-[#ffd5e4]">
              <Link href="/news" className="py-1 underline-offset-4 hover:underline focus-visible:underline">
                {lang === "UZ" ? "Barcha yangiliklar" : lang === "EN" ? "All news" : "Все новости"}
              </Link>
              <Link href="/news#promotions" className="py-1 underline-offset-4 hover:underline focus-visible:underline">
                {lang === "UZ" ? "Aksiyalar" : lang === "EN" ? "Special offers" : "Акции"}
              </Link>
              <a href={telegramChannel} className="py-1 underline-offset-4 hover:underline focus-visible:underline">
                {lang === "UZ" ? "Telegram kanali" : lang === "EN" ? "Telegram channel" : "Канал в Telegram"}
              </a>
            </div>
          </aside>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-20">
        <div className="text-xs font-semibold tracking-[0.25em] text-[#8b5362]">A.G.A ESTATE</div>
        <h2 className="mt-4 text-3xl font-semibold md:text-4xl">{t.section}</h2>
        <p className="mt-3 text-[#786d70]">{t.sectionText}</p>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {t.categories.map((item, index) => (
            <button
              key={item}
              onClick={() => openCatalog(types[index])}
              className="group rounded-2xl border border-[#eadfdf] bg-white p-7 text-left transition hover:-translate-y-1 hover:border-[#b66d80] hover:shadow-lg"
            >
              <div className="mb-8 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f5e9ec] text-2xl text-[#76273c]">
                {["⌂", "↗", "▧", "⌂"][index]}
              </div>
              <div className="text-lg font-semibold">{item}</div>
              <div className="mt-3 text-sm text-[#8b5362]">
                {lang === "RU" ? "Смотреть предложения" : lang === "EN" ? "View listings" : "Takliflarni ko'rish"}
              </div>
            </button>
          ))}
        </div>
      </section>

      <section aria-labelledby="useful-heading" className="mx-auto max-w-7xl px-6 pb-16">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="useful-heading" className="text-2xl font-semibold md:text-3xl">{lang === "UZ" ? "Foydali va kerakli" : lang === "EN" ? "Useful to know" : "Полезное и нужное"}</h2>
          <Link href="/guides" className="font-semibold text-[#8b304c] hover:underline">{lang === "UZ" ? "Barchasi (RU)" : lang === "EN" ? "All guides (RU)" : "Все материалы"}</Link>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {([
            ["/guides/checklist-osmotra-kvartiry", ["Проверить квартиру", "Kvartirani tekshirish (RU)", "Check a flat (RU)"], ["Документы, ремонт, оплата и вопросы продавцу", "Hujjatlar, ta’mir, to‘lov va savollar", "Documents, condition, payment and questions"]],
            ["/guides/checklist-osmotra-kvartiry?mode=build", ["Проверить новостройку", "Yangi qurilishni tekshirish (RU)", "Check a new build (RU)"], ["Застройщик, договор и риск долгостроя", "Quruvchi, shartnoma va kechikish xavfi", "Developer, contract and the risk of delays"]],
            ["/guides#new-2027", ["Законы с 2027 года", "2027-yildan qonunlar (RU)", "Laws from 2027 (RU)"], ["Эскроу для новостроек, рассрочка и налоги", "Eskrou, bo‘lib to‘lash va soliqlar", "Escrow, instalments and taxes"]],
            ["/guides#family", ["Наследство и дарственная", "Meros va hadya (RU)", "Inheritance and gifts (RU)"], ["Когда налога нет и сколько стоит оформление", "Qachon soliq yo‘q va rasmiylashtirish narxi", "When there is no tax and what it costs"]],
            ["/guides#ddu", ["ДДУ в новостройке", "Ulushli qurilish shartnomasi (RU)", "New-build contracts (RU)"], ["Что это, что проверить и какие риски", "Nima, nimani tekshirish va xavflar", "What it is, what to check and the risks"]],
            ["/guides#who", ["Юрист, адвокат или нотариус", "Yurist, advokat yoki notarius (RU)", "Lawyer, advocate or notary (RU)"], ["К кому идти при покупке и при споре", "Xaridda va nizoda kimga borish kerak", "Who to see for a purchase or a dispute"]],
          ] as const).map(([href, title, text]) => {
            const index = lang === "UZ" ? 1 : lang === "EN" ? 2 : 0;
            return <Link key={href} href={href} className="rounded-2xl border border-[#eadde1] bg-white p-5 transition-shadow hover:shadow-md focus-visible:outline-[#8b304c]">
              <span className="block text-lg font-semibold text-[#781e38]">{title[index]}</span>
              <span className="mt-1 block text-[#66525a]">{text[index]}</span>
            </Link>;
          })}
        </div>
      </section>

      <section aria-labelledby="popular-heading" className="mx-auto max-w-7xl px-6 pb-16">
        <h2 id="popular-heading" className="text-2xl font-semibold md:text-3xl">{lang === "UZ" ? "Ko‘p qidiriladi (RU)" : lang === "EN" ? "Popular searches (RU)" : "Часто ищут в Ташкенте"}</h2>
        <LandingLinks className="mt-5" />
      </section>

      <SpecialOffersTicker lang={lang} />

      <footer id="contacts" className="scroll-mt-36 bg-[#28171e] px-6 py-10 text-white">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <div className="text-2xl font-black tracking-widest">A.G.A ESTATE</div>
            <p className="mt-2 text-sm text-white/55">{t.footer}</p>
          </div>
          <div>
            <h2 className="mb-2 text-base font-semibold">{lang === "RU" ? "Контакты" : lang === "EN" ? "Contact" : "Aloqa"}</h2>
            <a href="tel:+998887519999" className="text-sm text-[#e0b3bf]">
              {t.contact}: +998 88 751 99 99
            </a>
            <nav
              aria-label={lang === "RU" ? "Социальные сети" : lang === "EN" ? "Social networks" : "Ijtimoiy tarmoqlar"}
              className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm"
            >
              {socialLinks.map(({ label, href }) => (
                <a key={label} href={href} className="text-[#e0b3bf] underline-offset-4 hover:text-white hover:underline focus-visible:underline">
                  {label}
                </a>
              ))}
            </nav>
          </div>
        </div>
        <div className="mx-auto mt-8 flex max-w-7xl flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5 text-xs text-white/50">
          <span>© 2026 A.G.A Estate. Tashkent, Uzbekistan.</span>
          <Link href="/privacy" className="underline underline-offset-4 hover:text-white">Политика конфиденциальности</Link>
        </div>
      </footer>
    </main>
  );
}
