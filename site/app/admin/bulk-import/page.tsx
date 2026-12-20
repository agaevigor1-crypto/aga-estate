"use client";
import TelegramListingPreview from "./TelegramListingPreview";

import Link from "next/link";
import { useEffect, useState, type ChangeEvent } from "react";
import { supabase } from "../../lib/supabase";
import { compressPhoto } from "../../lib/property-photo";
import { categories, fingerprint, problems, readArchive, type Listing, type Row } from "./archive";

import { entries } from "../../lib/location";
const districts = entries.map(e=>e.label);

const inputs = [
  ["title", "Заголовок"], ["price", "Цена, USD"],
  ["area", "Площадь, м²"], ["rooms", "Комнат"], ["floor", "Этаж"], ["total_floors", "Этажность"],
  ["address", "Адрес"], ["landmark", "Ориентир"], ["residential_complex", "ЖК"], ["condition", "Ремонт"],
] as const;
const fieldClass = "mt-1 w-full rounded border border-gray-300 px-2 py-1";

async function publish(row: Row) {
  const { data: existing, error } = await supabase.from("properties").select("id").eq("id", row.id).maybeSingle();
  if (error) throw error;
  if (existing) return "Уже опубликовано этим импортом";
  const paths: string[] = [];
  for (const [index, original] of row.photos.entries()) {
    const photo = await compressPhoto(original);
    const digest = await fingerprint(original);
    const path = `${row.id}/bulk-${index}-${digest}.${photo.name.split(".").at(-1)!.toLowerCase()}`;
    const { error: uploadError } = await supabase.storage.from("property-photos").upload(path, photo, { upsert: true });
    if (uploadError) throw uploadError;
    paths.push(path);
  }
  const procedure = row.listing?.seller_phone === undefined ? "publish_bulk_listing" : "publish_bulk_listing_with_phone";
  const { error: publishError } = await supabase.rpc(procedure, {
    listing_id: row.id, listing: row.listing, photo_paths: paths,
  });
  if (publishError) throw publishError;
  return "Опубликовано";
}

export default function BulkImportPage() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    let active = true;
    void supabase.auth.getUser().then(({ data, error }) => {
      if (active) setAllowed(!error && data.user?.app_metadata?.aga_moderator === true);
    });
    return () => { active = false; };
  }, []);

  function update(folder: string, changes: Partial<Row>) {
    setRows((current) => current.map((row) => row.folder === folder ? { ...row, ...changes } : row));
  }

  async function openArchive(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    setNotice("");
    try {
      const next = await readArchive(file);
      setRows(next);
      setNotice(`Папок в очереди: ${next.length}.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Не удалось прочитать ZIP.");
    } finally {
      setBusy(false);
    }
  }

  const selected = rows.filter((row) => row.selected && row.listing && !row.done && !problems(row).length);
  async function publishSelected() {
    if (!selected.length || !window.confirm(`Опубликовать на сайте выбранные объекты (${selected.length})?`)) return;
    setBusy(true);
    let successful = 0;
    try {
      for (const row of selected) {
        update(row.folder, { status: "Загружаю…" });
        try {
          const status = await publish(row);
          update(row.folder, { status, selected: false, done: true });
          successful++;
        } catch (error) {
          const message = error && typeof error === "object" && "message" in error ? String(error.message) : "ошибка загрузки";
          update(row.folder, { status: `Не удалось опубликовать: ${message}` });
        }
      }
      setNotice(`Готово: ${successful} из ${selected.length}. Строки с ошибками можно повторить.`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-6xl space-y-5 px-4 py-8">
      <Link href="/admin" className="text-[#781e38] underline">Вернуться в админку</Link>
      <h1 className="text-3xl font-bold">Массовый импорт объявлений</h1>
      {allowed === null && <p>Проверяю доступ…</p>}
      {allowed === false && <p>Войдите в админку под аккаунтом модератора.</p>}
      {allowed && (
        <>
          <label className="block">
            ZIP с 1–10 папками. В каждой папке один DOCX и до 20 фото, например 01.jpg и 02.jpg.
            <input type="file" accept=".zip" onChange={openArchive} disabled={busy} className="mt-2 block" />
          </label>
          {notice && <p role="status">{notice}</p>}
          {rows.map((row) => (
            <article key={row.folder} className="rounded-xl border border-gray-300 bg-white p-4">
              <h2 className="font-semibold">{row.folder}</h2>
              {row.listing && (
                <fieldset disabled={busy || row.done} className="mt-2 space-y-2">
                  <div className="flex items-center gap-3">
                    {row.photos[0] && <Cover file={row.photos[0]} />}
                    <label><input type="checkbox" checked={row.selected} onChange={(event) => update(row.folder, { selected: event.target.checked })} /> Опубликовать</label>
                    <span>Фото: {row.photos.length}</span>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {inputs.map(([key, label]) => (
                      <label key={key}>{label}<input className={fieldClass} value={row.listing![key]} onChange={(event) => update(row.folder, { listing: { ...row.listing!, [key]: event.target.value } })} /></label>
                    ))}
                    <label>Район или город *<select required className={fieldClass} value={row.listing.district} onChange={(event) => update(row.folder, { listing: { ...row.listing!, district: event.target.value } })}>
                      <option value="">Выберите район</option>
                      {districts.map((district) => <option key={district}>{district}</option>)}
                    </select></label>
                    <label>Категория<select className={fieldClass} value={row.listing.category} onChange={(event) => update(row.folder, { listing: { ...row.listing!, category: event.target.value as Listing["category"] } })}>
                      {Object.entries(categories).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                    </select></label>
                    <label>Сделка<select className={fieldClass} value={row.listing.deal_type} onChange={(event) => update(row.folder, { listing: { ...row.listing!, deal_type: event.target.value as Listing["deal_type"] } })}>
                      <option value="sale">Продажа</option><option value="rent">Аренда</option>
                    </select></label>
                  </div>
                  <TelegramListingPreview listing={row.listing} />
                  <label className="block">Описание<textarea className={fieldClass} value={row.listing.description} onChange={(event) => update(row.folder, { listing: { ...row.listing!, description: event.target.value } })} /></label>
                  {row.listing.seller_phone !== undefined && <label className="block">Телефон продавца<input type="tel" className={fieldClass} value={row.listing.seller_phone} onChange={(event) => update(row.folder, { listing: { ...row.listing!, seller_phone: event.target.value.replace(/\s/g, "") } })} /></label>}
                  {!!problems(row).length && <p className="text-red-800">Проверьте: {problems(row).join(", ")}.</p>}
                </fieldset>
              )}
              {row.status && <p role="status" className="mt-2">{row.status}</p>}
            </article>
          ))}
          {!!rows.length && <button type="button" disabled={busy || !selected.length} onClick={publishSelected} className="rounded-lg bg-[#781e38] px-4 py-2 font-semibold text-white disabled:opacity-50">Опубликовать выбранные ({selected.length})</button>}
        </>
      )}
    </main>
  );
}

function Cover({ file }: { file: File }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt="Обложка объявления" className="h-14 w-20 rounded object-cover" /> : null;
}
