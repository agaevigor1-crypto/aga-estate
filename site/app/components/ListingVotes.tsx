"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import PropertyGallery from "../property/PropertyGallery";
import PropertyComments from "./PropertyComments";
import { supabase } from "../lib/supabase";
import { siteText } from "../lib/site-language";
import { useSiteLanguage } from "./SiteLanguage";

type Totals = { likes: number; dislikes: number; mine: number };

export default function ListingVotes({ listing, photos, title }: { listing: string; photos: string[]; title: string }) {
  const { language } = useSiteLanguage();
  const t = (ru: string, uz: string, en: string) => siteText(language, ru, uz, en);
  const [totals, setTotals] = useState<Totals | null>(null);
  const [status, setStatus] = useState<"busy" | "ready" | "error">("busy");
  const guest = useRef<string | null>(null);
  const sequence = useRef(0);

  const update = useCallback(async (choice?: number) => {
    const request = ++sequence.current;
    setStatus("busy");
    try {
      const key = "aga-vote-" + listing;
      if (!guest.current) {
        guest.current = crypto.randomUUID();
        try {
          const saved = localStorage.getItem(key);
          if (saved && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(saved)) guest.current = saved;
          else localStorage.setItem(key, guest.current);
        } catch {
          // Storage may be disabled. Keep the identifier for this page.
        }
      }
      const { data, error } = await supabase.rpc("vote_on_listing", { listing, browser_id: guest.current, choice }).single<Totals>();
      if (request !== sequence.current) return;
      if (error || !data) {
        setStatus("error");
        return;
      }
      setTotals(data);
      setStatus("ready");
    } catch {
      if (request === sequence.current) setStatus("error");
    }
  }, [listing]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "TOKEN_REFRESHED") return;
      clearTimeout(timer);
      timer = setTimeout(() => void update(), 0);
    });
    return () => { clearTimeout(timer); subscription.unsubscribe(); };
  }, [update]);

  return (
    <PropertyGallery photos={photos} title={title} onLike={() => {
      if (totals?.mine !== 1) void update(1);
    }}>
      <div className="flex flex-wrap items-center gap-2" aria-live="polite">
        {[1, -1].map(value => {
          const selected = totals?.mine === value;
          const up = value === 1;
          return (
            <button key={value} type="button" aria-pressed={selected} disabled={!totals || status === "busy"}
              onClick={() => void update(selected ? 0 : value)}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#dcbfc9] bg-white px-3 text-sm font-semibold text-[#781e38] hover:border-[#781e38] transition active:scale-95 aria-pressed:bg-[#781e38] aria-pressed:text-white">
              <span aria-hidden="true">{up ? "❤️" : "👎"}</span>
              <span className="sr-only xl:not-sr-only">{up ? t("Нравится", "Yoqdi", "Like") : t("Не нравится", "Yoqmadi", "Dislike")}</span>
              <strong className="tabular-nums">{totals ? (up ? totals.likes : totals.dislikes) : "—"}</strong>
            </button>
          );
        })}
        <PropertyComments propertyId={listing} />
      </div>
      {status === "error" && <button type="button" className="mt-2 text-sm underline" onClick={() => void update()}>{t("Не удалось обновить оценки. Загрузить снова", "Baholar yangilanmadi. Qayta yuklash", "Could not update votes. Reload counts")}</button>}
    </PropertyGallery>
  );
}

