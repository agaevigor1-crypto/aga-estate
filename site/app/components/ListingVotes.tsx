"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import { siteText } from "../lib/site-language";
import { useSiteLanguage } from "./SiteLanguage";

type Totals = { likes: number; dislikes: number; mine: number };

export default function ListingVotes({ listing }: { listing: string }) {
  const { language } = useSiteLanguage();
  const t = (ru: string, uz: string, en: string) => siteText(language, ru, uz, en);
  const [totals, setTotals] = useState<Totals | null>(null);
  const [status, setStatus] = useState<"busy" | "ready" | "login" | "error">("busy");
  const sequence = useRef(0);

  const update = useCallback(async (choice?: number) => {
    const request = ++sequence.current;
    setStatus("busy");
    try {
      const { data, error } = await supabase.rpc("listing_reactions", { listing, choice }).single<Totals>();
      if (request !== sequence.current) return;
      if (error || !data) {
        setStatus(error?.message === "login_required" ? "login" : "error");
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
    <section className="mt-8" aria-live="polite">
      <h2 className="mb-3 text-lg font-semibold text-[#28171e]">{t("Оцените объявление", "E’lonni baholang", "Rate this listing")}</h2>
      <div className="flex flex-wrap gap-2">
        {[1, -1].map(value => {
          const selected = totals?.mine === value;
          const up = value === 1;
          return (
            <button key={value} type="button" aria-pressed={selected} disabled={!totals || status === "busy"}
              onClick={() => void update(selected ? 0 : value)}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#dcbfc9] bg-white px-4 text-sm font-semibold text-[#781e38] hover:border-[#781e38] aria-pressed:bg-[#781e38] aria-pressed:text-white">
              <span aria-hidden="true">{up ? "👍" : "👎"}</span>
              {up ? t("Нравится", "Yoqdi", "Like") : t("Не нравится", "Yoqmadi", "Dislike")}
              <strong className="tabular-nums">{totals ? (up ? totals.likes : totals.dislikes) : "—"}</strong>
            </button>
          );
        })}
      </div>
      {status === "login" && <Link className="mt-2 block text-sm underline" href="/account">{t("Войдите в подтверждённый аккаунт, чтобы оценить объявление", "Baholash uchun tasdiqlangan hisobga kiring", "Sign in with a verified account to vote")}</Link>}
      {status === "error" && <button type="button" className="mt-2 text-sm underline" onClick={() => void update()}>{t("Не удалось обновить оценки. Загрузить снова", "Baholar yangilanmadi. Qayta yuklash", "Could not update votes. Reload counts")}</button>}
    </section>
  );
}

