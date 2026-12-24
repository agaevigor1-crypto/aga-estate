"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useInstalledApp } from "../components/AppShell";
import { useSiteLanguage } from "../components/SiteLanguage";
import { siteText } from "../lib/site-language";

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

export default function InstallGuide() {
  const { language } = useSiteLanguage();
  const txt = (ru: string, uz: string, en: string) => siteText(language, ru, uz, en);
  const installed = useInstalledApp();
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const ready = (event: Event) => { event.preventDefault(); setPrompt(event as InstallPrompt); };
    const finished = () => { setDone(true); setPrompt(null); };
    window.addEventListener("beforeinstallprompt", ready);
    window.addEventListener("appinstalled", finished);
    return () => { window.removeEventListener("beforeinstallprompt", ready); window.removeEventListener("appinstalled", finished); };
  }, []);

  const guides = [
    { title: "iPhone", steps: [
      txt("Откройте эту страницу в Safari.", "Bu sahifani Safari’da oching.", "Open this page in Safari."),
      txt("Нажмите «Поделиться»: квадрат со стрелкой вверх.", "«Ulashish» tugmasini bosing: yuqoriga strelkali kvadrat.", "Tap Share, the square with an arrow pointing up."),
      txt("Выберите «На экран „Домой“» и нажмите «Добавить».", "«Bosh ekranga» ni tanlang va «Qo‘shish» ni bosing.", "Choose Add to Home Screen, then tap Add."),
    ] },
    { title: "Android", steps: [
      txt("Откройте эту страницу в Chrome.", "Bu sahifani Chrome’da oching.", "Open this page in Chrome."),
      txt("Нажмите три точки справа вверху.", "Yuqori o‘ngdagi uch nuqtani bosing.", "Tap the three dots at the top right."),
      txt("Выберите «Установить приложение» или «Добавить на главный экран».", "«Ilovani o‘rnatish» yoki «Bosh ekranga qo‘shish» ni tanlang.", "Choose Install app or Add to Home screen."),
    ] },
  ];
  return <main className="bg-white text-[#28171e]">
    <section className="bg-[#651b2d] px-4 py-12 text-white sm:px-6">
      <div className="mx-auto flex max-w-4xl flex-col items-start gap-6 sm:flex-row sm:items-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/icon-192.png" alt="" width={112} height={112} className="rounded-3xl border border-white/40" />
        <div><h1 className="text-3xl font-semibold sm:text-4xl">{txt("A.G.A. Estate на вашем телефоне", "A.G.A. Estate telefoningizda", "A.G.A. Estate on your phone")}</h1>
          <p className="mt-2 max-w-xl text-white/90">{txt("Поиск, избранное и подача объявления в одно касание. Бесплатно, места почти не занимает.", "Qidiruv, saralanganlar va e’lon berish bir bosishda. Bepul va deyarli joy egallamaydi.", "Search, saved homes and posting in one tap. Free, and it takes almost no space.")}</p>
          {installed || done ? <p className="mt-5 font-semibold" role="status">{txt("Приложение уже установлено.", "Ilova allaqachon o‘rnatilgan.", "The app is already installed.")} <Link href="/catalog" className="underline">{txt("Открыть каталог", "Katalogni ochish", "Open the catalogue")}</Link></p>
            : prompt && <button type="button" onClick={async () => { await prompt.prompt(); if ((await prompt.userChoice).outcome === "accepted") setDone(true); setPrompt(null); }} className="mt-5 min-h-12 rounded-xl bg-white px-6 py-3 font-semibold text-[#651b2d]">{txt("Установить", "O‘rnatish", "Install")}</button>}
        </div>
      </div>
    </section>
    <div className="mx-auto grid max-w-4xl gap-8 px-4 py-10 sm:grid-cols-2 sm:px-6">
      {guides.map((guide) => <section key={guide.title}><h2 className="text-2xl font-semibold">{guide.title}</h2>
        <ol className="mt-4 list-decimal space-y-3 pl-6 marker:font-semibold marker:text-[#781e38]">{guide.steps.map((step) => <li key={step}>{step}</li>)}</ol></section>)}
      <p className="text-sm text-[#6c525d] sm:col-span-2">{txt("Открыли ссылку внутри Telegram? Сначала нажмите меню и «Открыть в браузере»: из Telegram установить нельзя.", "Havolani Telegram ichida ochdingizmi? Avval menyudan «Brauzerda ochish» ni bosing: Telegram’dan o‘rnatib bo‘lmaydi.", "Opened the link inside Telegram? Use its menu to open the page in your browser first: it cannot be installed from Telegram.")}</p>
    </div>
  </main>;
}
