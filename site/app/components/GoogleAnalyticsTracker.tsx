"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { skipTraffic } from "../lib/traffic";

const MEASUREMENT_ID = "G-PXVH9KQZQB";
const PUBLIC_HOSTS = new Set(["agaestate.uz", "www.agaestate.uz"]);
const PRIVATE_PATH = /^\/(?:admin|account|auth|api|login|register|reset-password)(?:\/|$)/;
let initialized = false;
let lastPath: string | null = null;

declare global {
  interface Window {
    dataLayer?: unknown[];
  }
}

function sendTag(..._args: unknown[]) {
  window.dataLayer!.push(arguments);
}

function referrerOrigin() {
  try {
    if (!document.referrer) return "";
    const url = new URL(document.referrer);
    return /^https?:$/.test(url.protocol) ? url.origin + "/" : "";
  } catch {
    return "";
  }
}

export function trackGooglePageView(pathname: string | null) {
  if (typeof window === "undefined" || !PUBLIC_HOSTS.has(window.location.hostname)) return;
  pathname = pathname?.split(/[?#]/, 1)[0] ?? null;
  const flags = window as unknown as Record<string, unknown>;
  const disableKey = "ga-disable-" + MEASUREMENT_ID;

  if (!pathname || !pathname.startsWith("/") || pathname.startsWith("//") || PRIVATE_PATH.test(pathname)) {
    flags[disableKey] = true;
    lastPath = null;
    return;
  }
  if (pathname === lastPath) return;
  flags[disableKey] = false;

  const page = {
    page_location: window.location.origin + pathname,
    page_referrer: lastPath ? window.location.origin + lastPath : referrerOrigin(),
    page_title: "A.G.A Estate",
  };

  if (!initialized) {
    window.dataLayer ??= [];
    sendTag("js", new Date());
    sendTag("config", MEASUREMENT_ID, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      ...page,
    });
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://www.googletagmanager.com/gtag/js?id=" + MEASUREMENT_ID;
    document.head.appendChild(script);
    initialized = true;
  } else {
    sendTag("set", page);
  }
  sendTag("event", "page_view", page);
  lastPath = pathname;
}

export default function GoogleAnalyticsTracker() {
  const pathname = usePathname();
  useEffect(() => { if (!skipTraffic()) trackGooglePageView(pathname); }, [pathname]);
  return null;
}
