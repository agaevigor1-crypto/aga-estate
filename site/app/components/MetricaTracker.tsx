"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { skipTraffic } from "../lib/traffic";

const COUNTER_ID = 115038450;

type Metrica = ((counterId: number, method: string, ...args: unknown[]) => void) & {
  a?: unknown[][];
  l?: number;
};

declare global {
  interface Window {
    ym?: Metrica;
    __agaMetricaInitialized?: boolean;
    __agaMetricaLastHit?: string;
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
    if (!pathname || pathname.startsWith("/admin") || skipTraffic()) return;
    const wasInitialized = window.__agaMetricaInitialized === true;
    ensureMetrica();
    if (!window.ym) return;
    if (!wasInitialized) {
      window.__agaMetricaLastHit = pathname;
      return;
    }
    if (window.__agaMetricaLastHit === pathname) return;
    window.__agaMetricaLastHit = pathname;
    window.ym(COUNTER_ID, "hit", pathname);
  }, [pathname]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (window.location.pathname.startsWith("/admin") || skipTraffic()) return;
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
