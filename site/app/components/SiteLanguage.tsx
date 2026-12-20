"use client";

import { useRouter } from "next/navigation";
import { useCallback, createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type SiteLanguage = "RU" | "UZ" | "EN";

type LanguageContextValue = { language: SiteLanguage; setLanguage: (language: SiteLanguage) => void };
const LanguageContext = createContext<LanguageContextValue | null>(null);
const storageKey = "aga-estate-language";

export function SiteLanguageProvider({ children, initialLanguage }: { children: ReactNode; initialLanguage: SiteLanguage }) {
  const router = useRouter();
  const [language, updateLanguage] = useState(initialLanguage);

  const setLanguage = useCallback((next: SiteLanguage) => {
    document.cookie = storageKey + "=" + next + "; Path=/; Max-Age=31536000; SameSite=Lax";
    try {
      window.localStorage.setItem(storageKey, next);
    } catch {
      // The cookie still works when browser storage is restricted.
    }
    document.documentElement.lang = next.toLowerCase();
    updateLanguage(next);
    router.refresh();
  }, [router]);

  useEffect(() => {
    // Migrate preferences saved before the site used cookies.
    if (document.cookie.split("; ").some(item => item.startsWith(storageKey + "="))) return;
    let stored: string | null;
    try {
      stored = window.localStorage.getItem(storageKey);
    } catch {
      return;
    }
    if (stored !== "UZ" && stored !== "EN") return;
    const frame = requestAnimationFrame(() => setLanguage(stored));
    return () => cancelAnimationFrame(frame);
  }, [setLanguage]);

  const value = useMemo(() => ({ language, setLanguage }), [language, setLanguage]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useSiteLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useSiteLanguage must be used within SiteLanguageProvider");
  return context;
}

export function LanguageSelector() {
  const { language, setLanguage } = useSiteLanguage();
  return (
    <div role="group" aria-label={language === "EN" ? "Choose language" : language === "UZ" ? "Tilni tanlang" : "Выберите язык сайта"} className="flex shrink-0 rounded-full border border-[#eadfdf] bg-white p-0.5 text-[11px] sm:text-xs">
      {(["RU", "UZ", "EN"] as const).map((option) => (
        <button
          key={option}
          type="button"
          lang={option === "UZ" ? "uz" : option === "EN" ? "en" : "ru"}
          aria-pressed={language === option}
          onClick={() => option !== language && setLanguage(option)}
          className={`min-w-8 rounded-full px-2 py-1.5 font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#781e38] sm:min-w-9 sm:px-2.5 ${language === option ? "bg-[#781e38] text-white shadow-sm" : "text-[#6c5b60] hover:bg-[#faf4f5] hover:text-[#781e38]"}`}
        >
          {option}
        </button>
      ))}
    </div>
  );
}
