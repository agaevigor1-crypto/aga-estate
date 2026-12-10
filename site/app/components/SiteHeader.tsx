import Link from "next/link";
import type { ReactNode } from "react";
import { socialLinks } from "../lib/social-links";

const categories = [
  ["Продажа", "/catalog?category=sale"],
  ["Аренда", "/catalog?category=rent"],
  ["Новостройки", "/catalog?category=newbuild"],
  ["Дома", "/catalog?category=houses"],
  ["Коммерческие помещения", "/catalog?category=commercial"],
] as const;

const districts = [
  "Алмазарский", "Бектемирский", "Мирабадский", "Мирзо-Улугбекский",
  "Сергелийский", "Учтепинский", "Чиланзарский", "Шайхантахурский",
  "Юнусабадский", "Яккасарайский", "Яшнабадский", "Янгихаётский",
];

export default function SiteHeader({ languageControl, newsLabel = "Новости", contactLabel = "Контакты" }: { languageControl?: ReactNode; newsLabel?: string; contactLabel?: string }) {
  return (
    <header className="sticky top-0 z-50 border-b border-[#eadde1] bg-white/95 shadow-sm backdrop-blur">
      <div className="mx-auto max-w-7xl px-4 py-2 sm:px-6">
        <div className="flex items-center justify-between gap-4">
          <Link href="/" aria-label="A.G.A. Estate — главная" className="flex shrink-0 items-center gap-2 text-[#781e38]">
            <span className="leading-none"><span className="block text-2xl font-black tracking-[0.12em]">A.G.A.</span><span className="mt-1 block text-[9px] tracking-[0.48em]">ESTATE</span></span>
            <span className="border-l border-[#eadde1] pl-2 text-xs font-semibold text-[#d3222a]">/ Этажи</span>
          </Link>
          <div className="flex shrink-0 items-center gap-3 text-sm">
            <Link href="/" className="hidden text-[#4b3540] hover:text-[#781e38] sm:inline">Главная</Link>
            <Link href="/#contacts" className="text-[#4b3540] hover:text-[#781e38] focus-visible:underline">{contactLabel}</Link>
            {languageControl}
            <Link href="/account" className="rounded-full border border-[#eadde1] px-3 py-2 text-[#781e38]">Кабинет</Link>
            <a href="tel:+998887519999" className="hidden rounded-full bg-[#781e38] px-4 py-2 font-semibold text-white sm:inline">+998 88 751 99 99</a>
          </div>
        </div>
        <div className="mt-2 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <nav aria-label="Социальные сети" className="flex flex-wrap items-center gap-x-4 gap-y-1 py-1 text-xs font-medium text-[#781e38] lg:order-last lg:shrink-0">
            {socialLinks.map(({ label, href }) => (
              <a key={label} href={href} className="underline-offset-4 hover:underline focus-visible:underline">
                {label}
              </a>
            ))}
          </nav>
          <nav aria-label="Разделы сайта" className="flex min-w-0 items-center gap-2 overflow-x-auto pb-1 text-sm [scrollbar-width:thin]">
            {categories.map(([label, href]) => (
              <Link key={href} href={href} className="shrink-0 rounded-full border border-[#eadde1] px-3 py-2 text-[#4b3540] transition hover:border-[#781e38] hover:bg-[#faf7f7] hover:text-[#781e38]">{label}</Link>
            ))}
            <Link href="/news" className="shrink-0 rounded-full border border-[#eadde1] px-3 py-2 text-[#4b3540] transition hover:border-[#781e38] hover:bg-[#faf7f7] hover:text-[#781e38]">{newsLabel}</Link>
            <details className="relative shrink-0">
              <summary className="cursor-pointer list-none rounded-full border border-[#eadde1] px-3 py-2 text-[#4b3540] transition hover:border-[#781e38] hover:bg-[#faf7f7] hover:text-[#781e38]">Районы⌄</summary>
              <div className="absolute left-0 top-full z-50 mt-2 grid max-h-[70vh] w-72 grid-cols-2 gap-1 overflow-y-auto rounded-xl border border-[#eadde1] bg-white p-2 shadow-xl">
                <Link href="/catalog" className="col-span-2 rounded-lg px-3 py-2 text-sm font-semibold text-[#781e38] hover:bg-[#faf7f7]">Все районы</Link>
                {districts.map((district) => (
                  <Link key={district} href={`/catalog?district=${encodeURIComponent(district)}`} className="rounded-lg px-3 py-2 text-sm text-[#4b3540] hover:bg-[#faf7f7] hover:text-[#781e38]">{district}</Link>
                ))}
              </div>
            </details>
          </nav>
        </div>
      </div>
    </header>
  );
}
