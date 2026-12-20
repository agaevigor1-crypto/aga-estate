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

  const twoRows = banners.some((banner) => banner.extra || banner.manualExtra);
  return banners.map((banner) => {
    const extra = banner.manualExtra ?? (banner.extra ? {
      position: banner.position,
      title: banner.extra.title,
      href: banner.extra.href,
      media_path: banner.extra.image,
      sourceImage: banner.extra.image,
      endsOn: banner.extra.endsOn,
      media_type: "image" as const,
      enabled: true,
    } : null);
    return (
      <aside key={banner.position} aria-label="Реклама"
        className={`absolute top-10 overflow-hidden rounded-xl border border-[#a56855] bg-[#28171e] text-white shadow-lg ${styles.frame}`}
        style={{
          width: "min(calc((100vw - 1200px) / 2), 280px)",
          ...(banner.position === "left" ? { right: "calc(100% + 12px)" } : { left: "calc(100% + 12px)" }),
        }}>
        <div className="border-b border-[#a56855] bg-[#561c30] px-3 py-2 text-xs font-bold uppercase tracking-widest text-[#f9dfc7]">Реклама</div>
        <AdCard banner={banner} motion={allowMotion} />
        {extra ? <div className="border-t border-[#a56855]/60"><AdCard banner={extra} motion={allowMotion} /></div> : twoRows && (
          <div aria-hidden="true" className="border-t border-[#a56855]/60">
            <div className="aspect-[16/9]" />
            <div className="h-32" />
          </div>
        )}
      </aside>
    );
  });
}

function AdCard({ banner, motion }: { banner: DisplayBanner; motion: boolean }) {
  const url = banner.sourceImage ?? supabase.storage.from("catalog-banners").getPublicUrl(banner.media_path).data.publicUrl;
  const href = banner.href && /^https?:\/\//i.test(banner.href) ? banner.href : null;
  const image = motion || !/\.gif(?:[?#]|$)/i.test(url)
    ? <img src={url} alt={banner.title} className="block h-full w-full object-contain" loading="lazy" />
    : null;
  return <div className="bg-gradient-to-b from-[#381c29] to-[#23151d]">
    <div className="aspect-[16/9] overflow-hidden bg-[#1c1117]">
      {banner.media_type === "video"
        ? <video src={url} aria-label={banner.title} className="block h-full w-full object-contain" controls playsInline muted autoPlay={motion} loop={motion} />
        : href && image ? <a href={href} className="block h-full">{image}</a> : image}
    </div>
    <div className="flex h-32 flex-col gap-1.5 p-3">
      <p title={banner.title} className="line-clamp-2 break-words text-sm font-semibold leading-5">{banner.title}</p>
      {banner.endsOn && <p className="text-xs text-[#f1d6db]">До <time dateTime={banner.endsOn}>{banner.endsOn.split("-").reverse().join(".")}</time></p>}
      {href && <a href={href} aria-label={`Условия акции: ${banner.title}`} className="mt-auto block rounded-lg bg-[#f9dfc7] px-2 py-2 text-center text-xs font-bold text-[#561c30] hover:bg-white">Условия акции →</a>}
    </div>
  </div>;
}
