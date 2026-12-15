"use client";

import { useState } from "react";
import ShareListing, { shareLimit } from "../components/ShareListing";

export default function FavoriteShare({ items }: { items: { id: string; title: string }[] }) {
  const [selecting, setSelecting] = useState(false);
  const [ids, setIds] = useState<string[]>([]);
  const selected = ids.filter((id) => items.some((item) => item.id === id));
  if (!items.length) return null;
  return (
    <div className="mt-3 space-y-3">
      <button type="button" onClick={() => setSelecting((value) => !value)} aria-expanded={selecting}
        className="rounded-xl border border-[#dcbfc9] bg-white px-4 py-2 text-sm font-semibold text-[#781e38]">
        {selecting ? "Закрыть выбор" : "Собрать подборку"}
      </button>
      {selecting && (
        <fieldset className="space-y-2 rounded-xl border border-[#eadde1] bg-white px-4 pb-4 pt-2">
          <legend className="px-1 text-sm font-medium">Выберите до {shareLimit} объектов</legend>
          {items.map((item) => (
            <label key={item.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={selected.includes(item.id)} disabled={!selected.includes(item.id) && selected.length >= shareLimit}
                onChange={(event) => setIds(event.target.checked ? [...selected, item.id] : selected.filter((id) => id !== item.id))} />
              {item.title}
            </label>
          ))}
          {!!selected.length && <ShareListing path={`/collection?ids=${selected.join(",")}`}
            title="Подборка недвижимости A.G.A. Estate" label={`Поделиться подборкой (${selected.length})`} />}
        </fieldset>
      )}
    </div>
  );
}
