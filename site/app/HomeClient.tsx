"use client";

import Link from "next/link";
import HeroSkyline from "./components/HeroSkyline";
import SiteHeader from "./components/SiteHeader";
import type { PropertyNews } from "./lib/property-news";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Category = "sale" | "rent" | "newbuild" | "houses" | "commercial";

const socialLinks = [
  { label: "Telegram", href: "https://t.me/orient_luxury_uz" },
  { label: "Facebook", href: "https://www.facebook.com/igor.agaev.7/" },
  { label: "Instagram", href: "https://www.instagram.com/a.g.a_estate/" },
];

const types: Category[] = ["sale", "rent", "newbuild", "houses", "commercial"];

const districts = [
  "Алмазарский",
  "Бектемирский",
  "Мирабадский",
  "Мирзо-Улугбекский",
  "Сергелийский",
  "Учтепинский",
  "Чиланзарский",
  "Шайхантахурский",
  "Юнусабадский",
  "Яккасарайский",
  "Яшнабадский",
  "Янгихаётский",
];

const translations = {
  RU: {
    tagline: "НЕДВИЖИМОСТЬ ТАШКЕНТА",
    nav: ["Продажа", "Аренда", "Новостройки", "Дома", "Коммерческие помещения"],
    title: "Найдите пространство",
    accent: "для новой жизни",
    subtitle:
      "Недвижимость Ташкента. Проверенные предложения, удобный поиск и профессиональное сопровождение.",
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
};

export default function HomeClient({ latestNews }: { latestNews: PropertyNews[] }) {
  const router = useRouter();
  const [lang, setLang] = useState<"RU" | "UZ">("RU");
  const [category, setCategory] = useState<Category>("sale");
  const [district, setDistrict] = useState("");
  const t = translations[lang];
  const newsLabel = lang === "UZ" ? "Yangiliklar" : "Новости";

  function openCatalog(selectedCategory: Category = category) {
    const params = new URLSearchParams();
    params.set("category", selectedCategory);
    if (district) params.set("district", district);
    router.push(`/catalog?${params.toString()}`);
  }

  return (
    <main className="min-h-screen bg-[#faf8f7] text-[#252020]">
      <SiteHeader
        newsLabel={newsLabel}
        contactLabel={lang === "RU" ? "Контакты" : "Aloqa"}
        languageControl={
          <div className="flex rounded-full border border-[#eadfdf] p-1 text-xs">
            {(["RU", "UZ"] as const).map((language) => (
              <button
                key={language}
                onClick={() => setLang(language)}
                className={`rounded-full px-3 py-2 ${
                  lang === language ? "bg-[#651b2d] text-white" : "text-[#6c5b60]"
                }`}
              >
                {language}
              </button>
            ))}
          </div>
        }
      />

      <section className="estate-city-hero relative overflow-hidden bg-[#28171e]">
        <HeroSkyline lang={lang} />

        <div className="relative mx-auto grid max-w-[1640px] gap-8 px-8 pb-40 pt-20 sm:px-12 sm:pb-32 lg:grid-cols-2 lg:items-center lg:px-16 lg:pb-36 lg:pt-32 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,0.84fr)]">
          <div>
            <div className="mb-7 text-xs font-semibold tracking-[0.3em] text-[#d7aab5]">
              {t.tagline}
            </div>
            <h1 className="max-w-2xl text-5xl font-light leading-tight text-white md:text-7xl">
              {t.title}
              <span className="mt-2 block font-semibold text-[#d6a1af]">{t.accent}</span>
            </h1>
            <p className="mt-7 max-w-xl text-base leading-8 text-white/65">{t.subtitle}</p>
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
                  onClick={() => setCategory(types[index])}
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

            <label className="mt-6 block text-xs text-white/60">{t.location}</label>
            <select
              value={district}
              onChange={(event) => setDistrict(event.target.value)}
              className="mt-2 w-full rounded-xl border border-white/15 bg-[#3b2930] px-4 py-4 text-sm text-white outline-none"
            >
              <option value="">{t.all}</option>
              {districts.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>

            <button
              onClick={() => openCatalog()}
              className="mt-5 w-full rounded-xl bg-[#b66d80] px-5 py-4 font-semibold text-white transition hover:bg-[#c27e90]"
            >
              {t.button} →
            </button>
            <p className="mt-3 text-xs leading-5 text-white/60">
              {lang === "RU"
                ? "Результаты поиска будут показаны в каталоге актуальных объявлений."
                : "Qidiruv natijalari e'lonlar katalogida ko'rsatiladi."}
            </p>
          </div>
          <aside aria-labelledby="hero-news-heading" className="rounded-3xl border border-[#f3dce2] bg-[#fff8fa] p-5 text-[#30212a] shadow-2xl lg:col-span-2 xl:col-span-1 xl:self-center">
            <h2 id="hero-news-heading" className="text-lg font-semibold text-[#781e38]">
              {lang === "UZ" ? "Ko‘chmas mulk yangiliklari" : "Новости недвижимости"}
            </h2>
            {latestNews.length > 0 && (
              <ul className="mt-2 divide-y divide-[#eadde1]">
                {latestNews.map((article) => (
                  <li key={article.id}>
                    <Link href={`/news#${article.id}`} className="block py-3 text-sm leading-snug hover:text-[#781e38] hover:underline focus-visible:underline">
                      <span className="mb-1 block text-xs font-medium text-[#70545e]">{article.source.name}</span>
                      {lang === "UZ" ? article.titleUz ?? article.title : article.title}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold text-[#781e38]">
              <Link href="/news" className="py-1 underline-offset-4 hover:underline focus-visible:underline">
                {lang === "UZ" ? "Barcha yangiliklar" : "Все новости"} <span aria-hidden="true">→</span>
              </Link>
              <Link href="/news#promotions" className="py-1 underline-offset-4 hover:underline focus-visible:underline">
                {lang === "UZ" ? "Aksiyalar" : "Акции"} <span aria-hidden="true">→</span>
              </Link>
              <a href={socialLinks[0].href} className="py-1 underline-offset-4 hover:underline focus-visible:underline">
                {lang === "UZ" ? "Telegram kanali" : "Канал в Telegram"} <span aria-hidden="true">→</span>
              </a>
            </div>
          </aside>
        </div>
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
                {lang === "RU" ? "Смотреть предложения" : "Takliflarni ko'rish"} →
              </div>
            </button>
          ))}
        </div>
      </section>

      <footer id="contacts" className="scroll-mt-36 bg-[#28171e] px-6 py-10 text-white">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <div className="text-2xl font-black tracking-widest">A.G.A ESTATE</div>
            <p className="mt-2 text-sm text-white/55">{t.footer}</p>
            <a href="/hero-tashkent/credits.txt" className="mt-3 inline-block text-xs text-white/60 underline underline-offset-4">
              {lang === "RU" ? "Фотографии и лицензии" : "Suratlar va litsenziyalar"}
            </a>
          </div>
          <div>
            <h2 className="mb-2 text-base font-semibold">{lang === "RU" ? "Контакты" : "Aloqa"}</h2>
            <a href="tel:+998887519999" className="text-sm text-[#e0b3bf]">
              {t.contact}: +998 88 751 99 99
            </a>
            <nav
              aria-label={lang === "RU" ? "Социальные сети" : "Ijtimoiy tarmoqlar"}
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
        <div className="mx-auto mt-8 max-w-7xl border-t border-white/10 pt-5 text-xs text-white/40">
          © 2026 A.G.A Estate. Tashkent, Uzbekistan.
        </div>
      </footer>
    </main>
  );
}
