"use client";

import { useEffect, useState } from "react";
import { useSiteLanguage } from "../components/SiteLanguage";
import { siteText } from "../lib/site-language";
import { supabase } from "../lib/supabase";

async function call(method: "GET" | "POST" | "DELETE") {
  const { data: { session } } = await supabase.auth.getSession();
  const response = await fetch("/api/podbor/link", {
    method, cache: "no-store", headers: { authorization: `Bearer ${session?.access_token ?? ""}` },
  });
  return response.ok ? response.json() as Promise<{ connected?: boolean; url?: string }> : null;
}

export default function TelegramPodbor({ searches }: { searches: number }) {
  const { language } = useSiteLanguage();
  const txt = (ru: string, uz: string, en: string) => siteText(language, ru, uz, en);
  // null: функция ещё не подключена на сервере, тогда блок не показываем.
  const [connected, setConnected] = useState<boolean | null>(null);
  const [url, setUrl] = useState("");

  useEffect(() => {
    let active = true;
    const load = () => void call("GET").then(result => { if (active) setConnected(result ? Boolean(result.connected) : null); }).catch(() => {});
    load();
    window.addEventListener("focus", load);
    return () => { active = false; window.removeEventListener("focus", load); };
  }, []);

  if (connected === null) return null;
  return <div className="rounded-xl bg-white p-4">
    <p className="font-semibold">{txt("Подбор в Telegram", "Telegramda tanlov", "Matches in Telegram")}</p>
    <p className="mt-1 text-sm text-[#806b74]">{connected
      ? txt("Включён: новые объекты по сохранённым поискам приходят в Telegram.", "Yoqilgan: yangi obyektlar Telegramga keladi.", "On: new listings matching your searches arrive in Telegram.")
      : txt("Получайте новые объекты по сохранённым поискам.", "Saqlangan qidiruvlar bo‘yicha yangi obyektlarni oling.", "Get new listings matching your saved searches.")}</p>
    {!searches && <p className="mt-1 text-sm text-[#a22]">{txt("Сначала сохраните хотя бы один поиск в каталоге.", "Avval katalogda kamida bitta qidiruvni saqlang.", "Save at least one search in the catalog first.")}</p>}
    {connected
      ? <button type="button" onClick={() => void call("DELETE").then(result => { if (result) { setConnected(false); setUrl(""); } })} className="mt-2 text-sm text-[#a22]">{txt("Отключить", "O‘chirish", "Turn off")}</button>
      : url
        ? <a href={url} target="_blank" rel="noreferrer" className="mt-3 inline-block rounded-lg bg-[#781e38] px-4 py-2 text-sm text-white">{txt("Открыть Telegram и нажать «Старт»", "Telegramni ochib, «Start»ni bosing", "Open Telegram and press Start")}</a>
        : <button type="button" onClick={() => void call("POST").then(result => setUrl(result?.url ?? ""))} className="mt-3 rounded-lg bg-[#781e38] px-4 py-2 text-sm text-white">{txt("Получать в Telegram", "Telegramda olish", "Get in Telegram")}</button>}
  </div>;
}
