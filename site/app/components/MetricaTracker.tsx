"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

const COUNTER_ID = 115038450;
const LAST_HIT_KEY = "__aga_metrica_last_hit";

type Metrica = ((counterId: number, method: string, ...args: unknown[]) => void) & {
  a?: unknown[][];
  l?: number;
};

declare global {
  interface Window {
    ym?: Metrica;
    __agaMetricaInitialized?: boolean;
  }
}

function ensureMetrica() {
  if (typeof window === "undefined") return;
  if (!window.ym) {
    const ym = ((...args: [number, string, ...unknown[]]) => {
      (ym.a ??= []).push(args);
    }) as Metrica;
    ym.l = Date.now();
    window.ym = ym;

    const script = document.createElement("script");
    script.async = true;
    script.src = `https://mc.yandex.ru/metrika/tag.js?id=${COUNTER_ID}`;
    document.head.appendChild(script);
  }

  if (!window.__agaMetricaInitialized) {
    window.ym(COUNTER_ID, "init", {
      clickmap: true,
      trackLinks: true,
      accurateTrackBounce: true,
      webvisor: false,
    });
    window.__agaMetricaInitialized = true;
  }
}

export default function MetricaTracker() {
  const pathname = usePathname();

  useEffect(() => {
    ensureMetrica();
    if (!pathname || !window.ym) return;
    if (window[LAST_HIT_KEY as keyof Window] === pathname) return;
    window[LAST_HIT_KEY as keyof Window] = pathname;
    window.ym(COUNTER_ID, "hit", pathname);
  }, [pathname]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const link = target.closest("a[href]");
      if (!link || !window.ym) return;
      const href = link.getAttribute("href") ?? "";
      if (/^tel:/i.test(href)) {
        window.ym(COUNTER_ID, "reachGoal", "phone_click");
      } else if (/https?:\/\/(t\.me|telegram\.me)\//i.test(href)) {
        window.ym(COUNTER_ID, "reachGoal", "telegram_click");
      }
    };

    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return null;
}
