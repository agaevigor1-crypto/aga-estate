"use client";

import { useState } from "react";
import { telegramListingPreview } from "../../lib/telegram-hashtags";
import type { Listing } from "./archive";

export default function TelegramListingPreview({ listing }: { listing: Listing }) {
  const [status, setStatus] = useState("");
  const text = telegramListingPreview(listing);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("Текст скопирован.");
    } catch {
      setStatus("Не удалось скопировать. Выделите текст в поле ниже.");
    }
  }
  return <details className="rounded border border-gray-200 p-3">
    <summary className="cursor-pointer font-medium">Черновик для Telegram</summary>
    <textarea aria-label="Текст черновика" readOnly value={text} rows={8} className="mt-2 w-full rounded border p-2" />
    <button type="button" onClick={() => void copy()} className="mt-2 rounded border px-3 py-1">Скопировать текст</button>
    {status && <p role="status" className="mt-1 text-sm">{status}</p>}
  </details>;
}
