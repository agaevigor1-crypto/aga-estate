"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "../lib/supabase";

type Comment = { id: string; body: string; created_at: string };

const errors: Record<string, string> = {
  comment_login_required: "Войдите и подтвердите электронную почту.",
  comment_invalid_length: "Напишите от 3 до 1000 символов.",
  comment_language: "Уберите мат и оскорбления, затем попробуйте снова.",
  comment_unavailable: "Комментарии к этому объявлению недоступны.",
  comment_rate_limit: "Подождите 20 секунд перед следующей отправкой.",
};

const dateFormat = new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium", timeZone: "Asia/Tashkent" });

export default function PropertyComments({ propertyId }: { propertyId: string }) {
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setSignedIn(Boolean(session?.user));
    });
    supabase.from("property_comments").select("id,body,created_at")
      .eq("property_id", propertyId).eq("status", "approved")
      .order("created_at", { ascending: false }).limit(50)
      .then(({ data, error }) => {
        if (active) {
          setComments(data ?? []);
          setLoadFailed(Boolean(error));
        }
      });
    return () => { active = false; subscription.unsubscribe(); };
  }, [propertyId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const { error } = await supabase.rpc("submit_property_comment", {
        listing_id: propertyId,
        comment_body: body.trim(),
      });
      if (error) {
        setError(errors[error.message] ?? "Не удалось отправить комментарий. Попробуйте ещё раз.");
        return;
      }
      setBody("");
      setNotice("Комментарий опубликован.");
      const { data } = await supabase.from("property_comments").select("id,body,created_at")
        .eq("property_id", propertyId).eq("status", "approved")
        .order("created_at", { ascending: false }).limit(50);
      if (data) setComments(data);
    } catch {
      setError("Не удалось отправить комментарий. Попробуйте ещё раз.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="comments-heading" className="mt-12 max-w-3xl border-t border-[#eadde1] pt-7">
      <h2 id="comments-heading" className="text-2xl font-bold">Комментарии</h2>
      {loadFailed ? <p className="mt-4 text-sm text-gray-600">Комментарии сейчас недоступны.</p> : (
        <>
          {signedIn === true && (
            <form onSubmit={submit} className="mt-4 space-y-3">
              <label htmlFor="comment-body" className="block text-sm font-semibold">Ваш комментарий</label>
              <textarea id="comment-body" required minLength={3} maxLength={1000} rows={3} value={body}
                onChange={(event) => setBody(event.target.value)}
                className="w-full rounded-xl border border-[#eadde1] p-3" />
              <p className="text-sm text-gray-600">Пишите по теме объявления. Автоматический фильтр блокирует мат и оскорбления.</p>
              <button type="submit" disabled={busy || body.trim().length < 3}
                className="rounded-xl bg-[#781e38] px-4 py-2 font-semibold text-white disabled:opacity-60">
                {busy ? "Отправляем…" : "Опубликовать комментарий"}
              </button>
              {notice && <p role="status">{notice}</p>}
              {error && <p role="alert" className="text-red-700">{error}</p>}
            </form>
          )}
          {signedIn === false && <p className="mt-4 text-sm"><Link href="/account" className="text-[#781e38] underline">Войдите в кабинет</Link>, чтобы оставить комментарий.</p>}
          {comments === null ? <p className="mt-4 text-sm text-gray-600">Загружаем комментарии…</p> :
            comments.length === 0 ? <p className="mt-5 text-sm text-gray-600">Комментариев пока нет.</p> :
            <ul className="mt-5 divide-y divide-[#eadde1]">
              {comments.map((item) => (
                <li key={item.id} className="py-4">
                  <time dateTime={item.created_at} className="text-xs text-gray-600">{dateFormat.format(new Date(item.created_at))}</time>
                  <p className="mt-1 whitespace-pre-wrap break-words">{item.body}</p>
                </li>
              ))}
            </ul>}
        </>
      )}
    </section>
  );
}
