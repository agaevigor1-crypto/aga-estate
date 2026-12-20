"use client";

import { createContext, useContext, useState, type CSSProperties, type ReactNode } from "react";
import { siteText } from "../lib/site-language";
import { useSiteLanguage } from "./SiteLanguage";
import "./new-year-decor.css";

const SnowContext = createContext<{ enabled: boolean; toggle: () => void } | null>(null);

const flakes = Array.from({ length: 24 }, (_, index) => {
  const edge = index % 2 === 0 ? (index * 7 + 2) % 17 : 83 + (index * 7 + 2) % 17;
  const left = index % 6 === 0 ? 20 + (index * 13) % 60 : edge;
  return {
    left: `${left}%`,
    "--snow-size": `${index % 6 === 0 ? 5 : 2 + index % 4}px`,
    "--snow-duration": `${15 + (index * 7) % 12}s`,
    "--snow-delay": `-${(index * 19 + 3) % 27}s`,
    "--snow-drift": `${index % 2 === 0 ? 32 : -28}px`,
    "--snow-opacity": index % 6 === 0 ? ".28" : ".58",
  } as CSSProperties;
});

export default function NewYearDecor({ active, children }: { active: boolean; children: ReactNode }) {
  const [enabled, setEnabled] = useState(true);
  return (
    <SnowContext.Provider value={active ? { enabled, toggle: () => setEnabled((value) => !value) } : null}>
      {children}
      {active && enabled && (
        <div className="aga-winter-snow" aria-hidden="true">
          {flakes.map((style, index) => <span key={index} style={style} />)}
        </div>
      )}
    </SnowContext.Provider>
  );
}

export function NewYearSnowSwitch() {
  const snow = useContext(SnowContext);
  const { language } = useSiteLanguage();
  if (!snow) return null;
  const label = siteText(language, "Снег", "Qor", "Snow");
  return (
    <button type="button" className="aga-winter-snow-switch" aria-label={label}
      title={label} aria-pressed={snow.enabled} onClick={snow.toggle}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
        <path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M8.5 4.5 12 8l3.5-3.5M8.5 19.5 12 16l3.5 3.5M4 11l4.8-1.3L7.5 5M16.5 19l-1.3-4.7L20 13M4 13l4.8 1.3L7.5 19M16.5 5l-1.3 4.7L20 11" />
      </svg>
    </button>
  );
}

export function NewYearHeroDecor() {
  return (
    <div className="aga-winter-hero-decor" aria-hidden="true">
      <div className="aga-winter-corner">
        <svg viewBox="0 0 90 90" fill="none" stroke="currentColor" strokeWidth="1">
          <path d="M89 1H47c-9 0-12 7-12 13 0 7 6 11 12 11 5 0 8-4 8-8 0-4-3-7-7-7M89 1v43c0 9-7 12-13 12-7 0-11-6-11-12 0-5 4-8 8-8 4 0 7 3 7 7" />
          <path d="M65 13v22M55.5 18.5l19 11M55.5 29.5l19-11M61 15l4 4 4-4M61 33l4-4 4 4" />
        </svg>
      </div>
      <div className="aga-winter-hero-frost" />
      <div className="aga-winter-hero-tree" />
    </div>
  );
}
