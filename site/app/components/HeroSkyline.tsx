"use client";

import { useEffect, useRef, useState } from "react";
import "./hero-skyline.css";

const scenes = [
  { id: "day", ru: "Nest One", uz: "Nest One", author: "Solijonovm1996", shareAlike: true,
    photo: "https://commons.wikimedia.org/wiki/File:TashkentCity.jpg",
    factRu: "266,5 м. Самое высокое здание Узбекистана по данным CTBUH.",
    factUz: "266,5 m. CTBUH ma’lumotiga ko‘ra O‘zbekistonning eng baland binosi.",
    reference: "https://www.skyscrapercenter.com/building/b/40870" },
  { id: "night", ru: "Tashkent City ночью", uz: "Tungi Tashkent City", author: "Drksll", shareAlike: true,
    photo: "https://commons.wikimedia.org/wiki/File:Tashkent_City_at_Night.jpg",
    factRu: "80 га занимает деловой квартал Tashkent City в центре столицы.",
    factUz: "Poytaxt markazidagi Tashkent City ishbilarmonlik kvartali 80 ga maydonni egallaydi.",
    reference: "https://tcibc.uz/o-tashkent-city/cel/" },
  { id: "tower", ru: "Ташкентская телебашня", uz: "Toshkent teleminorasi", author: "Ruhshona ozodova", shareAlike: false,
    photo: "https://commons.wikimedia.org/wiki/File:Tungi_teleminora.jpg",
    factRu: "375 м. Башню ввели в эксплуатацию 15 января 1985 года.",
    factUz: "375 m. Minora 1985-yil 15-yanvarda foydalanishga topshirilgan.",
    reference: "https://www.dkm.gov.uz/ru/pamatnik-arhitektury-i-gradostroitelstva-uzbekistana-taskentskaa-telebasna" },
  { id: "registan", ru: "Регистан, Самарканд", uz: "Registon, Samarqand", author: "SpeedOfLight", shareAlike: false,
    photo: "https://commons.wikimedia.org/wiki/File:Registan,_Samarkand_at_night.jpg",
    factRu: "Медресе Улугбека построили в 1417–1420 годах. Шердор и Тилля-Кари появились в XVII веке.",
    factUz: "Ulug‘bek madrasasi 1417–1420-yillarda qurilgan. Sherdor va Tillakori XVII asrda bunyod etilgan.",
    reference: "https://whc.unesco.org/en/list/603/" },
] as const;

function step(index: number, amount: number) {
  return (index + amount + scenes.length) % scenes.length;
}

export default function HeroSkyline({ lang }: { lang: "RU" | "UZ" }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [reduced, setReduced] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const scene = scenes[index];
  const russian = lang === "RU";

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
      setIndex(current => step(current, dx < 0 ? 1 : -1));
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
  }, [reduced]);

  useEffect(() => {
    if (!playing || reduced || hovered || focused) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") setIndex(current => step(current, 1));
    }, 12000);
    return () => window.clearInterval(timer);
  }, [playing, reduced, hovered, focused, index]);

  function show(next: number) {
    setPlaying(false);
    setIndex(next);
  }

  return <div ref={rootRef} className="estate-city-scenes">
    <div className="estate-city-images" aria-hidden="true">
      {scenes.map((item, position) => (
        <div key={item.id} className={`estate-city-frame estate-city-${item.id}`} data-active={position === index}>
          <div className="estate-city-parallax">
            {/* Decorative local photographs, with attribution shown beside the scene controls. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/hero-tashkent/${item.id}.webp`} alt="" loading={position === 0 ? "eager" : "lazy"}
              fetchPriority={position === 0 ? "high" : "low"} draggable={false} />
          </div>
          <div className="estate-city-glow" />
        </div>
      ))}
    </div>
    <nav aria-label={russian ? "Виды Узбекистана" : "O‘zbekiston manzaralari"} className="estate-city-controls"
      onPointerEnter={() => setHovered(true)} onPointerLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}
      onKeyDown={event => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        show(step(index, event.key === "ArrowLeft" ? -1 : 1));
      }}>
      <button type="button" className="estate-city-arrow estate-city-prev" onClick={() => show(step(index, -1))}
        aria-label={russian ? "Предыдущая сцена" : "Oldingi manzara"}>‹</button>
      <button type="button" className="estate-city-arrow estate-city-next" onClick={() => show(step(index, 1))}
        aria-label={russian ? "Следующая сцена" : "Keyingi manzara"}>›</button>
      <div className="estate-city-caption">
        <div aria-live={playing && !reduced ? "off" : "polite"}>
          <strong>{russian ? scene.ru : scene.uz}</strong>
          <p>{russian ? scene.factRu : scene.factUz}</p>
        </div>
        <details className="estate-city-credit" key={scene.id}>
          <summary>{russian ? "Об источниках" : "Manbalar"}</summary>
          <div>
            <a href={scene.reference} target="_blank" rel="noreferrer">{russian ? "Источник факта" : "Ma’lumot manbasi"}</a>
            <a href={scene.photo} target="_blank" rel="noreferrer">{russian ? "Фото" : "Surat"} · {scene.author}</a>
            <a href={scene.shareAlike ? "https://creativecommons.org/licenses/by-sa/4.0/" : "https://creativecommons.org/licenses/by/4.0/"}
              target="_blank" rel="noreferrer">{scene.shareAlike ? "CC BY-SA 4.0" : "CC BY 4.0"}</a>
          </div>
        </details>
      </div>
      <div className="estate-city-buttons">
        {scenes.map((item, position) => <button key={item.id} type="button" className="estate-city-dot"
          onClick={() => show(position)} aria-label={russian ? item.ru : item.uz} aria-current={position === index ? "true" : undefined} />)}
        {!reduced && <button type="button" onClick={() => setPlaying(current => !current)}
          aria-label={playing ? russian ? "Пауза показа" : "Namoyishni to‘xtatish" : russian ? "Продолжить показ" : "Namoyishni davom ettirish"}>
          {playing ? "Ⅱ" : "▷"}
        </button>}
      </div>
    </nav>
  </div>;
}
