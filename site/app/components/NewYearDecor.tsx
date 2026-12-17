"use client";

import Image from "next/image";
import { useState, type CSSProperties } from "react";
import { siteText } from "../lib/site-language";
import { useSiteLanguage } from "./SiteLanguage";
import "./new-year-decor.css";

const flakes = Array.from({ length: 24 }, (_, index) => ({
  left: `${(index * 37 + 3) % 100}%`,
  "--snow-size": `${index % 6 === 0 ? 7 : 3 + index % 3}px`,
  "--snow-duration": `${13 + (index * 7) % 11}s`,
  "--snow-delay": `-${(index * 19 + 3) % 25}s`,
  "--snow-drift": `${index % 2 === 0 ? 42 : -36}px`,
}) as CSSProperties);

export default function NewYearDecor() {
  const { language } = useSiteLanguage();
  const [snowOn, setSnowOn] = useState(true);
  const snowLabel = siteText(language, "Снег", "Qor", "Snow");

  return (
    <>
      <div className="aga-winter-strip">
        <div className="aga-winter-decoration" aria-hidden="true">
          <Image
            src="/new-year-2027/father-frost.webp"
            className="aga-winter-figure"
            width={155}
            height={300}
            alt=""
            unoptimized
          />
          <div className="aga-winter-title">
            <span className="aga-winter-diamond" />
            <span>NEW YEAR <strong>2027</strong></span>
            <span className="aga-winter-diamond" />
          </div>
          <Image
            src="/new-year-2027/fir-and-gifts.webp"
            className="aga-winter-tree"
            width={181}
            height={300}
            alt=""
            unoptimized
          />
        </div>
        <button
          type="button"
          className="aga-winter-snow-switch"
          aria-pressed={snowOn}
          onClick={() => setSnowOn((enabled) => !enabled)}
        >
          <span aria-hidden="true">❄</span> {snowLabel}
        </button>
      </div>
      {snowOn && (
        <div className="aga-winter-snow" aria-hidden="true">
          {flakes.map((style) => <span key={style.left} style={style} />)}
        </div>
      )}
    </>
  );
}
