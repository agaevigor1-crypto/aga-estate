"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Cover } from "../guides/zhurnal/Art";
import type { Article } from "../guides/zhurnal/journal";

export type JournalSlide = { href: string; tag: string; title: string; text?: string; button: string; art: Article["art"] };

const delay = 5000;

/** Баннеры листаются сами и пальцем. Стоп: касание, фокус, мышь, скрытая вкладка, баннер вне экрана, «меньше движения» в телефоне. */
export default function JournalCarousel({ slides, label, stop, play, goTo }: { slides: JournalSlide[]; label: string; stop: string; play: string; goTo: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);

  const show = (next: number) => {
    const box = track.current;
    if (!box) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.scrollTo({ left: next * box.clientWidth, behavior: calm ? "auto" : "smooth" });
  };

  useEffect(() => {
    const box = track.current;
    if (!box || paused || held || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let visible = false;
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }, { threshold: 0.5 });
    observer.observe(box);
    const timer = setInterval(() => {
      if (visible && !document.hidden) box.scrollTo({ left: ((index + 1) % slides.length) * box.clientWidth, behavior: "smooth" });
    }, delay);
    return () => { clearInterval(timer); observer.disconnect(); };
  }, [index, paused, held, slides.length]);

  return <div role="region" aria-roledescription="carousel" aria-label={label} className="relative overflow-hidden rounded-2xl bg-[#28171e]"
    onPointerEnter={(event) => { if (event.pointerType === "mouse") setHeld(true); }} onPointerLeave={() => setHeld(false)}
    onTouchStart={() => setHeld(true)} onTouchEnd={() => setHeld(false)} onTouchCancel={() => setHeld(false)}
    onFocus={(event) => { if (event.target.matches(":focus-visible")) setHeld(true); }} onBlur={() => setHeld(false)}>
    <div ref={track} className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      onScroll={(event) => { const box = event.currentTarget; const next = Math.round(box.scrollLeft / box.clientWidth); if (next !== index) setIndex(next); }}>
      {slides.map((slide, position) => <Link key={slide.href + slide.tag} href={slide.href} inert={position !== index}
        className="relative flex h-72 w-full shrink-0 snap-center snap-always flex-col items-start overflow-hidden p-5 pb-14 text-white sm:h-80 sm:p-9 sm:pb-16">
        <Cover art={slide.art} className="absolute inset-y-0 right-0 h-full w-full sm:w-3/5" />
        <span className="absolute inset-0 bg-[linear-gradient(90deg,#28171ef5_25%,#28171eb8_65%,#28171e1a)] sm:bg-[linear-gradient(90deg,#28171e_42%,#28171ecc_60%,#28171e10)]" />
        <span className="relative rounded-full bg-[#8b304c] px-3 py-1 text-sm font-semibold">{slide.tag}</span>
        <span className="relative mt-3 max-w-[19rem] text-2xl font-bold leading-tight [text-shadow:0_1px_6px_#28171e] sm:max-w-md sm:text-4xl">{slide.title}</span>
        {slide.text && <span className="relative mt-2 max-w-[17rem] leading-6 [text-shadow:0_1px_5px_#28171e] sm:max-w-sm">{slide.text}</span>}
        <span className="relative mt-auto rounded-full bg-white px-5 py-2.5 font-semibold text-[#781e38]">{slide.button}</span>
      </Link>)}
    </div>
    <div className="absolute bottom-1 right-2 flex items-center">
      {slides.map((slide, position) => <button key={slide.href + slide.tag} type="button" onClick={() => show(position)} aria-label={goTo + " " + (position + 1)} aria-current={position === index}
        className="flex h-11 w-6 items-center justify-center"><span className={"h-2 rounded-full transition-all duration-300 " + (position === index ? "w-5 bg-[#ffb27d]" : "w-2 bg-white/80")} /></button>)}
      <button type="button" onClick={() => setPaused(!paused)} aria-label={paused ? play : stop} className="flex size-11 items-center justify-center text-white">
        <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true">{paused ? <path d="M4 2l10 6-10 6z" /> : <path d="M3 2h4v12H3zM9 2h4v12H9z" />}</svg>
      </button>
    </div>
  </div>;
}
