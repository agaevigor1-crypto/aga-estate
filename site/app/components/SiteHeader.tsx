"use client";

import Link from "next/link";
import { socialLinks } from "../lib/social-links";
import { LanguageSelector, useSiteLanguage } from "./SiteLanguage";
import { districtText, siteText } from "../lib/site-language";
import AdminHeaderLink from "./AdminHeaderLink";

const categories = [
  ["Продажа", "/catalog?category=sale"],
  ["Аренда", "/catalog?category=rent"],
  ["Новостройки", "/catalog?category=newbuild"],
  ["Дома", "/catalog?category=houses"],
  ["Коммерческие помещения", "/catalog?category=commercial"],
] as const;

const districts = [
  ["Алмазарский", "almazarskiy"], ["Бектемирский", "bektemirskiy"], ["Мирабадский", "mirabadskiy"], ["Мирзо-Улугбекский", "mirzo-ulugbekskiy"],
  ["Сергелийский", "sergeliyskiy"], ["Учтепинский", "uchtepskiy"], ["Чиланзарский", "chilanzarskiy"], ["Шайхантахурский", "shaykhantakhurskiy"],
  ["Юнусабадский", "yunusabadskiy"], ["Яккасарайский", "yakkasarayskiy"], ["Яшнабадский", "yashnabadiskiy"], ["Янгихаётский", "yangikhaetskiy"],
] as const;

const labels = {
  RU: { home: "Главная", contacts: "Контакты", account: "Кабинет", submit: "ПОДАТЬ ОБЪЯВЛЕНИЕ!", categories: ["Продажа", "Аренда", "Новостройки", "Дома", "Коммерческие помещения"], districts: "Районы", districtCatalog: "Подборка недвижимости по районам →", catalog: "Все объявления каталога", admin: "Админка" },
  UZ: { home: "Bosh sahifa", contacts: "Aloqa", account: "Kabinet", submit: "E’LON JOYLASHTIRISH!", categories: ["Sotuv", "Ijara", "Yangi qurilishlar", "Hovlilar", "Tijorat binolari"], districts: "Tumanlar", districtCatalog: "Tumanlar bo‘yicha ko‘chmas mulk →", catalog: "Katalogdagi barcha e’lonlar", admin: "Admin paneli" },
  EN: { home: "Home", contacts: "Contacts", account: "Account", submit: "POST A LISTING!", categories: ["For sale", "Rent", "New builds", "Houses", "Commercial"], districts: "Districts", districtCatalog: "Browse properties by district →", catalog: "All listings", admin: "Admin" },
} as const;

export default function SiteHeader() {
  const { language } = useSiteLanguage();
  const t = labels[language];
  return (
    <header className="sticky top-0 z-50 border-b border-[#eadde1] bg-white/95 shadow-sm backdrop-blur">
      <div className="mx-auto max-w-7xl px-4 py-2 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <Link href="/" aria-label={`A.G.A. Estate — ${t.home}`} className="flex shrink-0 items-center gap-2 text-[#781e38]">
            <span className="leading-none"><span className="block text-2xl font-black tracking-[0.12em]">A.G.A.</span><span className="mt-1 block text-[9px] tracking-[0.48em]">ESTATE</span></span>
            <span className="border-l border-[#eadde1] pl-2 text-xs font-semibold text-[#d3222a]">/ Этажи</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2 text-sm sm:gap-3">
            <Link href="/" className="hidden text-[#4b3540] hover:text-[#781e38] sm:inline">{t.home}</Link>
            <Link href="/#contacts" className="hidden text-[#4b3540] hover:text-[#781e38] focus-visible:underline md:inline">{t.contacts}</Link>
            <LanguageSelector /><AdminHeaderLink />
            <Link href="/account" className="rounded-full border border-[#eadde1] px-3 py-2 text-[#781e38]">{t.account}</Link>
            <Link href="/account?next=submit" className="hidden items-center rounded-full bg-[#781e38] px-4 py-2 text-xs font-black tracking-wide text-white shadow-md transition hover:bg-[#5e1429] hover:shadow-lg active:scale-[.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#781e38] sm:inline-flex">{t.submit}</Link>
            <a href="tel:+998887519999" className="hidden rounded-full bg-[#781e38] px-4 py-2 font-semibold text-white sm:inline">+998 88 751 99 99</a>
          </div>
        </div>
        <div className="mt-2 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <nav aria-label={siteText(language, "Социальные сети", "Ijtimoiy tarmoqlar", "Social networks")} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-1 text-xs font-medium text-[#781e38] lg:order-last lg:shrink-0">
            {socialLinks.map(({ label, href }) => (
              <a key={label} href={href} className="underline-offset-4 hover:underline focus-visible:underline">
              {label}
              </a>
            ))}
            <Link href="/admin" className="underline-offset-4 hover:underline focus-visible:underline">
              {t.admin}
            </Link>
          </nav>
          <nav aria-label={siteText(language, "Разделы сайта", "Sayt bo‘limlari", "Site sections")} className="flex min-w-0 items-center gap-2 overflow-x-auto pb-1 text-sm [scrollbar-width:thin]">
            <Link href="/account?next=submit" className="inline-flex shrink-0 items-center rounded-full bg-[#781e38] px-4 py-2 text-[11px] font-black tracking-wide text-white shadow-md transition hover:bg-[#5e1429] hover:shadow-lg active:scale-[.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#781e38] sm:hidden">{t.submit}</Link>
            {categories.map(([, href], index) => (
              <Link key={href} href={href} className="shrink-0 rounded-full border border-[#eadde1] px-3 py-2 text-[#4b3540] transition hover:border-[#781e38] hover:bg-[#faf7f7] hover:text-[#781e38]">{t.categories[index]}</Link>
            ))}
            <details className="relative shrink-0">
              <summary className="cursor-pointer list-none rounded-full border border-[#eadde1] px-3 py-2 text-[#4b3540] transition hover:border-[#781e38] hover:bg-[#faf7f7] hover:text-[#781e38]">{t.districts}⌄</summary>
              <div className="absolute left-0 top-full z-50 mt-2 grid max-h-[70vh] w-72 grid-cols-2 gap-1 overflow-y-auto rounded-xl border border-[#eadde1] bg-white p-2 shadow-xl">
                <Link href="/rayony" className="col-span-2 rounded-lg px-3 py-2 text-sm font-semibold text-[#781e38] hover:bg-[#faf7f7]">{t.districtCatalog}</Link>
                <Link href="/catalog" className="col-span-2 rounded-lg px-3 py-2 text-sm text-[#4b3540] hover:bg-[#faf7f7]">{t.catalog}</Link>
                {districts.map(([district, slug]) => (
                  <Link key={slug} href={`/rayony/${slug}`} className="rounded-lg px-3 py-2 text-sm text-[#4b3540] hover:bg-[#faf7f7] hover:text-[#781e38]">{districtText(language, district)}</Link>
                ))}
              </div>
            </details>
          </nav>
        </div>
      </div>
    </header>
  );
}
