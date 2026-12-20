"use client";

import { useEffect, useState } from "react";
import LiveListingPhoto from "./LiveListingPhoto";
import { useSiteLanguage } from "./SiteLanguage";
import { siteText } from "../lib/site-language";

export default function LivePhotoSetting({ enabled, onChange, file, url, disabled = false }: {
  enabled: boolean;
  onChange: (enabled: boolean) => void;
  file?: File;
  url?: string;
  disabled?: boolean;
}) {
  const { language } = useSiteLanguage();
  const txt = (ru: string, uz: string, en: string) => siteText(language, ru, uz, en);
  const [localPreview, setLocalPreview] = useState<{ file: File; url: string } | null>(null);
  const [playCount, setPlayCount] = useState(0);

  useEffect(() => {
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    let active = true;
    void Promise.resolve().then(() => { if (active) setLocalPreview({ file, url: objectUrl }); });
    return () => { active = false; URL.revokeObjectURL(objectUrl); };
  }, [file]);

  const source = file ? (localPreview?.file === file ? localPreview.url : undefined) : url;
  return <div className="rounded-xl border border-[#eadde1] p-4">
    <label className="flex cursor-pointer items-center gap-3 font-semibold">
      <input type="checkbox" className="h-5 w-5 accent-[#781e38]" checked={enabled} disabled={disabled}
        onChange={event => onChange(event.target.checked)} />
      {txt("Живая обложка 3D", "Jonli 3D muqova", "Live 3D cover")}
    </label>
    <p className="mt-1 text-xs text-[#806b74]">{txt(
      "Плавное движение главного фото при наведении и на телефоне. Галерея остаётся статичной.",
      "Asosiy surat kursor olib borilganda va telefonda sekin harakatlanadi. Galereya o‘zgarmaydi.",
      "The main photo moves gently on hover and on phones. The gallery stays still."
    )}</p>
    {source && <div className="mt-3 max-w-sm">
      <LiveListingPhoto key={playCount} src={source} alt={txt("Предпросмотр обложки", "Muqovani ko‘rish", "Cover preview")}
        enabled={enabled} preview fit="cover" className="aspect-video rounded-lg" />
      {enabled && <button type="button" className="mt-2 text-sm text-[#781e38] underline" onClick={() => setPlayCount(count => count + 1)}>
        {txt("Повторить предпросмотр", "Ko‘rishni takrorlash", "Replay preview")}
      </button>}
    </div>}
  </div>;
}
