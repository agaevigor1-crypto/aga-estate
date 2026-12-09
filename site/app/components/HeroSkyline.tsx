"use client";

import { useEffect, useRef, useState } from "react";
import "./hero-skyline.css";

const buildings = ["left", "middle", "main", "right", "edge"] as const;

export default function HeroSkyline({ label }: { label: string }) {
  const skyline = useRef<HTMLDivElement>(null);
  const [animation, setAnimation] = useState(0);

  useEffect(() => {
    const scene = skyline.current;
    const hero = scene?.parentElement;
    if (!scene || !hero || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    function move(event: PointerEvent) {
      if (event.pointerType !== "mouse" || !scene || !hero) return;
      const bounds = hero.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const x = Math.max(-1, Math.min(1, (event.clientX - bounds.left) / bounds.width * 2 - 1));
      const y = Math.max(-1, Math.min(1, (event.clientY - bounds.top) / bounds.height * 2 - 1));
      scene.style.setProperty("--scene-x", x.toFixed(3));
      scene.style.setProperty("--scene-y", y.toFixed(3));
    }

    function center() {
      scene?.style.removeProperty("--scene-x");
      scene?.style.removeProperty("--scene-y");
    }

    hero.addEventListener("pointermove", move, { passive: true });
    hero.addEventListener("pointerleave", center);
    return () => {
      hero.removeEventListener("pointermove", move);
      hero.removeEventListener("pointerleave", center);
    };
  }, []);

  return <div ref={skyline} className="estate-skyline-scene">
    <div className="estate-skyline-city" aria-hidden="true">
      {buildings.map(name => <div key={name} className={`estate-skyline-layer estate-skyline-${name}`}>
        <div key={animation} className={`estate-skyline-tower ${animation ? "estate-skyline-pulse" : ""}`} />
      </div>)}
    </div>
    <button type="button" className="estate-skyline-interact" aria-label={label}
      onClick={() => setAnimation(current => current + 1)}>
      <span aria-hidden="true">✦</span> {label}
    </button>
  </div>;
}
