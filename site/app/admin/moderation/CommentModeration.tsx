"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

type Comment = { id: string; property_id: string; body: string; status: "pending" | "approved" };

export default function CommentModeration() {
  const [items, setItems] = useState<Comment[]>([]);
  const [approved, setApproved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    const { data, error } = await supabase.from("property_comments").select("id,property_id,body,status")
      .eq("status", approved ? "approved" : "pending")
      .order("created_at", { ascending: !approved }).limit(50);
    setItems(data as Comment[] ?? []);
    setError(error ? "Не удалось загрузить комментарии." : "");
  }, [approved]);

  useEffect(() => { void refresh(); }, [refresh]);

  async function review(id: string, approve: boolean) {
    setBusy(true);
    const { error } = await supabase.rpc("review_property_comment", { comment_id: id, approve });
    await refresh();
    if (error) setError("Решение не сохранено. Возможно, комментарий уже обработан.");
    setBusy(false);
  }

  return (
    <section className="mt-10 border-t border-[#eadde1] pt-6">
      <h2 className="text-2xl font-bold">Модерация комментариев</h2>
      <div className="my-4 flex flex-wrap gap-4 text-sm text-[#781e38]">
        <button type="button" aria-pressed={!approved} disabled={busy} onClick={() => setApproved(false)}>На проверке</button>
        <button type="button" aria-pressed={approved} disabled={busy} onClick={() => setApproved(true)}>Опубликованные</button>
      </div>
      {error ? <p role="alert">{error}</p> : items.length === 0 ? <p>В этом списке пока пусто.</p> : (
        <ul className="space-y-3">
          {items.map((item) => (
            <li key={item.id} className="rounded-xl border border-[#eadde1] p-4">
              <Link href={`/property/${item.property_id}`} className="text-sm text-[#781e38] underline">Открыть объявление</Link>
              <p className="my-3 whitespace-pre-wrap break-words">{item.body}</p>
              <div className="flex flex-wrap gap-4 text-sm">
                {item.status === "pending" && <button type="button" disabled={busy} onClick={() => void review(item.id, true)} className="text-[#781e38]">Одобрить</button>}
                <button type="button" disabled={busy} onClick={() => void review(item.id, false)} className="text-red-700">
                  {item.status === "approved" ? "Скрыть" : "Отклонить"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
