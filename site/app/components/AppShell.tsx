"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { siteText } from "../lib/site-language";
import { useSiteLanguage } from "./SiteLanguage";

const query = "(display-mode: standalone)";

function subscribe(update: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener("change", update);
  return () => media.removeEventListener("change", update);
}

/** True only when the site was opened from its home screen icon. */
export function useInstalledApp() {
  return useSyncExternalStore(subscribe,
    () => window.matchMedia(query).matches || (navigator as Navigator & { standalone?: boolean }).standalone === true,
    () => false);
}

export type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

// Android offers installation once, often before the guest reaches /app, so the offer is kept here.
let installPrompt: InstallPrompt | null = null;
const promptListeners = new Set<() => void>();

function setInstallPrompt(value: InstallPrompt | null) {
  installPrompt = value;
  promptListeners.forEach((update) => update());
}

export const clearInstallPrompt = () => setInstallPrompt(null);

export function useInstallPrompt() {
  return useSyncExternalStore((update) => { promptListeners.add(update); return () => { promptListeners.delete(update); }; }, () => installPrompt, () => null);
}

const icons = {
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm9 16-4-4",
  heart: "M12 20S4 15 4 9a4.3 4.3 0 0 1 8-2 4.3 4.3 0 0 1 8 2c0 6-8 11-8 11Z",
  add: "M12 8v8M8 12h8M8 4h8a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4Z",
  phone: "M6 3h3l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3Z",
};

export default function AppShell() {
  const { language } = useSiteLanguage();
  const installed = useInstalledApp();
  const path = usePathname();
  const visible = installed && !path.startsWith("/admin");

  useEffect(() => {
    // The browser's own banner still shows; only the button on /app needs the saved event.
    const ready = (event: Event) => setInstallPrompt(event as InstallPrompt);
    window.addEventListener("beforeinstallprompt", ready);
    window.addEventListener("appinstalled", clearInstallPrompt);
    return () => { window.removeEventListener("beforeinstallprompt", ready); window.removeEventListener("appinstalled", clearInstallPrompt); };
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
    }
  }, []);

  useEffect(() => {
    document.documentElement.toggleAttribute("data-app", visible);
  }, [visible]);

  if (!visible) return null;
  const txt = (ru: string, uz: string, en: string) => siteText(language, ru, uz, en);
  const item = "grid min-h-16 content-center justify-items-center gap-0.5 text-[13px]";
  const icon = (d: string) => <svg viewBox="0 0 24 24" aria-hidden="true" className="h-6 w-6 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]"><path d={d} /></svg>;
  return <nav aria-label={txt("Меню приложения", "Ilova menyusi", "App menu")} className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-[#eadde1] bg-white pb-[env(safe-area-inset-bottom)] text-[#6c525d] md:hidden">
    <Link href="/catalog" aria-current={path === "/catalog" ? "page" : undefined} className={item + " aria-[current]:font-semibold aria-[current]:text-[#781e38]"}>{icon(icons.search)}{txt("Поиск", "Qidiruv", "Search")}</Link>
    {/* The account page reads ?next once, so these two open it afresh. */}
    <a href="/account?next=favorites" className={item}>{icon(icons.heart)}{txt("Избранное", "Saralangan", "Saved")}</a>
    <a href="/account?next=submit" className={item}>{icon(icons.add)}{txt("Подать", "Joylash", "Post")}</a>
    <a href="tel:+998887519999" className={item}>{icon(icons.phone)}{txt("Позвонить", "Qo‘ng‘iroq", "Call")}</a>
  </nav>;
}
