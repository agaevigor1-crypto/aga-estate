"use client";

import Link from "next/link";
import { landscapes } from "../lib/landscapes";
import { useCallback, useEffect, useRef, useState } from "react";
import "./hero-skyline.css";

const allScenes = [
  { id: "day", photographer: "Jaloliddin Ismailov", ru: "Nest One", uz: "Nest One", en: "Nest One",
    factRu: "266,5 м. Самое высокое здание Узбекистана по данным CTBUH.",
    factUz: "266,5 m. CTBUH ma’lumotiga ko‘ra O‘zbekistonning eng baland binosi.", factEn: "At 266.5 m, it is Uzbekistan’s tallest building according to CTBUH." },
  ...landscapes,
  { id: "night", photographer: "Drksll", ru: "Tashkent City ночью", uz: "Tungi Tashkent City", en: "Tashkent City at night",
    factRu: "80 га занимает деловой квартал Tashkent City в центре столицы.",
    factUz: "Poytaxt markazidagi Tashkent City ishbilarmonlik kvartali 80 ga maydonni egallaydi.", factEn: "Tashkent City business district covers 80 hectares in the capital’s centre." },
  { id: "tower", photographer: "Ruhshona ozodova", ru: "Ташкентская телебашня", uz: "Toshkent teleminorasi", en: "Tashkent TV Tower",
    factRu: "375 м. Башню ввели в эксплуатацию 15 января 1985 года.",
    factUz: "375 m. Minora 1985-yil 15-yanvarda foydalanishga topshirilgan.", factEn: "The 375 m tower opened on 15 January 1985." },
  { id: "registan", photographer: "SpeedOfLight", ru: "Регистан, Самарканд", uz: "Registon, Samarqand", en: "Registan, Samarkand",
    factRu: "Медресе Улугбека построили в 1417–1420 годах. Шердор и Тилля-Кари появились в XVII веке.",
    factUz: "Ulug‘bek madrasasi 1417–1420-yillarda qurilgan. Sherdor va Tillakori XVII asrda bunyod etilgan.", factEn: "Ulugh Beg Madrasa was built in 1417–1420. Sher-Dor and Tilla-Kari followed in the 17th century." },
  { id: "new-tashkent", ru: "Новый Ташкент", uz: "Yangi Toshkent", en: "New Tashkent",
    factRu: "Первый камень заложили 18 марта 2023 года. Первый этап рассчитан на 6 000 га. Архитектурная визуализация.",
    factUz: "Ilk tamal toshi 2023-yil 18-martda qo‘yilgan. Birinchi bosqich 6 000 gektarni qamrab oladi. Me’moriy tasvir.", factEn: "Construction began on 18 March 2023. The first phase covers 6,000 hectares. Architectural visualization." },
  { id: "park", ru: "Парк «Янги Ўзбекистон»", uz: "«Yangi O‘zbekiston» bog‘i", en: "Yangi Uzbekistan Park",
    factRu: "Парк площадью 104 га открыли 31 августа 2021 года. Птица Хумо венчает 60-метровый монумент Независимости. Иллюстрация.",
    factUz: "104 gektarlik bog‘ 2021-yil 31-avgustda ochilgan. Xumo qushi 60 metrlik Mustaqillik monumentini bezab turibdi. Illyustratsiya.", factEn: "The 104-hectare park opened on 31 August 2021. The Humo bird tops the 60 m Independence Monument. Illustration." },
] as const;

