"use client";

import { useSiteLanguage } from "./SiteLanguage";
import { siteText } from "../lib/site-language";

const options = [
  ["all", "Все категории", "Barcha toifalar", "All categories"],
  ["sale", "Продажа", "Sotuv", "For sale"],
  ["rent", "Аренда", "Ijara", "Rent"],
  ["newbuild", "Новостройки", "Yangi qurilishlar", "New builds"],
  ["houses", "Дома", "Hovlilar", "Houses"],
  ["commercial", "Коммерческие помещения", "Tijorat binolari", "Commercial properties"],
] as const;

export default function ListingCategorySelect({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { language } = useSiteLanguage();
  return <label className="block text-sm">
    <span className="mb-2 block text-[#765d67]">{siteText(language, "Категория", "Toifa", "Category")}</span>
    <select value={value} onChange={event => onChange(event.target.value)}
      className="w-full rounded-xl border border-[#cdb5bf] bg-white px-4 py-3 text-base text-[#25171d] outline-none focus:border-[#781e38] focus:ring-2 focus:ring-[#781e38]/15">
      {options.map(([id, ru, uz, en]) => <option key={id} value={id}>{siteText(language, ru, uz, en)}</option>)}
    </select>
  </label>;
}
