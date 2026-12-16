"use client";

import Link from "next/link";
import { useState } from "react";
import { useSiteLanguage } from "../components/SiteLanguage";
import { siteText } from "../lib/site-language";
import type { PublicProperty } from "../lib/public-properties";

export default function FavoriteCompare({ items }: { items: PublicProperty[] }) {
  const { language } = useSiteLanguage();
  const txt = (ru: string, uz: string, en: string) => siteText(language, ru, uz, en);
  const [open, setOpen] = useState(false);
  const [ids, setIds] = useState<string[]>([]);
  const selected = ids.flatMap(id => {
    const item = items.find(p => p.id === id);
    return item ? [item] : [];
  });
  const rows: { label: string; value: (p: PublicProperty) => string }[] = [
    { label: txt("Цена", "Narx", "Price"), value: p => `${p.price.toLocaleString(language === "EN" ? "en-US" : "ru-RU")} ${p.currency}` },
    { label: txt("Район", "Tuman", "District"), value: p => p.district || "—" },
    { label: txt("Комнат", "Xonalar", "Rooms"), value: p => p.rooms ? String(p.rooms) : "—" },
    { label: txt("Площадь", "Maydon", "Area"), value: p => p.area ? `${p.area} м²` : "—" },
    { label: txt("Этаж", "Qavat", "Floor"), value: p => p.totalFloors ? `${p.floor}/${p.totalFloors}` : "—" },
    { label: txt("Ремонт", "Ta’mir", "Condition"), value: p => p.renovation || "—" },
  ];
  if (items.length < 2) return null;
  return <div className="mt-3 space-y-3">
    <button type="button" aria-expanded={open} onClick={() => setOpen(value => !value)} className="rounded-xl border border-[#dcbfc9] bg-white px-4 py-2 text-sm font-semibold text-[#781e38]">
      {open ? txt("Закрыть сравнение", "Taqqoslashni yopish", "Close comparison") : txt("Сравнить объекты", "Obyektlarni taqqoslash", "Compare properties")}
    </button>
    {open && <>
      <fieldset className="space-y-2 rounded-xl border border-[#eadde1] bg-white px-4 pb-4 pt-2">
        <legend className="px-1 text-sm font-medium">{txt("Выберите от 2 до 4 объектов", "2–4 ta obyektni tanlang", "Select 2 to 4 properties")}</legend>
        {items.map(item => <label key={item.id} className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={selected.some(p => p.id === item.id)} disabled={!selected.some(p => p.id === item.id) && selected.length >= 4}
            onChange={event => setIds(event.target.checked ? [...selected.map(p => p.id), item.id] : selected.filter(p => p.id !== item.id).map(p => p.id))} />
          {item.title}
        </label>)}
      </fieldset>
      {selected.length >= 2 && <div className="overflow-x-auto rounded-xl border border-[#eadde1] bg-white">
        <table className="w-full border-collapse text-left text-sm">
          <thead><tr><th className="p-3">{txt("Параметр", "Ko‘rsatkich", "Feature")}</th>{selected.map(p => <th key={p.id} className="min-w-40 p-3"><Link className="text-[#781e38] underline" href={`/property/${p.id}`}>{p.title}</Link></th>)}</tr></thead>
          <tbody>{rows.map(row => <tr key={row.label} className="border-t border-[#eadde1]"><th scope="row" className="p-3 font-medium">{row.label}</th>{selected.map(p => <td key={p.id} className="p-3">{row.value(p)}</td>)}</tr>)}</tbody>
        </table>
      </div>}
    </>}
  </div>;
}
