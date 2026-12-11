"use client";

import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

export type Banner = {
  position: "left" | "right";
  media_path: string;
  media_type: "image" | "video";
  title: string;
  href: string | null;
  enabled: boolean;
};

export default function CatalogBanners() {
  const [banners, setBanners] = useState<Banner[]>([]);
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 1440px)");
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let generation = 0;
    async function load() {
      const request = ++generation;
      if (!wide.matches || motion.matches) { setBanners([]); return; }
      const { data } = await supabase.from("catalog_banners").select("*").eq("enabled", true);
      if (request === generation) setBanners(data ?? []);
    }
    void load();
    wide.addEventListener("change", load);
    motion.addEventListener("change", load);
    return () => {
      generation++;
      wide.removeEventListener("change", load);
      motion.removeEventListener("change", load);
    };
  }, []);

  return banners.map((banner) => {
    const url = supabase.storage.from("catalog-banners").getPublicUrl(banner.media_path).data.publicUrl;
    return <aside key={banner.position} aria-label="Реклама" className="absolute top-10 w-[clamp(120px,calc((100vw-1200px)/2),280px)] overflow-hidden rounded-xl border border-[#eadde1] bg-white"
      style={banner.position === "left" ? { right: "calc(100% + 12px)" } : { left: "calc(100% + 12px)" }}>
      <div className="px-3 py-1 text-xs text-[#806b74]">Реклама</div>
      {banner.media_type === "video"
        ? <video src={url} aria-label={banner.title} className="aspect-[1/2] w-full bg-black object-contain" autoPlay muted loop playsInline controls />
        : <img src={url} alt={banner.title} className="aspect-[1/2] w-full object-contain" loading="lazy" />}
      {banner.href && /^https?:\/\//i.test(banner.href) && <a className="block break-words px-3 py-2 text-sm font-semibold text-[#781e38]" href={banner.href}>{banner.title} →</a>}
    </aside>;
  });
}