export default function HeroSkyline({ lang }: { lang: "RU" | "UZ" | "EN" }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [scenes, setScenes] = useState<ReadonlyArray<(typeof allScenes)[number]>>(allScenes);
  const [selected, setSelected] = useState<string>(allScenes[0].id);
  const index = Math.max(0, scenes.findIndex(item => item.id === selected));
  const advance = useCallback((amount: number) => {
    if (scenes.length > 1) setSelected(scenes[(index + amount + scenes.length) % scenes.length].id);
  }, [index, scenes]);
  const [playing, setPlaying] = useState(true);
  const [reduced, setReduced] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const scene = scenes[index];
  const russian = lang === "RU";
  const english = lang === "EN";

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    const hero = root?.parentElement;
    if (!root || !hero) return;
    let start: { x: number; y: number; id: number } | null = null;

    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || reduced) return;
      const bounds = hero.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      root.style.setProperty("--city-x", ((event.clientX - bounds.left) / bounds.width - .5).toFixed(3));
      root.style.setProperty("--city-y", ((event.clientY - bounds.top) / bounds.height - .5).toFixed(3));
    };
    const leave = () => {
      root.style.removeProperty("--city-x");
      root.style.removeProperty("--city-y");
    };
    const down = (event: PointerEvent) => {
      const interactive = event.target instanceof Element && event.target.closest("button, a, select, input, textarea");
      if (event.pointerType === "touch" && !interactive) {
        start = { x: event.clientX, y: event.clientY, id: event.pointerId };
      }
    };
    const cancel = () => { start = null; };
    const up = (event: PointerEvent) => {
      if (!start || start.id !== event.pointerId) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      start = null;
      if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
      setPlaying(false);
      advance(dx < 0 ? 1 : -1);
    };

    hero.addEventListener("pointermove", move, { passive: true });
    hero.addEventListener("pointerleave", leave);
    hero.addEventListener("pointerdown", down, { passive: true });
    hero.addEventListener("pointerup", up, { passive: true });
    hero.addEventListener("pointercancel", cancel);
    return () => {
      hero.removeEventListener("pointermove", move);
      hero.removeEventListener("pointerleave", leave);
      hero.removeEventListener("pointerdown", down);
      hero.removeEventListener("pointerup", up);
      hero.removeEventListener("pointercancel", cancel);
    };
  }, [reduced, advance]);

  useEffect(() => {
    if (scenes.length < 2 || !playing || reduced || hovered || focused) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") advance(1);
    }, 12000);
    return () => window.clearInterval(timer);
  }, [playing, reduced, hovered, focused, advance, scenes.length]);

  function step(amount: number) {
    setPlaying(false);
    advance(amount);
  }

  function skipUnavailable(id: string) {
    setScenes(items => items.filter(entry => entry.id !== id));
  }

  if (!scene) return <div className="estate-city-scenes" data-empty="true" />;

  return <div ref={rootRef} className="estate-city-scenes" data-single={scenes.length === 1}>
    <div className="estate-city-images" aria-hidden="true">
      {scenes.map((item, position) => (
        <div key={item.id} className={`estate-city-frame estate-city-${item.id}`} data-active={position === index}>
          <div className="estate-city-parallax">
            {/* Decorative local photographs, with attribution shown beside the scene controls. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/hero-tashkent/${item.id}.webp`} alt="" loading={position === 0 ? "eager" : "lazy"}
              ref={image => {
                // A cached failure may predate hydration and never fire onError again.
                if (image?.complete && image.naturalWidth === 0) skipUnavailable(item.id);
              }}
              onError={() => skipUnavailable(item.id)}
              fetchPriority={position === 0 ? "high" : "low"} draggable={false} />
          </div>
          <div className="estate-city-glow" />
        </div>
      ))}
    </div>
    <nav aria-label={russian ? "Виды Узбекистана" : english ? "Uzbekistan landmarks" : "O‘zbekiston manzaralari"} className="estate-city-controls"
      onPointerEnter={() => setHovered(true)} onPointerLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}
      onKeyDown={event => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        step(event.key === "ArrowLeft" ? -1 : 1);
      }}>
      <button type="button" className="estate-city-arrow estate-city-prev" onClick={() => step(-1)}
        aria-label={russian ? "Предыдущая сцена" : english ? "Previous scene" : "Oldingi manzara"}>‹</button>
      <button type="button" className="estate-city-arrow estate-city-next" onClick={() => step(1)}
        aria-label={russian ? "Следующая сцена" : english ? "Next scene" : "Keyingi manzara"}>›</button>
      <div className="estate-city-landscapes">
        {landscapes.map(place => (
          <Link key={place.id} prefetch={false} href={"/" + place.id}>
            {russian ? place.ru : english ? place.en : place.uz} <span aria-hidden="true">→</span>
          </Link>
        ))}
      </div>
      <div className="estate-city-caption">
        <div aria-live={playing && !reduced ? "off" : "polite"}>
          <strong>{russian ? scene.ru : english ? scene.en : scene.uz}</strong>
          <p>{russian ? scene.factRu : english ? scene.factEn : scene.factUz}</p>
          {"photographer" in scene && (
            <p>
              {russian ? "Фото" : english ? "Photo" : "Foto"}{" "}
              <a className="underline underline-offset-2" href="/hero-tashkent/credits.txt">
                {scene.photographer}
              </a>
            </p>
          )}
        </div>
      </div>
      <div className="estate-city-buttons">
        {scenes.map((item, position) => <button key={item.id} type="button" className="estate-city-dot"
          onClick={() => { setPlaying(false); setSelected(item.id); }} aria-label={russian ? item.ru : english ? item.en : item.uz} aria-current={position === index ? "true" : undefined} />)}
        {!reduced && <button type="button" onClick={() => setPlaying(current => !current)}
          aria-label={playing ? russian ? "Пауза показа" : english ? "Pause slideshow" : "Namoyishni to‘xtatish" : russian ? "Продолжить показ" : english ? "Resume slideshow" : "Namoyishni davom ettirish"}>
          {playing ? "Ⅱ" : "▷"}
        </button>}
      </div>
    </nav>
  </div>;
}
