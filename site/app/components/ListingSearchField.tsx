"use client";

import { useSiteLanguage } from "./SiteLanguage";
import { siteText } from "../lib/site-language";

export default function ListingSearchField({ value, onChange, personal = false }: {
  value: string; onChange: (value: string) => void; personal?: boolean;
}) {
  const { language } = useSiteLanguage();
  const label = personal
    ? siteText(language, "Поиск по моим объявлениям", "E’lonlarim bo‘yicha qidiruv", "Search my listings")
    : siteText(language, "Общий поиск по объявлениям", "Barcha e’lonlar bo‘yicha qidiruv", "Search all listings");
  const hint = siteText(language, "Район, ЖК, адрес или часть слова", "Tuman, turar joy majmuasi, manzil yoki so‘zning bir qismi", "District, complex, address or part of a word");
  return <label className="block text-sm">
    <span className="mb-2 block text-[#765d67]">{label}</span>
    <input type="search" value={value} maxLength={160} onChange={event => onChange(event.target.value)}
      placeholder={hint} className="w-full rounded-xl border border-[#cdb5bf] bg-white px-4 py-3 text-base text-[#25171d] outline-none focus:border-[#781e38] focus:ring-2 focus:ring-[#781e38]/15" />
  </label>;
}
