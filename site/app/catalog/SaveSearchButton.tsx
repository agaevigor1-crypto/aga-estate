"use client";

import Link from "next/link";
import { useState } from "react";
import { useSiteLanguage } from "../components/SiteLanguage";
import { siteText } from "../lib/site-language";
import { supabase } from "../lib/supabase";
import { readSavedSearches, searchQuery } from "./saved-searches";

export default function SaveSearchButton() {
  const { language } = useSiteLanguage();
  const txt = (ru: string, uz: string, en: string) => siteText(language, ru, uz, en);
  const [message, setMessage] = useState("");
  const [needsLogin, setNeedsLogin] = useState(false);
  const [busy, setBusy] = useState(false);

  async function save() {
    setMessage(""); setNeedsLogin(false);
    const query = searchQuery(new URLSearchParams(window.location.search));
    if (!query) { setMessage(txt("Сначала выбери фильтры.", "Avval filtrlarni tanlang.", "Choose some filters first.")); return; }
    setBusy(true);
    try {
      const { data: { user }, error } = await supabase.auth.getUser();
      if (error || !user) { setNeedsLogin(true); return; }
      const searches = readSavedSearches(user.user_metadata?.saved_searches);
      if (searches.includes(query)) { setMessage(txt("Этот поиск уже сохранён.", "Bu qidiruv saqlangan.", "This search is already saved.")); return; }
      if (searches.length >= 20) { setMessage(txt("Удалите один из 20 сохранённых поисков в кабинете.", "Kabinetda 20 ta qidiruvdan birini o‘chiring.", "Remove a saved search from your account first.")); return; }
      const { error: updateError } = await supabase.auth.updateUser({ data: { saved_searches: [...searches, query] } });
      if (updateError) throw updateError;
      setMessage(txt("Поиск сохранён в кабинете.", "Qidiruv kabinetda saqlandi.", "Search saved to your account."));
    } catch {
      setMessage(txt("Не удалось сохранить поиск. Попробуй ещё раз.", "Qidiruvni saqlab bo‘lmadi.", "Could not save the search. Try again."));
    } finally { setBusy(false); }
  }

  return <div className="flex flex-wrap items-center gap-2">
    <button type="button" disabled={busy} onClick={() => void save()} className="rounded-lg border border-[#eadde1] px-3 py-2 disabled:opacity-50">{txt("Сохранить поиск", "Qidiruvni saqlash", "Save search")}</button>
    {message && <span role="status">{message}</span>}
    {needsLogin && <Link href="/account" className="underline">{txt("Войди в кабинет, чтобы сохранить поиск", "Saqlash uchun kabinetga kiring", "Sign in to save this search")}</Link>}
  </div>;
}
