"use client";

import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import styles from "./CatalogBanners.module.css";
import type { DeveloperPromotion } from "../lib/developer-promotions";

export type Banner = {
  position: "left" | "right" | "right-extra";
  media_path: string;
  media_type: "image" | "video";
  title: string;
  href: string | null;
  enabled: boolean;
};

export type BannerMode = "auto" | "manual" | "off";
type DisplayBanner = Banner & { sourceImage?: string; endsOn?: string; extra?: DeveloperPromotion | null; manualExtra?: Banner };

export default function CatalogBanners({ home = false }: { home?: boolean }) {
  const [banners, setBanners] = useState<DisplayBanner[]>([]);
  const [allowMotion, setAllowMotion] = useState(false);
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 1440px)");
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let generation = 0;
    async function load() {
      const request = ++generation;
      setAllowMotion(!motion.matches);
      if (!wide.matches) { setBanners([]); return; }
      const query = supabase.from("catalog_banners").select("*").eq("enabled", true);
      const [{ data }, { data: modes }] = await Promise.all([
        home ? query.eq("position", "left") : query,
        supabase.from("catalog_banner_modes").select("position, mode"),
      ]);
      const positions = home ? (["left"] as const) : (["left", "right"] as const);
      let automatic: Partial<Record<Banner["position"] | "leftExtra" | "rightFallback", DeveloperPromotion | null>> = {};
      const rightMode = modes?.find((row) => row.position === "right")?.mode ?? "manual";
      const needsRightFallback = !home && rightMode === "manual"
        && data?.some((item) => item.position === "right")
        && !data.some((item) => item.position === "right-extra");
      if (needsRightFallback || positions.some((position) => modes?.some((row) => row.position === position && row.mode === "auto"))) {
        try {
          const response = await fetch("/api/developer-promotions", { cache: "no-store" });
          if (response.ok) automatic = await response.json();
        } catch {
          // A failed source leaves its automatic slot empty.
        }
      }
      const visible = positions.flatMap((position): DisplayBanner[] => {
        const mode = modes?.find((row) => row.position === position)?.mode ?? "manual";
        if (mode === "off") return [];
        if (mode === "manual") {
          const primary = data?.find((item) => item.position === position);
          const secondary = position === "right" ? data?.find((item) => item.position === "right-extra") : undefined;
          if (!primary) return secondary ? [{ ...secondary, position }] : [];
          return [{ ...primary, manualExtra: secondary, extra: position === "right" && needsRightFallback ? automatic.rightFallback : null }];
        }
        const promotion = automatic[position];
        return promotion ? [{
          position, title: promotion.title, href: promotion.href, media_path: promotion.image,
          sourceImage: promotion.image, endsOn: promotion.endsOn, media_type: "image", enabled: true,
          extra: position === "left" ? automatic.leftExtra : null,
        }] : [];
      });
      if (request === generation) setBanners(visible);
    }
    void load();
    wide.addEventListener("change", load);
    motion.addEventListener("change", load);
    return () => {
      generation++;
      wide.removeEventListener("change", load);
      motion.removeEventListener("change", load);
    };
  }, [home]);

  return banners.map((banner) => {
    if (!allowMotion && /\.gif$/i.test(banner.media_path)) return null;
    const url = banner.sourceImage ?? supabase.storage.from("catalog-banners").getPublicUrl(banner.media_path).data.publicUrl;
    const href = banner.href && /^https?:\/\//i.test(banner.href) ? banner.href : null;
    return <aside key={banner.position} aria-label="Реклама" className={`absolute top-10 overflow-hidden rounded-xl border border-[#a56855] bg-[#28171e] text-white shadow-lg ${styles.frame}`}
      style={{
        width: home ? "min(calc((100% - 48px) / 5), calc((100vw - 1280px) / 2 - 24px), 280px)" : "min(calc((100vw - 1200px) / 2), 280px)",
        ...(banner.position === "left" ? { right: "calc(100% + 12px)" } : { left: "calc(100% + 12px)" }),
      }}>
      <div className="border-b border-[#a56855] bg-[#561c30] px-3 py-2 text-xs font-bold uppercase tracking-widest text-[#f9dfc7]">Реклама</div>
      {banner.position === "right" && !banner.sourceImage ? (
        <>
          <ManualCard banner={banner} motion={allowMotion} />
          {banner.manualExtra && <ManualCard banner={banner.manualExtra} motion={allowMotion} />}
        </>
      ) : banner.sourceImage && href ? (
        <a href={href} className="group block focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-[#f9dfc7]">
          <img src={url} alt="" className="block max-h-72 w-full bg-[#1c1117] object-contain" loading="lazy" />
          <div className="space-y-3 border-t border-[#a56855]/60 bg-gradient-to-b from-[#381c29] to-[#23151d] p-3 sm:p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#eebd9a]">
              {banner.position === "left" ? "NRG-BI" : "Murad Buildings"}
            </p>
            <p className="break-words text-base font-semibold leading-snug">{banner.title}</p>
            {banner.endsOn && <p className="text-xs text-[#f1d6db]">Действует до <time dateTime={banner.endsOn}>{banner.endsOn.split("-").reverse().join(".")}</time></p>}
            <span className="block rounded-lg bg-[#f9dfc7] px-2 py-2 text-center text-xs font-bold text-[#561c30] group-hover:bg-white">
              Условия акции →
            </span>
          </div>
        </a>
      ) : <>
      <div className="relative isolate aspect-[1/2] overflow-hidden bg-[#1c1117]">
        {banner.media_type === "video"
          ? <video src={url} aria-label={banner.title} className="absolute inset-0 h-full w-full object-contain" autoPlay={allowMotion} muted loop={allowMotion} playsInline controls />
          : <>
              <img src={url} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full scale-125 object-cover opacity-50 blur-xl" loading="lazy" />
              <img src={url} alt={banner.title} className="absolute inset-0 h-full w-full object-contain" loading="lazy" />
              {href && <a href={href} aria-label={`Открыть предложение: ${banner.title}`} className="absolute inset-0 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-[#f9dfc7]" />}
            </>}
      </div>
      {href
        ? <a className="block break-words px-3 py-2 text-sm font-semibold text-[#f9dfc7] hover:underline" href={href}>{banner.title} →</a>
        : <p className="break-words px-3 py-2 text-sm font-semibold">{banner.title}</p>}
      </>}
      {banner.extra && (
        <a href={banner.extra.href} className="group block border-t border-[#a56855] bg-[#301c26] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-[#f9dfc7]">
          <img src={banner.extra.image} alt="" className="block max-h-40 w-full bg-[#1c1117] object-contain" loading="lazy" />
          <div className="space-y-1.5 p-3">
            <p className="break-words text-sm font-semibold leading-snug">{banner.extra.title}</p>
            <p className="text-xs text-[#f1d6db]">До <time dateTime={banner.extra.endsOn}>{banner.extra.endsOn.split("-").reverse().join(".")}</time></p>
            <span className="block text-xs font-semibold text-[#f9dfc7] group-hover:underline">Условия акции →</span>
          </div>
        </a>
      )}
    </aside>;
  });
}

function ManualCard({ banner, motion }: { banner: Banner; motion: boolean }) {
  const url = supabase.storage.from("catalog-banners").getPublicUrl(banner.media_path).data.publicUrl;
  const href = banner.href && /^https?:\/\//i.test(banner.href) ? banner.href : null;
  const image = motion || !/\.gif$/i.test(banner.media_path)
    ? <img src={url} alt={banner.title} className="block aspect-[16/9] w-full bg-[#1c1117] object-contain" loading="lazy" />
    : null;
  return <div className="border-b border-[#a56855]/60 bg-gradient-to-b from-[#381c29] to-[#23151d] last:border-b-0">
    {banner.media_type === "video"
      ? <video src={url} aria-label={banner.title} className="block aspect-[16/9] w-full bg-[#1c1117] object-contain" controls playsInline muted autoPlay={motion} loop={motion} />
      : href && image ? <a href={href}>{image}</a> : image}
    <div className="space-y-2 p-3">
      <p className="break-words text-sm font-semibold">{banner.title}</p>
      {href && <a href={href} className="block rounded-lg bg-[#f9dfc7] px-2 py-2 text-center text-xs font-bold text-[#561c30] hover:bg-white">Условия акции →</a>}
    </div>
  </div>;
}
