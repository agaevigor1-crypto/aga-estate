"use client";

import ListingSearchField from "./ListingSearchField";
import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { socialLinks } from "../lib/social-links";
import { LanguageSelector, useSiteLanguage } from "./SiteLanguage";
import { NewYearSnowSwitch } from "./NewYearDecor";
import { districtText, siteText } from "../lib/site-language";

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
  RU: { home: "Главная", contacts: "Контакты", account: "Кабинет", addListing: "Добавить объявление", categories: ["Продажа", "Аренда", "Новостройки", "Дома", "Коммерческие помещения"], districts: "Районы", districtCatalog: "Подборка недвижимости по районам →", catalog: "Все объявления каталога", admin: "Администратор" },
  UZ: { home: "Bosh sahifa", contacts: "Aloqa", account: "Kabinet", addListing: "E’lon qo‘shish", categories: ["Sotuv", "Ijara", "Yangi qurilishlar", "Hovlilar", "Tijorat binolari"], districts: "Tumanlar", districtCatalog: "Tumanlar bo‘yicha ko‘chmas mulk →", catalog: "Katalogdagi barcha e’lonlar", admin: "Administrator" },
  EN: { home: "Home", contacts: "Contacts", account: "Account", addListing: "Add a listing", categories: ["For sale", "Rent", "New builds", "Houses", "Commercial"], districts: "Districts", districtCatalog: "Browse properties by district →", catalog: "All listings", admin: "Administrator" },
} as const;

