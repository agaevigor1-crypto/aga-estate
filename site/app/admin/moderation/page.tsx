"use client";
import PropertyMap from "../../components/PropertyMap";
import {readPropertyLocation} from "../../lib/property-location";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import CommentModeration from "./CommentModeration";
import { supabase } from "../../lib/supabase";

type Submission = {
  id: string; payload: Record<string, unknown>; revision: number;
  photo_paths: string[]; review_flag: string | null;
};

export default function ModerationPage() {
  const [items, setItems] = useState<Submission[]>([]);
  const [ready, setReady] = useState(false);
  const [allowed, setAllowed] = useState(false);
  const [error, setError] = useState("");
  const [manualReview, setManualReview] = useState<boolean | null>(null);
  const [savingMode, setSavingMode] = useState(false);
  const [modeMessage, setModeMessage] = useState("");

  const refresh = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    const moderator = user?.app_metadata?.aga_moderator === true;
    setAllowed(moderator); setReady(true);
    if (!moderator) { setItems([]); return; }
    const { data: mode, error: modeError } = await supabase.rpc("guest_listing_review_mode");
    setManualReview(modeError || typeof mode !== "boolean" ? null : mode);
    const { data, error: queryError } = await supabase.from("property_submissions")
      .select("id,payload,revision,photo_paths,review_flag").eq("status", "pending").order("created_at").limit(100);
    if (queryError) { setItems([]); setError("Не удалось загрузить очередь. Проверьте настройки Supabase."); }
    else { setError(""); setItems(data ?? []); }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  async function changeMode(manual: boolean) {
    setSavingMode(true);
    setModeMessage("");
    try {
      const { data, error } = await supabase.rpc("guest_listing_review_mode", { new_mode: manual });
      if (error || typeof data !== "boolean") {
        setModeMessage("Не удалось изменить режим. Попробуйте снова.");
        return;
      }
      setManualReview(data);
      setModeMessage("Режим сохранён.");
    } finally {
      setSavingMode(false);
    }
  }

  return <><main className="mx-auto max-w-5xl px-4 py-8">
    <Link href="/admin" className="text-[#781e38] underline">Вернуться в админку</Link>
    <h1 className="my-4 text-3xl font-bold">Модерация объявлений</h1>
    {error && <p role="alert">{error}</p>}
    {allowed && <div className="mb-5 rounded-xl border bg-white p-4">
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={manualReview === true} disabled={manualReview === null || savingMode}
          onChange={event => void changeMode(event.target.checked)} />
        Проверять вручную все новые объявления
      </label>
      <p className="mt-2 text-sm">{manualReview === null
        ? "Настройка режима недоступна."
        : manualReview
          ? "Все объявления, прошедшие автопроверку, поступают в очередь."
          : "Объявления без замечаний публикуются сразу. Спорные поступают в очередь."}</p>
      {modeMessage && <p role="status" className="mt-2 text-sm">{modeMessage}</p>}
    </div>}
    {!ready ? <p>Загружаю…</p> : !allowed ? <p>Для доступа нужна роль модератора.</p> :
      items.length ? <div className="space-y-4">{items.map(item => <ModerationCard key={item.id} item={item} onDone={refresh} />)}</div> :
        <p>Заявок на проверке пока нет.</p>}
    {allowed && <CommentModeration />}
  </main></>;
}

const fields: Record<string, string> = {
  title: "Заголовок", category: "Категория", price: "Цена, у.е.", district: "Район", complex: "ЖК",
  rooms: "Комнаты", area: "Площадь", floor: "Этаж", totalFloors: "Этажность", address: "Адрес",
  landmark: "Ориентир", cadastral_number: "Кадастровый номер", phone: "Телефон", description: "Описание", condition: "Состояние",
  layout: "Планировка", poster_type: "Автор", mortgage_amount: "Ипотека", amenities: "Удобства",
};

function ModerationCard({ item, onDone }: { item: Submission; onDone: () => Promise<void> }) {
  const [note, setNote] = useState("");
  const [propertyId, setPropertyId] = useState("");
  const [decision, setDecision] = useState<"published" | "rejected">("rejected");
  const [photos, setPhotos] = useState<{ order: number; url: string }[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function loadPhotos() {
    const { data, error } = await supabase.storage.from("property-submission-photos").createSignedUrls(item.photo_paths, 300);
    const links = data?.flatMap(({ signedUrl }, order) => signedUrl ? [{ order, url: signedUrl }] : []) ?? [];
    setPhotos(links);
    setMessage(error || links.length !== item.photo_paths.length ? "Часть фотографий недоступна." : "");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setMessage("");
    try {
      const { error } = await supabase.rpc("review_property_submission", {
        listing_id: item.id, expected_revision: item.revision, decision,
        note: decision === "rejected" ? note.trim() : null,
        public_id: decision === "published" ? propertyId.trim() : null,
      });
      if (error) { setMessage("Не удалось сохранить решение. Проверьте ID опубликованного объекта или обновите очередь."); return; }
      await onDone();
    } catch { setMessage("Проверьте соединение и обновите очередь."); }
    finally { setBusy(false); }
  }

  return <article className="rounded-xl border border-[#eadde1] bg-white p-5">
    <h2 className="break-words text-xl font-semibold">{String(item.payload.title ?? "Заявка")}</h2>
    {item.review_flag && <p className="mt-2 rounded bg-amber-50 p-3 text-sm">{item.review_flag}</p>}
    <dl className="my-4 grid gap-2 text-sm sm:grid-cols-2">
      {Object.entries(fields).map(([key, label]) => {
        const value = item.payload[key];
        return value ? <div key={key} className="break-words"><dt className="font-medium">{label}</dt><dd className="whitespace-pre-wrap">{String(value)}</dd></div> : null;
      })}
    </dl>
    {readPropertyLocation(item.payload.location) && <details><summary>Посмотреть точку на карте</summary><PropertyMap point={readPropertyLocation(item.payload.location)}/></details>}
    <button type="button" className="text-[#781e38] underline" onClick={() => void loadPhotos()}>Показать фото ({item.photo_paths.length})</button>
    <div className="my-3 flex flex-wrap gap-3">{photos.map(({ order, url }) => <a key={order} href={url} target="_blank" rel="noreferrer"><img className="h-24 w-28 rounded object-cover" src={url} alt={order ? "Фото " + (order + 1) : "Главное фото"} /></a>)}</div>
    <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
      <label>Решение<select className="block w-full rounded border p-2" value={decision} onChange={e => setDecision(e.target.value as typeof decision)}>
        <option value="rejected">Отклонить</option><option value="published">Связать с опубликованным объектом</option>
      </select></label>
      {decision === "rejected" ? <label>Причина для автора<input className="block w-full rounded border p-2" required minLength={4} maxLength={1000} value={note} onChange={e => setNote(e.target.value)} /></label> :
        <label>ID карточки из каталога<input className="block w-full rounded border p-2" required pattern="[0-9a-fA-F-]{36}" value={propertyId} onChange={e => setPropertyId(e.target.value)} /></label>}
      <button disabled={busy} className="rounded bg-[#781e38] p-2 font-semibold text-white disabled:opacity-60">Сохранить решение</button>
    </form>
    {message && <p className="mt-2 text-sm" role="alert">{message}</p>}
  </article>;
}
