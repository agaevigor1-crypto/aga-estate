"use client";

import { useEffect, useId, useMemo, useState, type FormEvent, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { useSiteLanguage } from "./SiteLanguage";
import { siteText } from "../lib/site-language";
import { findListingSuggestions, type ListingSuggestion } from "../lib/listing-suggestions";

type Props = {
  variant?: "header" | "hero" | "filter";
  personal?: boolean;
  value?: string;
  onChange?: (value: string) => void;
  onSearch?: (value: string) => void;
  suggestions?: readonly ListingSuggestion[];
};

export default function ListingSearchField({ variant = "filter", personal = false, value, onChange, onSearch, suggestions }: Props) {
  const { language } = useSiteLanguage();
  const router = useRouter();
  const id = useId();
  const [internalValue, setInternalValue] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [remote, setRemote] = useState<{ query: string; items: ListingSuggestion[]; failed?: boolean } | null>(null);
  const query = (value ?? internalValue).trim();
  const txt = (ru: string, uz: string, en: string) => siteText(language, ru, uz, en);
  const label = personal ? txt("Поиск по моим объявлениям", "E’lonlarim bo‘yicha qidiruv", "Search my listings")
    : txt("Общий поиск по объявлениям", "Barcha e’lonlar bo‘yicha qidiruv", "Search all listings");
  const placeholder = personal ? txt("Название, район, адрес…", "Nomi, tuman, manzil…", "Title, district, address…")
    : txt("Район, ЖК, адрес, ключевое слово…", "Tuman, majmua, manzil, kalit so‘z…", "District, complex, address, keyword…");
  const searchLabel = txt("Найти", "Qidirish", "Search");
  const local = useMemo(() => suggestions ? findListingSuggestions(query, suggestions) : [], [query, suggestions]);
  const results = suggestions ? local : remote?.query === query ? remote.items : [];
  const showOptions = open && query.length > 0;

  useEffect(() => {
    if (suggestions || !open || query.length < 3) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void fetch(`/api/listing-search?q=${encodeURIComponent(query)}`, { signal: controller.signal })
        .then(response => {
          if (!response.ok) throw new Error("Search unavailable");
          return response.json() as Promise<{ suggestions: ListingSuggestion[] }>;
        })
        .then(data => { if (!controller.signal.aborted) setRemote({ query, items: data.suggestions }); })
        .catch(() => { if (!controller.signal.aborted) setRemote({ query, items: [], failed: true }); });
    }, 250);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [query, open, suggestions]);

  function change(next: string) {
    if (value === undefined) setInternalValue(next);
    onChange?.(next);
    setActive(-1);
    setOpen(true);
  }
  function close() { setOpen(false); setActive(-1); }
  function search() {
    close();
    if (onSearch) onSearch(query);
    else if (value === undefined) {
      router.push(query ? `/catalog?q=${encodeURIComponent(query)}` : "/catalog");
      setInternalValue("");
    }
  }
  function pick(index: number) {
    if (index === 0) { search(); return; }
    const item = results[index - 1];
    if (!item) return;
    if (value !== undefined) change(String(item.title || item.district || query));
    else {
      router.push(`/property/${encodeURIComponent(item.id)}`);
      setInternalValue("");
    }
    close();
  }
  function keyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") { close(); return; }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!query) return;
      event.preventDefault();
      setOpen(true);
      setActive(index => event.key === "ArrowDown" ? Math.min(index + 1, results.length) : Math.max(index - 1, -1));
    } else if (event.key === "Enter" && showOptions && active >= 0) {
      event.preventDefault(); pick(active);
    }
  }
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); search(); }
  const header = variant === "header";
  const hero = variant === "hero";
  const inputValue = value ?? internalValue;
  return <form role="search" aria-label={label} onSubmit={submit} className="relative min-w-0"
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) close(); }}>
    {!header && <label htmlFor={id} className={hero ? "mb-2 block text-sm font-medium text-white/85" : "mb-2 block text-sm text-[#765d67]"}>{label}</label>}
    <div className={`flex items-center gap-2 border bg-white p-1.5 text-[#25171d] focus-within:border-[#781e38] focus-within:ring-2 focus-within:ring-[#781e38]/15 ${header ? "rounded-full border-[#dacbd0]" : "rounded-xl border-[#cdb5bf]"}`}>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="ml-2 h-5 w-5 shrink-0 text-[#806b74]">
        <circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" strokeLinecap="round" />
      </svg>
      <input id={id} type="search" role="combobox" aria-label={label} aria-autocomplete="list"
        aria-expanded={showOptions} aria-controls={showOptions ? `${id}-options` : undefined}
        aria-activedescendant={showOptions && active >= 0 ? `${id}-option-${active}` : undefined}
        autoComplete="off" maxLength={160} value={inputValue} placeholder={placeholder}
        onFocus={() => setOpen(true)} onChange={event => change(event.target.value)} onKeyDown={keyDown}
        className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none placeholder:text-[#8b7980]" />
      <button type="submit" className={`shrink-0 bg-[#781e38] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#922947] active:scale-95 ${header ? "rounded-full" : "rounded-lg"}`}>{searchLabel}</button>
    </div>
    {showOptions && <div id={`${id}-options`} role="listbox" aria-label={label}
      className={`${hero ? "relative" : "absolute left-0 right-0 top-full"} z-[70] mt-1 overflow-hidden rounded-xl border border-[#eadde1] bg-white text-left text-[#25171d] shadow-xl`}>
      <button type="button" role="option" id={`${id}-option-0`} aria-selected={active === 0} tabIndex={-1}
        onMouseDown={event => event.preventDefault()} onClick={() => pick(0)}
        className={`block w-full px-4 py-3 text-left text-sm font-semibold hover:bg-[#faf3f5] ${active === 0 ? "bg-[#faf3f5]" : ""}`}>
        {searchLabel} «{query}»
      </button>
      {results.map((item, index) => <button key={item.id} type="button" role="option" id={`${id}-option-${index + 1}`}
        aria-selected={active === index + 1} tabIndex={-1} onMouseDown={event => event.preventDefault()} onClick={() => pick(index + 1)}
        className={`block w-full border-t border-[#f1e8eb] px-4 py-2 text-left text-sm hover:bg-[#faf3f5] ${active === index + 1 ? "bg-[#faf3f5]" : ""}`}>
        <span className="block font-medium">{String(item.title || item.district || txt("Без названия", "Nomsiz", "Untitled"))}</span>
        {item.district && <span className="block text-xs text-[#806b74]">{String(item.district)}</span>}
      </button>)}
      {!suggestions && remote?.query === query && remote.failed && <p className="border-t border-[#f1e8eb] px-4 py-2 text-xs text-[#806b74]">
        {txt("Подсказки временно недоступны. Можно открыть результаты поиска.", "Takliflar vaqtincha mavjud emas. Qidiruv natijalarini ochish mumkin.", "Suggestions are temporarily unavailable. You can still search.")}
      </p>}
    </div>}
  </form>;
}
