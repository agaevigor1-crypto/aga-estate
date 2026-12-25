"use client";

import { useState } from "react";
import { readListingText, type QuickFill as Found } from "../lib/quick-fill";
import { siteText } from "../lib/site-language";
import { useSiteLanguage } from "./SiteLanguage";

/** Description comes first: the rest of the form is filled in from its text. */
export default function QuickFill({ text, onFill }: { text: string; onFill: (found: Found) => void }) {
  const { language } = useSiteLanguage();
  const txt = (ru: string, uz: string, en: string) => siteText(language, ru, uz, en);
  const [filled, setFilled] = useState<{ text: string; missing: string[] } | null>(null);

  const [empty, setEmpty] = useState(false);

  function fill() {
    setEmpty(text.trim().length < 15);
    if (text.trim().length < 15) return;
    const found = readListingText(text);
    onFill(found);
    const missing = ([
      ["price", txt("цена", "narx", "price")], ["district", txt("район", "tuman", "district")], ["area", txt("площадь", "maydon", "area")],
      ["floor", txt("этаж", "qavat", "floor")], ["totalFloors", txt("этажность", "qavatlar soni", "total floors")], ["phone", txt("телефон", "telefon", "phone")],
    ] as const).filter(([key]) => !found[key]).map(([, label]) => label);
    setFilled({ text, missing });
  }

  return <div className="mt-2 flex flex-wrap items-center gap-3">
    <button type="button" onClick={fill} className="min-h-12 rounded-xl bg-[#781e38] px-5 py-3 font-semibold text-white">{txt("Заполнить анкету из текста", "Anketani matndan to‘ldirish", "Fill in the form from this text")}</button>
    <p role="status" className={`min-w-0 flex-1 basis-60 text-sm ${empty && text.trim().length < 15 ? "font-semibold text-[#d3222a]" : "text-[#6c525d]"}`}>
      {empty && text.trim().length < 15 ? txt("Сначала вставьте текст объявления в поле «Описание» выше.", "Avval yuqoridagi «Tavsif» maydoniga e’lon matnini joylang.", "First paste your listing into the description field above.")
        : filled?.text !== text ? txt("Вставьте готовое объявление, и поля ниже заполнятся сами.", "Tayyor e’lonni joylang, quyidagi maydonlar o‘zi to‘ladi.", "Paste your listing and the fields below fill themselves in.")
        : filled.missing.length ? txt("Не нашли в тексте: ", "Matnda topilmadi: ", "Not found in the text: ") + filled.missing.join(", ") + "."
          : txt("Готово. Проверьте поля и добавьте фото.", "Tayyor. Maydonlarni tekshiring va surat qo‘shing.", "Done. Check the fields and add photos.")}
    </p>
  </div>;
}