export default function SiteHeader() {
  const { language } = useSiteLanguage();
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => { if (active) setSignedIn(Boolean(data.session)); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => setSignedIn(Boolean(session)));
    return () => { active = false; subscription.unsubscribe(); };
  }, []);
  const t = labels[language];
  return (
    <header className="sticky top-0 z-50 border-b border-[#eadde1] bg-white/95 shadow-sm backdrop-blur">
      <div className="mx-auto max-w-7xl px-4 py-2 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-4 lg:flex-nowrap">
          <Link href="/" aria-label="A.G.A. Estate — главная" className="flex shrink-0 items-center gap-2 text-[#781e38]">
            <span className="aga-winter-logo leading-none"><span className="block text-2xl font-black tracking-[0.12em]">A.G.A.</span><span className="mt-1 block text-[9px] tracking-[0.48em]">ESTATE</span>
              {/* Новогодний колпак и гирлянда: видны только в праздничный период (см. new-year-decor.css). */}
              <svg aria-hidden="true" viewBox="0 0 24 22" className="aga-winter-hat">
                <path d="M3 17C4 8 9 2 15 3c4 1 6 4 6.5 8-2.5-2-4-2-5.5-1l1.5 7z" fill="#d3222a" />
                <rect x="1.5" y="15.5" width="18" height="5" rx="2.5" fill="#fff" stroke="#e4d4da" strokeWidth=".7" />
                <circle cx="21" cy="12" r="2.6" fill="#fff" stroke="#e4d4da" strokeWidth=".7" />
              </svg>
              <span aria-hidden="true" className="aga-winter-lights"><i /><i /><i /><i /><i /></span>
            </span>
            <span className="hidden border-l border-[#eadde1] pl-2 text-xs font-semibold text-[#d3222a] sm:inline">/ Этажи</span>
            {/* Свой значок: домик с мигающим окном. */}
            <svg aria-hidden="true" viewBox="0 0 32 32" className="h-7 w-7 motion-safe:animate-[bounce_2.4s_infinite]">
              <rect width="32" height="32" rx="9" fill="#781e38" />
              <path d="M7 16 16 8l9 8v9H7z" fill="#fff" />
              <rect x="13" y="17" width="6" height="5" rx="1" fill="#f5b942" className="motion-safe:animate-pulse" />
            </svg>
          </Link>
          <div className="order-3 w-full lg:order-2 lg:min-w-0 lg:max-w-xl lg:flex-1">
            <ListingSearchField variant="header" />
          </div>
          <div className="order-2 lg:order-3 flex shrink-0 items-center gap-2 text-sm sm:gap-3">
            <Link href="/" className="hidden text-[#4b3540] hover:text-[#781e38] sm:inline">{t.home}</Link>
            <Link href="/#contacts" className="hidden text-[#4b3540] hover:text-[#781e38] focus-visible:underline sm:inline">{t.contacts}</Link>
            <Link href="/guides" className="hidden text-[#4b3540] hover:text-[#781e38] focus-visible:underline lg:inline">{siteText(language, "Полезное", "Foydali", "Guides")}</Link>
            <LanguageSelector />
            <Link href="/account" className="rounded-full border border-[#eadde1] px-3 py-2 text-[#781e38]">{signedIn && <span className="mr-1 text-green-700" aria-hidden="true">●</span>}{t.account}{signedIn && <span className="sr-only"> · {siteText(language, "Вы вошли", "Siz kirdingiz", "Signed in")}</span>}</Link>
            <a href="tel:+998887519999" className="hidden rounded-full bg-[#781e38] px-4 py-2 font-semibold text-white sm:inline">+998 88 751 99 99</a>
          </div>
        </div>
        <div className="mt-2 flex flex-col gap-2">
          <div data-site-only className="flex flex-wrap items-center gap-x-5 gap-y-1 py-1 text-xs lg:justify-end">
            <nav aria-label={siteText(language, "Социальные сети", "Ijtimoiy tarmoqlar", "Social networks")} className="flex flex-wrap items-center gap-x-4 gap-y-1 font-medium text-[#781e38]">
              {socialLinks.map(({ label, href }) => (
                <a key={label} href={href} className="underline-offset-4 hover:underline focus-visible:underline">
                  {label}
                </a>
              ))}
              <Link href="/app" className="rounded-full bg-[#781e38] px-3 py-1.5 font-bold text-white shadow-sm hover:bg-[#5c1329]">📲 {siteText(language, "Приложение", "Ilova", "App")}</Link>
              <Link href="/predlozhenie" className="underline-offset-4 hover:underline focus-visible:underline">{siteText(language, "Обратная связь", "Qayta aloqa", "Feedback")}</Link>
              <NewYearSnowSwitch />
            </nav>
            <Link href="/#contacts" className="text-[#781e38] underline-offset-4 hover:underline focus-visible:underline sm:hidden">{t.contacts}</Link>
            <Link href="/admin" className="text-[#75666b] underline-offset-4 hover:text-[#781e38] hover:underline focus-visible:underline 2xl:absolute 2xl:bottom-3 2xl:right-4">
              {t.admin}
            </Link>
          </div>
          <nav aria-label={siteText(language, "Разделы сайта", "Sayt bo‘limlari", "Site sections")} className="flex min-w-0 items-center gap-2 overflow-x-auto pb-1 text-sm [scrollbar-width:thin] md:flex-wrap md:overflow-visible">
            <Link href="/account?next=submit" className="shrink-0 rounded-full border-2 border-amber-400 bg-amber-50 px-3 py-2 font-semibold text-[#5c3b00] shadow-sm transition hover:bg-amber-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500">+ {t.addListing}</Link>
            <Link href="/rabota" className="shrink-0 rounded-full border-2 border-[#d3222a] bg-white px-3 py-2 font-black uppercase text-[#d3222a] transition hover:bg-red-50">{siteText(language, "Работа в Этажах", "«Etaji»da ish", "Work at Etagi")}</Link>
            {categories.map(([, href], index) => (
              <Link key={href} href={href} className="shrink-0 rounded-full border border-[#eadde1] px-3 py-2 text-[#4b3540] transition hover:border-[#781e38] hover:bg-[#faf7f7] hover:text-[#781e38]">{t.categories[index]}</Link>
            ))}
            <details className="relative shrink-0">
              <summary className="cursor-pointer list-none rounded-full border border-[#eadde1] px-3 py-2 text-[#4b3540] transition hover:border-[#781e38] hover:bg-[#faf7f7] hover:text-[#781e38]">{t.districts}⌄</summary>
              <div className="fixed inset-x-4 top-full z-50 mt-2 grid max-h-[60vh] md:absolute md:left-0 md:right-auto md:max-h-[70vh] md:w-72 grid-cols-2 gap-1 overflow-y-auto rounded-xl border border-[#eadde1] bg-white p-2 shadow-xl">
                <Link href="/rayony" className="col-span-2 rounded-lg px-3 py-2 text-sm font-semibold text-[#781e38] hover:bg-[#faf7f7]">{t.districtCatalog}</Link>
                <Link href="/catalog" className="col-span-2 rounded-lg px-3 py-2 text-sm text-[#4b3540] hover:bg-[#faf7f7]">{t.catalog}</Link>
                {districts.map(([district, slug]) => (
                  <Link key={slug} href={`/rayony/${slug}`} className="rounded-lg px-3 py-2 text-sm text-[#4b3540] hover:bg-[#faf7f7] hover:text-[#781e38]">{districtText(language, district)}</Link>
                ))}
              </div>
            </details>
            <Link href="/guides" className="shrink-0 lg:hidden rounded-full border border-[#eadde1] px-3 py-2 text-[#4b3540] transition hover:border-[#781e38] hover:bg-[#faf7f7] hover:text-[#781e38]">{siteText(language, "Полезное", "Foydali", "Guides")}</Link>
          </nav>
        </div>
      </div>
    </header>
  );
}
