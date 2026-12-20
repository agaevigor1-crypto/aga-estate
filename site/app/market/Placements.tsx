"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { PublicProperty } from "../lib/public-properties";
import { siteText } from "../lib/site-language";
import { useSiteLanguage } from "../components/SiteLanguage";
import type { Score } from "./layout-feed";
import { Exposure, track } from "./Events";
const money = (n: number) =>
  "$" + n.toLocaleString("ru-RU", { maximumFractionDigits: 2 });
export function Placement({
  property: p,
  score,
  plan,
}: {
  property: PublicProperty;
  score?: Score;
  plan?: string;
}) {
  const { language: l } = useSiteLanguage();
  const phone = p.sellerPhone.replace(/\D/g, "");
  const premium = plan === "PREMIUM" || plan === "TURBO";
  return (
    <article
      className={
        "aga-placement relative flex flex-col overflow-hidden rounded-2xl border bg-white " +
        (score ? "border-stone-200" : "border-[#ceaa63]") +
        (premium ? " sm:col-span-2" : "")
      }
    >
      <Exposure id={p.id} plan={plan} />
      <Link href={"/property/" + p.id} className="block grow">
        <div className={"relative bg-[#391427] " + (premium ? "h-64" : "h-44")}>
          {p.photos[0] && (
            <img
              alt=""
              className="size-full object-cover"
              src={p.photos[0]}
              loading="lazy"
            />
          )}
          <span className="absolute left-3 top-3 rounded-full bg-[#51132c] px-3 py-1 text-xs font-semibold text-[#ffe3a0]">
            {score
              ? siteText(l, "Ниже рынка", "Bozordan past", "Below market") +
                " −" +
                score.discount +
                "%"
              : siteText(l, "Реклама", "Reklama", "Ad") +
                " · " +
                plan?.replace("_", " ")}
          </span>
        </div>
        <div className="p-4">
          <p className="text-sm text-stone-600">
            {p.district} · {p.area} м²
          </p>
          <h3 className="my-1 line-clamp-2 font-semibold">{p.title}</h3>
          {score && score.drop_pct > 0 && score.old_price && (
            <div className="text-sm">
              <del>{money(score.old_price)}</del> ↓ {score.drop_pct}%
            </div>
          )}
          <strong className="text-xl text-[#781e38]">
            {p.currency === "USD" ? money(p.price) : p.price + " " + p.currency}
          </strong>
          {score && (
            <div className="mt-1 text-sm">
              {money(score.unit)}/м² ·{" "}
              {siteText(l, "Медиана", "Mediana", "Median")}{" "}
              {money(score.median)}/м² ({score.peers})
            </div>
          )}
        </div>
      </Link>
      <div className="flex flex-wrap gap-3 px-4 pb-4 text-sm font-semibold text-[#781e38]">
        <Link href={"/property/" + p.id}>
          {siteText(l, "Подробнее", "Batafsil", "Details")}
        </Link>
        {phone.length >= 9 && (
          <>
            <a href={"tel:+" + phone} onClick={() => track(p.id, "phone")}>
              {siteText(l, "Позвонить", "Qo‘ng‘iroq", "Call")}
            </a>
            <a
              href={"https://t.me/+" + phone}
              onClick={() => track(p.id, "telegram")}
            >
              {siteText(l, "Написать", "Yozish", "Message")}
            </a>
          </>
        )}
      </div>
    </article>
  );
}
export function Rail({
  items,
  vip = false,
}: {
  items: { property: PublicProperty; score?: Score }[];
  vip?: boolean;
}) {
  const { language: l } = useSiteLanguage();
  const [paused, pause] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || paused || items.length < 2) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const timer = setInterval(() => {
      if (
        document.hidden ||
        motion.matches ||
        el.matches(":hover,:focus-within")
      )
        return;
      const step = (el.firstElementChild?.clientWidth || 0) + 16;
      el.scrollTo({
        left:
          el.scrollLeft + el.clientWidth >= el.scrollWidth - 3
            ? 0
            : el.scrollLeft + step,
        behavior: "smooth",
      });
    }, 6000);
    return () => clearInterval(timer);
  }, [items.length, paused]);
  if (!items.length) return null;
  return (
    <section className="mx-auto mb-8 max-w-6xl">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold text-[#681833]">
          {vip
            ? "VIP · " + siteText(l, "Реклама", "Reklama", "Advertising")
            : siteText(
                l,
                "Лидеры предложений",
                "Eng yaxshi takliflar",
                "Best deals",
              )}
        </h2>
        {items.length > 1 && (
          <button
            type="button"
            className="rounded-lg border px-3 py-2 text-sm"
            onClick={() => pause(!paused)}
          >
            {paused
              ? siteText(l, "Продолжить", "Davom etish", "Resume")
              : siteText(l, "Пауза", "Pauza", "Pause")}
          </button>
        )}
      </div>
      <div
        ref={ref}
        onTouchStart={() => pause(true)}
        className="grid snap-x snap-mandatory auto-cols-[88%] grid-flow-col gap-4 overflow-x-auto pb-3 sm:auto-cols-[47%] lg:auto-cols-[32%]"
      >
        {items.map((item) => (
          <div className="grid snap-start" key={item.property.id}>
            <Placement {...item} plan={vip ? "VIP" : undefined} />
          </div>
        ))}
      </div>
    </section>
  );
}
