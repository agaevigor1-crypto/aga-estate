"use client";

import { useState } from "react";
import type { OutboxListing } from "../lib/listing-outbox";
import { canWriteFolders, chooseFolder, downloadFolder, listingFiles, savedFolder, writeFolder } from "../lib/listing-folder";
import { supabase } from "../lib/supabase";
import { useModerator } from "../lib/use-moderator";

type Posted = { at: string; link: string };
type Item = { listing: OutboxListing; photos: string[]; published: boolean; caption: string; channelReady: boolean; posted: Posted | null };

const button = "rounded-lg border border-[#8b304c] bg-white px-3 py-2 text-xs font-semibold text-[#781e38] disabled:opacity-50";
const primary = "rounded-lg bg-[#781e38] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50";
const when = (value: string) => new Intl.DateTimeFormat("ru-RU", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Tashkent" }).format(new Date(value));

async function call(path: string, init?: RequestInit) {
  const { data } = await supabase.auth.getSession();
  const response = await fetch("/api/admin/listing" + path, { ...init, headers: { authorization: `Bearer ${data.session?.access_token ?? ""}`, "content-type": "application/json" } });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || "Сервер не ответил. Попробуйте ещё раз.");
  return body;
}

/** Для страницы объекта: гость кнопок не видит, а право ещё раз проверяет сервер. */
export default function ListingOutbox({ id }: { id: string }) {
  return useModerator() ? <ListingOutboxButtons id={id} /> : null;
}

/** Для админки: вход там уже проверен, лишний запрос на каждую строку не нужен. */
export function ListingOutboxButtons({ id }: { id: string }) {
  const [open, setOpen] = useState<"channel" | "folder" | null>(null);
  const [item, setItem] = useState<Item | null>(null);
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [link, setLink] = useState("");

  const run = async (action: () => Promise<void>) => {
    setBusy(true); setNote(""); setLink("");
    try { await action(); }
    catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") setNote("Папка не выбрана.");
      else setNote(error instanceof Error ? error.message : "Не получилось.");
    } finally { setBusy(false); }
  };
  const show = (next: "channel" | "folder") => {
    if (open === next) { setOpen(null); return; }
    setOpen(next); setItem(null);
    void run(async () => {
      const loaded = await call("?id=" + id) as Item;
      setItem(loaded); setPhone(loaded.listing.ownerPhone);
    });
  };
  const publish = () => run(async () => {
    const result = await call("", { method: "POST", body: JSON.stringify({ id, again: Boolean(item?.posted) }) });
    setItem((current) => current && { ...current, posted: { at: new Date().toISOString(), link: result.link } });
    setLink(result.link);
    setNote(`Опубликовано в канале, фото: ${result.sent}.` + (result.skipped ? ` Ещё ${result.skipped} не вошли: в альбоме Telegram не больше 10.` : "")
      + (result.logged ? "" : " Запись в журнал не попала: не нажимайте второй раз."));
  });
  const save = (another = false) => run(async () => {
    if (!item) return;
    const root = canWriteFolders() ? await chooseFolder(another ? undefined : await savedFolder()) : null;
    setNote("Собираю фото…");
    const pack = await listingFiles(item.listing, item.photos, phone.trim());
    setNote(root ? "Сохранено: " + await writeFolder(root, pack) : "Скачан архив: " + await downloadFolder(pack));
  });

  return <div className="w-full min-w-0 text-[#28171e]">
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={busy} aria-expanded={open === "channel"} onClick={() => show("channel")} className={button}>В канал</button>
      <button type="button" disabled={busy} aria-expanded={open === "folder"} onClick={() => show("folder")} className={button}>В папку Игорь</button>
    </div>
    {open && <div className="mt-2 space-y-3 rounded-xl border border-[#eadde1] bg-[#fffafb] p-3 text-sm">
      {!item && busy && <p>Загрузка…</p>}
      {item && open === "channel" && <>
        {item.posted && <p className="font-semibold text-[#9a3412]">Уже было в канале {when(item.posted.at)}. {item.posted.link && <a href={item.posted.link} target="_blank" rel="noreferrer" className="underline">Открыть пост</a>}</p>}
        <p className="whitespace-pre-line break-words rounded-lg bg-white p-3">{item.caption}</p>
        <p className="text-xs text-[#806b74]">Фото: {Math.min(item.photos.length, 10)} из {item.photos.length}. Телефон собственника в канал не попадает.</p>
        {!item.channelReady && <p className="text-xs text-[#9a3412]">Канал ещё не подключён к сайту: нужен ключ бота в настройках Vercel.</p>}
        {!item.published && <p className="text-xs text-[#9a3412]">Сначала опубликуйте объявление на сайте.</p>}
        <button type="button" disabled={busy || !item.channelReady || !item.published || !item.photos.length} onClick={() => void publish()} className={primary}>
          {busy ? "Отправляю…" : item.posted ? "Отправить ещё раз" : "Опубликовать в канале"}</button>
      </>}
      {item && open === "folder" && <>
        <label className="block text-xs">Телефон собственника (только в файле Word)
          <input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+998" className="mt-1 w-full rounded-lg border border-[#e5d9de] bg-white px-3 py-2 text-base" /></label>
        {!phone.trim() && <p className="text-xs text-[#9a3412]">Номера собственника в базе нет. Впишите его, иначе в файле будет «не указан».</p>}
        <p className="text-xs text-[#806b74]">{canWriteFolders() ? "В первый раз выберите папку «Игорь объекты». Дальше сайт её помнит." : "Этот браузер не пишет в папки: скачается архив с такой же папкой внутри."}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={() => void save()} className={primary}>{busy ? "Сохраняю…" : canWriteFolders() ? "Сохранить в папку" : "Скачать архив"}</button>
          {canWriteFolders() && <button type="button" disabled={busy} onClick={() => void save(true)} className={button}>Другая папка</button>}
        </div>
      </>}
      {note && <p role="status" className="break-words">{note} {link && <a href={link} target="_blank" rel="noreferrer" className="underline">Открыть</a>}</p>}
    </div>}
  </div>;
}
