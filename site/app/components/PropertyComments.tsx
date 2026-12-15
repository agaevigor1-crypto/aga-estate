"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "../lib/supabase";
import { useSiteLanguage } from "./SiteLanguage";
import { siteText } from "../lib/site-language";

type Comment = { id: string; body: string; created_at: string };

export default function PropertyComments({ propertyId }: { propertyId: string }) {
  const { language } = useSiteLanguage();
  const txt = (ru: string, uz: string, en: string) => siteText(language, ru, uz, en);
  const dateFormat = new Intl.DateTimeFormat(language === "EN" ? "en-US" : language === "UZ" ? "uz-UZ" : "ru-RU", { dateStyle: "medium", timeZone: "Asia/Tashkent" });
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
        const messages: Record<string, string> = {
          comment_login_required: txt("Войдите и подтвердите электронную почту.", "Kiring va elektron pochtangizni tasdiqlang.", "Sign in and verify your email."),
          comment_invalid_length: txt("Напишите от 3 до 1000 символов.", "3 dan 1000 tagacha belgi kiriting.", "Write between 3 and 1,000 characters."),
          comment_language: txt("Уберите мат и оскорбления, затем попробуйте снова.", "Haqoratli so‘zlarni olib tashlab, qayta urinib ko‘ring.", "Remove abusive language and try again."),
          comment_unavailable: txt("Комментарии к этому объявлению недоступны.", "Bu e’longa izoh yozib bo‘lmaydi.", "Comments are unavailable for this listing."),
          comment_rate_limit: txt("Подождите 20 секунд перед следующей отправкой.", "Keyingi izohdan oldin 20 soniya kuting.", "Wait 20 seconds before posting again."),
        };
        setError(messages[error.message] ?? txt("Не удалось отправить комментарий. Попробуйте ещё раз.", "Izoh yuborilmadi. Qayta urinib ko‘ring.", "Could not post your comment. Try again."));
        return;
      }
      setBody("");
      setNotice(txt("Комментарий опубликован.", "Izoh e’lon qilindi.", "Comment posted."));
      const { data } = await supabase.from("property_comments").select("id,body,created_at")
        .eq("property_id", propertyId).eq("status", "approved")
        .order("created_at", { ascending: false }).limit(50);
      if (data) setComments(data);
    } catch {
      setError(txt("Не удалось отправить комментарий. Попробуйте ещё раз.", "Izoh yuborilmadi. Qayta urinib ko‘ring.", "Could not post your comment. Try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="comments-heading" className="mt-12 max-w-3xl border-t border-[#eadde1] pt-7">
      <h2 id="comments-heading" className="text-2xl font-bold">{txt("Комментарии", "Izohlar", "Comments")}</h2>
      {loadFailed ? <p className="mt-4 text-sm text-gray-600">{txt("Комментарии сейчас недоступны.", "Izohlar hozir mavjud emas.", "Comments are currently unavailable.")}</p> : (
        <>
          {signedIn === true && (
            <form onSubmit={submit} className="mt-4 space-y-3">
              <label htmlFor="comment-body" className="block text-sm font-semibold">{txt("Ваш комментарий", "Izohingiz", "Your comment")}</label>
              <textarea id="comment-body" required minLength={3} maxLength={1000} rows={3} value={body}
                onChange={(event) => setBody(event.target.value)}
                className="w-full rounded-xl border border-[#eadde1] p-3" />
              <p className="text-sm text-gray-600">{txt("Пишите по теме объявления. Автоматический фильтр блокирует мат и оскорбления.", "E’lon mavzusida yozing. Avtomatik filtr so‘kinish va haqoratlarni bloklaydi.", "Keep comments relevant. An automatic filter blocks profanity and insults.")}</p>
              <button type="submit" disabled={busy || body.trim().length < 3}
                className="rounded-xl bg-[#781e38] px-4 py-2 font-semibold text-white disabled:opacity-60">
                {busy ? txt("Отправляем…", "Yuborilmoqda…", "Posting…") : txt("Опубликовать комментарий", "Izohni e’lon qilish", "Post comment")}
              </button>
              {notice && <p role="status">{notice}</p>}
              {error && <p role="alert" className="text-red-700">{error}</p>}
            </form>
          )}
          {signedIn === false && <p className="mt-4 text-sm"><Link href="/account" className="text-[#781e38] underline">{txt("Войдите в кабинет", "Kabinetga kiring", "Sign in")}</Link>, {txt("чтобы оставить комментарий.", "izoh qoldirish uchun.", "to leave a comment.")}</p>}
          {comments === null ? <p className="mt-4 text-sm text-gray-600">{txt("Загружаем комментарии…", "Izohlar yuklanmoqda…", "Loading comments…")}</p> :
            comments.length === 0 ? <p className="mt-5 text-sm text-gray-600">{txt("Комментариев пока нет.", "Hozircha izohlar yo‘q.", "No comments yet.")}</p> :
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
