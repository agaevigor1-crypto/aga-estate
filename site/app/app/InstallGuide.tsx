"use client";

import Link from "next/link";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { clearInstallPrompt, useInstalledApp, useInstallPrompt } from "../components/AppShell";
import { useSiteLanguage } from "../components/SiteLanguage";
import { installDevice, type InstallDevice } from "../lib/install-device";
import { siteText } from "../lib/site-language";

const pageUrl = "https://www.agaestate.uz/app";
const chromeLink = `intent://www.agaestate.uz/app#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(pageUrl)};end`;
const noChange = () => () => {};
const shapes = {
  share: "M12 15V3m-4 4 4-4 4 4M8 10H5v11h14V10h-3",
  plus: "M12 8v8M8 12h8M4 4h16v16H4Z",
  done: "m5 13 4 4L19 7",
  dots: "M12 5h.01M12 12h.01M12 19h.01",
};
const button = "flex min-h-14 w-full items-center justify-center rounded-xl px-6 py-3 text-lg font-semibold";

export default function InstallGuide() {
  const { language } = useSiteLanguage();
  const txt = (ru: string, uz: string, en: string) => siteText(language, ru, uz, en);
  const installed = useInstalledApp();
  const prompt = useInstallPrompt();
  const device = useSyncExternalStore<InstallDevice | null>(noChange, () => installDevice(navigator.userAgent, navigator.maxTouchPoints), () => null);
  const [chosen, setChosen] = useState<"iphone" | "android" | null>(null);
  const [done, setDone] = useState(false);
  const [copied, setCopied] = useState(false);

  const own = device?.startsWith("android") ? "android" : "iphone";
  const phone = chosen;
  const onOwnPhone = phone === own && device !== "computer";

  const step = (number: number, shape: keyof typeof shapes, title: string, hint?: string): ReactNode =>
    <li key={number} className="flex items-center gap-4 border-b border-[#eadde1] py-5 last:border-0">
      <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[#f8eef1] text-[#781e38]">
        <svg viewBox="0 0 24 24" aria-hidden="true" className={"h-7 w-7 fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] " + (shape === "dots" ? "stroke-[4]" : "stroke-2")}><path d={shapes[shape]} /></svg>
      </span>
      <span><span className="block text-xl font-semibold leading-snug">{number}. {title}</span>{hint && <span className="mt-1 block text-[#6c525d]">{hint}</span>}</span>
    </li>;

  const install = async () => {
    if (!prompt) return;
    await prompt.prompt();
    if ((await prompt.userChoice).outcome === "accepted") setDone(true);
    clearInstallPrompt();
  };
  const copy = () => navigator.clipboard.writeText(pageUrl).then(() => setCopied(true), () => {});

  let content: ReactNode;
  if (installed || done) {
    content = <div role="status"><p className="text-xl font-semibold">{txt("Готово! Значок A.G.A. Estate уже на экране телефона.", "Tayyor! A.G.A. Estate belgisi telefon ekranida.", "Done! The A.G.A. Estate icon is on your home screen.")}</p>
      <Link href="/catalog" className={button + " mt-6 bg-[#781e38] text-white"}>{txt("Открыть каталог", "Katalogni ochish", "Open the catalogue")}</Link></div>;
  } else if (!phone) {
    content = null;
  } else if (phone === "iphone") {
    content = onOwnPhone && device === "iphone-inside-app"
      ? <><p className="text-xl font-semibold">{txt("Сначала откройте эту страницу в Safari", "Avval bu sahifani Safari’da oching", "First open this page in Safari")}</p>
        <p className="mt-2 text-[#6c525d]">{txt("Скопируйте ссылку, откройте Safari и вставьте её в адресную строку.", "Havolani nusxalang, Safari’ni oching va manzil qatoriga qo‘ying.", "Copy the link, open Safari and paste it into the address bar.")}</p>
        <button type="button" onClick={copy} className={button + " mt-6 bg-[#781e38] text-white"}>{copied ? txt("Ссылка скопирована", "Havola nusxalandi", "Link copied") : txt("Скопировать ссылку", "Havolani nusxalash", "Copy the link")}</button></>
      : <ol>
        {step(1, "share", txt("Нажмите «Поделиться»", "«Ulashish» ni bosing", "Tap Share"), txt("Нет такого значка? Сначала нажмите три точки ••• внизу.", "Bunday belgi yo‘qmi? Avval pastdagi uch nuqtani ••• bosing.", "No such icon? Tap the three dots ••• at the bottom first."))}
        {step(2, "plus", txt("Выберите «На экран „Домой“»", "«Bosh ekranga» ni tanlang", "Choose Add to Home Screen"), txt("Пролистайте список вниз.", "Ro‘yxatni pastga suring.", "Scroll down the list."))}
        {step(3, "done", txt("Нажмите «Добавить»", "«Qo‘shish» ni bosing", "Tap Add"))}
      </ol>;
  } else if (onOwnPhone && prompt) {
    content = <button type="button" onClick={install} className={button + " bg-[#781e38] text-white"}>{txt("Установить", "O‘rnatish", "Install")}</button>;
  } else if (onOwnPhone && device === "android-inside-app") {
    content = <><p className="text-xl font-semibold">{txt("Сначала откройте эту страницу в Chrome", "Avval bu sahifani Chrome’da oching", "First open this page in Chrome")}</p>
      <a href={chromeLink} className={button + " mt-6 bg-[#781e38] text-white"}>{txt("Открыть в Chrome", "Chrome’da ochish", "Open in Chrome")}</a></>;
  } else {
    content = <ol>
      {step(1, "dots", txt("Нажмите три точки", "Uch nuqtani bosing", "Tap the three dots"), txt("В Chrome они справа вверху.", "Chrome’da ular yuqori o‘ngda.", "In Chrome they are at the top right."))}
      {step(2, "plus", txt("Выберите «Добавить на главный экран»", "«Bosh ekranga qo‘shish» ni tanlang", "Choose Add to Home screen"), txt("Или «Установить приложение».", "Yoki «Ilovani o‘rnatish».", "Or Install app."))}
      {step(3, "done", txt("Нажмите «Установить»", "«O‘rnatish» ni bosing", "Tap Install"))}
    </ol>;
  }

  return <main className="bg-white text-[#28171e]">
    <div className="mx-auto max-w-lg px-4 py-8 sm:py-12">
      <div className="flex items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/ny2027-192.png" alt="" width={72} height={72} className="rounded-2xl" />
        <div><h1 className="text-2xl font-semibold leading-tight">{txt("Приложение A.G.A. Estate", "A.G.A. Estate ilovasi", "A.G.A. Estate app")}</h1>
          <p className="mt-1 text-[#6c525d]">{txt("Бесплатно. Установка за полминуты.", "Bepul. O‘rnatish yarim daqiqa.", "Free. Takes half a minute.")}</p></div>
      </div>
      {device && !installed && !done && <div className="mt-8 grid grid-cols-2 gap-3">
        {(["android", "iphone"] as const).map((kind) => <button key={kind} type="button" aria-pressed={chosen === kind}
          onClick={() => { setChosen(kind); if (kind === "android" && own === "android" && prompt) void install(); }}
          className={button + " border-2 border-[#781e38] " + (chosen === kind ? "bg-white text-[#781e38]" : "bg-[#781e38] text-white")}>
          {kind === "android" ? "ANDROID" : "iOS"}</button>)}
      </div>}
      {chosen && device === "computer" && <p className="mt-6 rounded-xl bg-[#f8eef1] p-4">{txt("Откройте на телефоне:", "Telefonda oching:", "Open on your phone:")} <strong>agaestate.uz/app</strong></p>}
      <div className="mt-6 min-h-72">{device && content}</div>
      <noscript><p>iPhone: Safari → «Поделиться» → «На экран „Домой“». Android: Chrome → ⋮ → «Добавить на главный экран».</p></noscript>
    </div>
  </main>;
}
