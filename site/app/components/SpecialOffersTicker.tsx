"use client";

import Link from "next/link";
import { useState } from "react";
import { nrgSpecialOffers, offersSheetDate } from "../lib/nrg-special-offers";

export default function SpecialOffersTicker({ lang }: { lang: "RU" | "UZ" | "EN" }) {
  const [paused, setPaused] = useState(false);
  const uz = lang === "UZ";
  const en = lang === "EN";
  const label = uz ? "Maxsus takliflar" : en ? "Special offers" : "Специальные предложения";
  return (
    <section className="flex min-h-12 items-center gap-3 overflow-hidden border-y border-[#eadde1] bg-[#f8edf0] px-4 py-2 text-sm text-[#781e38] sm:px-6" aria-label={label}>
      <div className="max-w-32 shrink-0 sm:max-w-none">
        <Link href="/offers" className="block text-xs font-bold underline underline-offset-4 sm:text-sm">{label}</Link>
        <time dateTime={offersSheetDate} className="block text-[11px] text-[#6c525d]">15.12.2026</time>
      </div>
      <div className="special-offers-viewport min-w-0 flex-1 overflow-hidden" data-paused={paused}>
        <div className="special-offers-track flex w-max">
          {[0, 1].map((copy) => (
            <div className="special-offers-group flex shrink-0 items-center" key={copy} aria-hidden={copy === 1 ? true : undefined}>
              {nrgSpecialOffers.slice(0, 8).map(({ id, project, terms: [offer] }) => (
                <Link href={`/offers#${id}`} key={id} tabIndex={copy === 1 || !paused ? -1 : undefined}
                  className="whitespace-nowrap px-4 py-1 underline-offset-4 hover:underline">
                  {project} · {uz ? `${offer.discount}% chegirma` : en ? `${offer.discount}% off` : `скидка ${offer.discount}%`} · {offer.months} {uz ? "oy" : en ? "mo." : "мес."}
                </Link>
              ))}
            </div>
          ))}
        </div>
      </div>
      <button type="button" onClick={() => setPaused((value) => !value)} aria-pressed={paused}
        className="special-offers-pause shrink-0 rounded border border-[#d2acbb] px-2 py-1 text-xs font-semibold">
        {paused ? (uz ? "Davom ettirish" : en ? "Resume" : "Продолжить") : (uz ? "Pauza" : en ? "Pause" : "Пауза")}
      </button>
    </section>
  );
}
