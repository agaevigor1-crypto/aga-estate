"use client";
import { useEffect, useRef } from "react";
import { supabase } from "../lib/supabase";
export async function track(property: string, kind: string, plan?: string) {
  try {
    const { data } = await supabase.auth.getSession();
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (data.session)
      headers.Authorization = "Bearer " + data.session.access_token;
    await fetch("/api/market/events", {
      method: "POST",
      headers,
      body: JSON.stringify({ property, kind, plan }),
      keepalive: true,
    });
  } catch {}
}
export function Exposure({
  id,
  plan,
  kind = "impression",
}: {
  id: string;
  plan?: string;
  kind?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !window.IntersectionObserver) return;
    let timer: ReturnType<typeof setTimeout>;
    const obs = new IntersectionObserver(
      ([entry]) => {
        clearTimeout(timer);
        if (entry.isIntersecting)
          timer = setTimeout(() => {
            if (document.visibilityState === "visible") {
              void track(id, kind, plan);
              obs.disconnect();
            }
          }, 1000);
      },
      { threshold: 0.5 },
    );
    obs.observe(el);
    return () => {
      clearTimeout(timer);
      obs.disconnect();
    };
  }, [id, kind, plan]);
  return (
    <span
      aria-hidden
      ref={ref}
      className="pointer-events-none absolute left-1/2 top-1/3 h-1 w-1"
    />
  );
}
