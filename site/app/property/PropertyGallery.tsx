"use client";

import { useEffect, useRef, useState, type ReactNode, type MouseEvent } from "react";

import { useSiteLanguage } from "../components/SiteLanguage";
import { siteText } from "../lib/site-language";

export default function PropertyGallery({
  photos, onLike, children,
  title,
}: {
  photos: string[];
  onLike: () => void;
  children: ReactNode;
  title: string;
}) {
  const { language } = useSiteLanguage();
  const t = (ru: string, uz: string, en: string) => siteText(language, ru, uz, en);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [burst, setBurst] = useState(0);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  function tap(event: MouseEvent) {
    event.stopPropagation();
    if (event.detail === 0) { setOpen(true); return; }
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
      setBurst(value => value + 1);
      onLike();
      return;
    }
    timer.current = setTimeout(() => {
      timer.current = null;
      if (!open) setOpen(true);
    }, 320);
  }
  const heart = burst > 0 && (
    <span key={burst} aria-hidden="true" className="pointer-events-none absolute inset-0 grid place-items-center">
      <svg className="listing-heart size-28 drop-shadow-xl" viewBox="0 0 24 24" fill="#ed2952" stroke="white" strokeWidth="0.9">
        <path d="M12 21C10 19 2 14 2 8a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 6-8 11-10 13Z"/>
      </svg>
    </span>
  );
  const [active, setActive] = useState(0);
  // Остальные фото загружаются только по нажатию «+N».
  const [allThumbs, setAllThumbs] = useState(false);
  const thumbs = allThumbs || photos.length <= 5 ? photos : photos.slice(0, 4);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setBurst(0); setOpen(false); }
      if (event.key === "ArrowRight" && photos.length > 0) {
        setActive((current) => (current + 1) % photos.length);
      }
      if (event.key === "ArrowLeft" && photos.length > 0) {
        setActive((current) => (current - 1 + photos.length) % photos.length);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, photos.length]);

  const move = (step: number) => {
    if (photos.length === 0) return;
    setActive((current) => (current + step + photos.length) % photos.length);
  };

  if (photos.length === 0) {
    return (
      <div className="space-y-3"><div className="flex h-[420px] items-center justify-center rounded-2xl bg-[#f3eaed] text-sm text-[#806b74]">
        {t("Нет фотографий", "Rasmlar yo‘q", "No photos")}
      </div>{children}</div>
    );
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={tap}
        className="relative block w-full touch-manipulation select-none overflow-hidden rounded-2xl bg-[#f3eaed]"
        aria-label={t("Увеличить фото", "Rasmni kattalashtirish", "Enlarge photo")}
      >
        <img
          src={photos[active]}
          alt={`${title} · ${active + 1}`}
          className="h-[clamp(16rem,56vw,26.25rem)] w-full object-contain"
        />
        {!open && heart}
      </button>
      {children}

      <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
        {thumbs.map((photo, index) => (
          <button
            key={`${photo}-${index}`}
            type="button"
            onClick={() => setActive(index)}
            className={`overflow-hidden rounded-lg border-2 ${
              active === index ? "border-[#8b304c]" : "border-transparent"
            }`}
            aria-label={`${t("Фото", "Rasm", "Photo")} ${index + 1}`}
          >
            <img
              src={photo}
              alt={`${title} · ${index + 1}`}
              className="h-20 w-full bg-[#f3eaed] object-contain"
              loading="lazy"
              decoding="async"
            />
          </button>
        ))}
        {thumbs.length < photos.length && <button type="button" onClick={() => setAllThumbs(true)}
          className="h-[5.25rem] rounded-lg bg-[#f3eaed] text-sm font-semibold text-[#8b304c]"
          aria-label={t("Показать все фото", "Barcha rasmlarni ko‘rsatish", "Show all photos")}>+{photos.length - thumbs.length}</button>}
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-4"
          onClick={() => { setBurst(0); setOpen(false); }}
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <button
            type="button"
            onClick={() => { setBurst(0); setOpen(false); }}
            className="absolute z-10 right-6 top-5 text-4xl text-white"
            aria-label={t("Закрыть", "Yopish", "Close")}
          >
            ×
          </button>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              move(-1);
            }}
            className="absolute z-10 left-4 rounded-full bg-white/15 px-4 py-3 text-3xl text-white"
            aria-label={t("Предыдущее фото", "Oldingi rasm", "Previous photo")}
          >
            ‹
          </button>
          <div className="relative touch-manipulation select-none">
          <img
            src={photos[active]}
            alt={`${title} · ${active + 1}`}
            onClick={tap}
            className="max-h-[82vh] max-w-[85vw] rounded-lg object-contain"
          />
          {heart}
          </div>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              move(1);
            }}
            className="absolute z-10 right-4 rounded-full bg-white/15 px-4 py-3 text-3xl text-white"
            aria-label={t("Следующее фото", "Keyingi rasm", "Next photo")}
          >
            ›
          </button>
          <p className="absolute z-10 bottom-5 text-sm text-white">
            {active + 1} / {photos.length}
          </p>
        </div>
      )}
    </div>
  );
}
