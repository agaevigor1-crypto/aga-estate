"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { supabase } from "../lib/supabase";
import { skipTraffic } from "../lib/traffic";

const SESSION_KEY = "aga_site_visit_session";
const LAST_ACTIVE_KEY = "aga_site_visit_last_active";
const SESSION_TIMEOUT_MS = 30 * 60 * 1000;
const HEARTBEAT_MS = 15 * 1000;

export default function VisitTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin") || skipTraffic()) return;

    const getSessionId = () => {
      const previousId = sessionStorage.getItem(SESSION_KEY);
      const previousActivity = Number(sessionStorage.getItem(LAST_ACTIVE_KEY));
      const isExpired = !previousId || !previousActivity || Date.now() - previousActivity > SESSION_TIMEOUT_MS;
      const id = isExpired ? crypto.randomUUID() : previousId;
      if (isExpired) {
        sessionStorage.setItem(SESSION_KEY, id);
        sessionStorage.setItem(LAST_ACTIVE_KEY, String(Date.now()));
      }
      return { id, isNew: isExpired };
    };

    let { id: sessionId } = getSessionId();
    const referrerHost = (() => {
      try {
        return document.referrer ? new URL(document.referrer).hostname : null;
      } catch {
        return null;
      }
    })();

    const record = (pageView: boolean, referrer: string | null = null) => {
      const { id, isNew } = getSessionId();
      sessionId = id;
      const shouldCountPage = pageView || isNew;
      const path = pathname;
      sessionStorage.setItem(LAST_ACTIVE_KEY, String(Date.now()));
      void (async () => {
        try {
          const { error } = await supabase.rpc("record_site_visit", {
            p_session_id: sessionId,
            p_path: path.slice(0, 500),
            p_is_page_view: shouldCountPage,
            p_referrer_host: referrer,
          });
          if (error && process.env.NODE_ENV === "development") {
            console.warn("Site visit recording failed", error.message);
          }
        } catch {
          // Visit tracking must never interrupt site navigation.
        }
      })();
    };

    record(true, referrerHost);
    const heartbeat = window.setInterval(() => {
      if (document.visibilityState === "visible" && !skipTraffic()) record(false);
    }, HEARTBEAT_MS);

    const onVisibilityChange = () => {
      record(false);
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.clearInterval(heartbeat);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [pathname]);

  return null;
}
