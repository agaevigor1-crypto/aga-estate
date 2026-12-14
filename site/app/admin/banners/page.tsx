"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "../../lib/supabase";
import type { Banner, BannerMode } from "../../catalog/CatalogBanners";

const extensions: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp",
  "image/gif": "gif", "video/mp4": "mp4", "video/webm": "webm",
};

export default function BannerAdminPage() {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [modes, setModes] = useState<Partial<Record<Banner["position"], BannerMode>>>({});
  const [modesReady, setModesReady] = useState(false);
  const [status, setStatus] = useState("Загрузка…");
  const [ready, setReady] = useState(false);
  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (user?.app_metadata?.aga_moderator !== true) {
        setStatus("Войдите в админку под аккаунтом с правом модерации.");
        return;
      }
      const { data, error } = await supabase.from("catalog_banners").select("*");
      if (error) { setStatus("Раздел баннеров ещё не подключён к базе."); return; }
      setBanners(data ?? []);
      const { data: savedModes, error: modesError } = await supabase.from("catalog_banner_modes").select("position, mode");
      setModes(Object.fromEntries((savedModes ?? []).map(({ position, mode }) => [position, mode])));
      setModesReady(!modesError);
      setStatus("");
      setReady(true);
    }
    void load();
  }, []);

  return <main className="mx-auto max-w-3xl space-y-6 px-5 py-8">
    <Link href="/admin" className="underline">← Админка</Link>
    <h1 className="text-3xl font-bold">Реклама / Баннеры</h1>
    {status && <p role="status">{status}</p>}
    {ready && (["left", "right"] as const).map((position) =>
      <div key={position} className="space-y-3">
        {modesReady && <BannerModeControl position={position} initial={modes[position] ?? "manual"} />}
        <BannerForm position={position} initial={banners.find((banner) => banner.position === position)} />
        {position === "right" && <BannerForm position="right-extra" initial={banners.find((banner) => banner.position === "right-extra")} />}
      </div>
    )}
  </main>;
}

function BannerModeControl({ position, initial }: { position: "left" | "right"; initial: BannerMode }) {
  const [mode, setMode] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  async function saveMode(next: BannerMode) {
    setBusy(true);
    setStatus("");
    try {
      const { error } = await supabase.from("catalog_banner_modes").upsert({ position, mode: next });
      if (error) { setStatus("Не удалось сохранить режим показа."); return; }
      setMode(next);
      setStatus("Режим сохранён.");
    } catch {
      setStatus("Не удалось сохранить режим показа.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="rounded-xl border border-[#eadde1] bg-white p-4">
    <label className="block font-semibold">
      Режим показа · {position === "left" ? "слева" : "справа"}
      <select disabled={busy} value={mode} onChange={(event) => void saveMode(event.target.value as BannerMode)}
        className="mt-2 block w-full rounded border p-2 font-normal">
        <option value="manual">Свой баннер</option>
        <option value="auto">Авто · {position === "left" ? "NRG-BI" : "Murad Buildings"}</option>
        <option value="off">Выключено</option>
      </select>
    </label>
    {status && <p role="status" className="mt-2 text-sm">{status}</p>}
  </div>;
}

function BannerForm({ position, initial }: { position: Banner["position"]; initial?: Banner }) {
  const [saved, setSaved] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const file = values.get("media");
    const title = String(values.get("title") ?? "").trim();
    const href = String(values.get("href") ?? "").trim();
    if (!title || (href && !/^https?:\/\//i.test(href))) {
      setStatus("Укажите название и, если нужна ссылка, используйте http или https.");
      return;
    }
    let media_path = saved?.media_path;
    let media_type = saved?.media_type;
    setBusy(true);
    setStatus("");
    try {
      if (file instanceof File && file.size > 0) {
        const extension = extensions[file.type];
        if (!extension || file.size > 15 * 1024 * 1024) {
          setStatus("Выберите изображение или видео размером до 15 МБ.");
          return;
        }
        const path = `${position}/${crypto.randomUUID()}.${extension}`;
        const { error } = await supabase.storage.from("catalog-banners").upload(path, file);
        if (error) { setStatus("Не удалось загрузить файл."); return; }
        media_path = path;
        media_type = file.type.startsWith("video/") ? "video" : "image";
      }
      if (!media_path || !media_type) { setStatus("Выберите файл баннера."); return; }
      const banner: Banner = { position, media_path, media_type, title, href: href || null, enabled: values.has("enabled") };
      const { error } = await supabase.from("catalog_banners").upsert(banner);
      if (error) { setStatus("Не удалось сохранить баннер."); return; }
      setSaved(banner);
      const input = form.elements.namedItem("media");
      if (input instanceof HTMLInputElement) input.value = "";
      setStatus(banner.enabled ? "Баннер включён." : "Баннер выключен.");
    } catch {
      setStatus("Проверьте подключение к интернету и повторите сохранение.");
    } finally {
      setBusy(false);
    }
  }

  return <form onSubmit={save} className="space-y-4 rounded-xl border border-[#eadde1] bg-white p-5">
    <h2 className="text-xl font-semibold">{position === "left" ? "Слева от каталога" : position === "right" ? "Справа · верхняя карточка" : "Справа · нижняя карточка"}</h2>
    <fieldset disabled={busy} className="space-y-4">
      <label className="block">Название<input name="title" className="block w-full rounded border p-2" defaultValue={initial?.title} maxLength={120} required /></label>
      <label className="block">Ссылка по клику<input name="href" type="url" className="block w-full rounded border p-2" defaultValue={initial?.href ?? ""} /></label>
      <label className="block">Файл до 15 МБ<input name="media" type="file" className="block w-full" accept={Object.keys(extensions).join(",")} /></label>
      {saved && <a className="block underline" href={supabase.storage.from("catalog-banners").getPublicUrl(saved.media_path).data.publicUrl} target="_blank" rel="noreferrer">Открыть загруженный файл</a>}
      <label className="block"><input name="enabled" type="checkbox" defaultChecked={initial?.enabled ?? (position === "left")} /> Показывать в каталоге</label>
      <button className="rounded bg-[#781e38] px-4 py-2 text-white" type="submit">{busy ? "Сохраняю…" : "Сохранить баннер"}</button>
    </fieldset>
    {status && <p role="status">{status}</p>}
  </form>;
}
