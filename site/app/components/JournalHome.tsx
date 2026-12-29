import Link from "next/link";
import { siteText } from "../lib/site-language";
import type { SiteLanguage } from "./SiteLanguage";
import { Cover } from "../guides/zhurnal/Art";
import { articles, journalPath, type dailyFacts } from "../guides/zhurnal/journal";
import JournalCarousel, { type JournalSlide } from "./JournalCarousel";

/** Статьи пока только на русском, поэтому в UZ и EN стоит пометка RU. */
export default function JournalHome({ lang, fact, tiles = true }: { lang: SiteLanguage; fact: (typeof dailyFacts)[number]; tiles?: boolean }) {
  const t = (ru: string, uz: string, en: string) => siteText(lang, ru, uz, en);
  const read = t("Читать", "O‘qish (RU)", "Read (RU)");
  const slide = (slug: string, tag: string, title: string, text: string): JournalSlide =>
    ({ href: journalPath + "/" + slug, tag, title, text, button: read, art: articles.find((article) => article.slug === slug)!.art });
  const slides: JournalSlide[] = [
    ...(lang === "RU" ? [{ href: journalPath + "/" + fact.slug, tag: "Факт дня", title: fact.text, button: read, art: articles.find(({ slug }) => slug === fact.slug)!.art }] : []),
    slide("tipy-domov", t("Гид", "Qo‘llanma", "Guide"), t("Сталинка, хрущёвка или «Франция»?", "Uy turlari", "Types of buildings"), t("11 типов домов Ташкента: плюсы и минусы", "Toshkentdagi 11 xil uy", "11 types of homes in Tashkent")),
    slide("planirovki", t("На схемах", "Chizmalarda", "Floor plans"), t("Все планировки квартир", "Kvartira rejalari", "Flat layouts"), t("Распашонка, линейная, 1 в 2, студия", "Afzallik va kamchiliklari", "Pros and cons of each")),
    slide("kirpich-gazoblok-beton", t("Сравнение", "Taqqoslash", "Compare"), t("Кирпич, газоблок или бетон?", "G‘isht, gazoblok yoki beton?", "Brick, block or concrete?"), t("Где теплее, тише и крепче", "Qayerda issiq va tinch", "Warmth, noise and strength")),
    slide("ryadom-reka-ili-kanal", t("Осторожно", "Ehtiyot bo‘ling", "Take care"), t("Дом у канала: не только вид", "Kanal yonidagi uy", "A home by the canal"), t("Размыв берега, сырость, трещины", "Namlik va yoriqlar", "Erosion, damp and cracks")),
    slide("layfhaki", t("Лайфхаки", "Maslahatlar", "Tips"), t("15 проверок на показе", "Ko‘rikda 15 ta tekshiruv", "15 checks at a viewing"), t("Шарик, лист бумаги и сосед во дворе", "Oddiy va foydali", "Simple and useful")),
  ];
  return <>
    <JournalCarousel slides={slides} label={t("Журнал: советы по выбору жилья", "Uy tanlash bo‘yicha maslahatlar", "Home buying tips")} stop={t("Остановить", "To‘xtatish", "Pause")} play={t("Листать", "Davom ettirish", "Play")} goTo={t("Баннер", "Banner", "Banner")} />
    {tiles && <div className="mt-3 grid grid-cols-3 gap-3 sm:gap-4">
      {([["planirovki", t("Планировки", "Rejalar", "Layouts")], ["etazh-storona-sosedstvo", t("Этаж и район", "Qavat va hudud", "Floor and area")], ["slovar-obyavleniy", t("Словарь", "Lug‘at", "Glossary")]] as const).map(([slug, name]) =>
        <Link key={slug} href={journalPath + "/" + slug} className="overflow-hidden rounded-2xl border border-[#eadde1] bg-white hover:shadow-md">
          <Cover art={articles.find((article) => article.slug === slug)!.art} className="aspect-[3/2] w-full sm:aspect-[3/1]" />
          <span className="block px-2 py-3 text-center text-sm font-semibold text-[#781e38] sm:text-lg">{name}</span>
        </Link>)}
    </div>}
  </>;
}
