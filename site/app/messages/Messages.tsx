"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";

type Conversation = { id: string; property_id: string | null; property_title: string; customer_id: string; updated_at: string };
type Message = { id: string; from_agency: boolean; body: string; created_at: string };
const fields = "id,property_id,property_title,customer_id,updated_at";
const errors: Record<string, string> = {
  email_required: "Подтвердите почту, чтобы отправить сообщение.",
  invalid_message: "Введите сообщение длиной до 2000 символов.",
  messaging_blocked: "Отправка сообщений для этого аккаунта заблокирована.",
  thread_limit: "За час можно начать до пяти новых переписок. Попробуйте позже.",
  listing_unavailable: "Объявление больше недоступно.",
  thread_not_found: "Переписка недоступна.",
};

export default function Messages({ listing, thread }: { listing?: string; thread?: string }) {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => setUser(session?.user ?? null));
    return () => subscription.unsubscribe();
  }, []);
  const accountHref = thread ? `/account?messageThread=${thread}` :
    listing ? `/account?messageFor=${listing}` : "/account?next=messages";
  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="mb-5 text-3xl font-bold">Сообщения</h1>
      {user === undefined ? <p>Проверяем вход…</p> : !user ? (
        <p><Link href={accountHref} className="font-semibold text-[#781e38] underline">Войти в аккаунт</Link>, чтобы написать по объекту.</p>
      ) : <Mailbox key={user.id} user={user} listing={listing} thread={thread} />}
    </main>
  );
}

function Mailbox({ user, listing, thread }: { user: User; listing?: string; thread?: string }) {
  const router = useRouter();
  const agency = user.app_metadata.aga_moderator === true;
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [current, setCurrent] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [body, setBody] = useState("");
  const [blocked, setBlocked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef<{ body: string; id: string } | null>(null);
  const revision = useRef(0);

  const refresh = useCallback(async () => {
    const version = ++revision.current;
    try {
      if (!thread && !listing) {
        const { data, error } = await supabase.from("property_conversations").select(fields)
          .order("updated_at", { ascending: false }).limit(100);
        if (version !== revision.current) return;
        if (error) throw error;
        setConversations(data ?? []);
      } else {
        const query = supabase.from("property_conversations").select(fields);
        const { data, error } = await (thread
          ? query.eq("id", thread)
          : query.eq("property_id", listing!).eq("customer_id", user.id)).maybeSingle();
        if (version !== revision.current) return;
        if (error) throw error;
        if (thread && !data) throw new Error("thread_not_found");
        const [history, block] = await Promise.all([
          data ? supabase.from("property_messages").select("id,from_agency,body,created_at")
            .eq("conversation_id", data.id).order("created_at", { ascending: false }).order("id").limit(100) : null,
          supabase.from("property_message_blocks").select("customer_id").eq("customer_id", data?.customer_id ?? user.id).maybeSingle(),
        ]);
        if (version !== revision.current) return;
        if (history?.error || block.error) throw history?.error ?? block.error;
        setCurrent(data);
        setMessages((history?.data ?? []).reverse());
        setBlocked(Boolean(block.data));
      }
      setLoadError("");
    } catch (error) {
      if (version === revision.current) setLoadError(error instanceof Error && error.message === "thread_not_found"
        ? errors.thread_not_found : "Не удалось загрузить сообщения. Попробуйте обновить страницу.");
    } finally {
      if (version === revision.current) setLoading(false);
    }
  }, [listing, thread, user.id]);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void refresh(); }, 12000);
    return () => { ++revision.current; window.clearInterval(timer); };
  }, [refresh]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleaned = body.trim();
    if (!cleaned || busy) return;
    setBusy(true);
    setActionError("");
    const request = pending.current?.body === cleaned ? pending.current : { body: cleaned, id: crypto.randomUUID() };
    pending.current = request;
    try {
      const { data, error } = await supabase.rpc("send_property_message", {
        listing_id: current ? null : listing,
        thread_id: current?.id ?? null,
        message_body: cleaned,
        message_id: request.id,
      });
      if (error) { setActionError(errors[error.message] ?? "Не удалось отправить. Попробуйте ещё раз."); return; }
      setBody("");
      pending.current = null;
      if (!thread) router.replace(`/messages?thread=${data}`);
      else await refresh();
    } catch {
      setActionError("Не удалось подтвердить отправку. Попробуйте ещё раз.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleBlock() {
    if (!current || busy) return;
    if (!blocked && !window.confirm("Заблокировать этому аккаунту отправку сообщений агентству?")) return;
    setBusy(true);
    setActionError("");
    try {
      const { error } = await supabase.rpc("set_property_message_block", { thread_id: current.id, should_block: !blocked });
      if (error) throw error;
      await refresh();
    } catch {
      setActionError("Не удалось изменить блокировку.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p>Загружаем сообщения…</p>;
  if (loadError) return <p role="alert">{loadError} <Link href="/messages" className="underline">Все переписки</Link></p>;
  if (!listing && !thread) return conversations.length ? (
    <ul className="divide-y rounded-xl border border-gray-200 bg-white">
      {conversations.map((item) => <li key={item.id}><Link href={`/messages?thread=${item.id}`} className="flex flex-wrap justify-between gap-2 p-4 hover:bg-[#faf7f7]">
        <span className="font-semibold">{item.property_title}</span><time dateTime={item.updated_at}>{new Date(item.updated_at).toLocaleString("ru-RU")}</time>
      </Link></li>)}
    </ul>
  ) : <p>Переписок пока нет.</p>;
  const property = current?.property_id ?? listing;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4">
        <Link href="/messages" className="text-[#781e38] underline">Все переписки</Link>
        {property && <Link href={`/property/${property}`} className="text-[#781e38] underline">{current?.property_title ?? "К объявлению"}</Link>}
        {agency && current && <button type="button" disabled={busy} onClick={toggleBlock} className="rounded border border-[#781e38] px-3 py-1 text-[#781e38]">{blocked ? "Разблокировать" : "Заблокировать автора"}</button>}
      </div>
      <p className="text-sm text-gray-600">Личная переписка с A.G.A. Estate</p>
      {messages.length > 0 && <ol className="space-y-3">{messages.map((message) => (
        <li key={message.id} className={`rounded-xl p-4 ${message.from_agency === agency ? "ml-6 bg-[#f5e8ed]" : "mr-6 border border-gray-200 bg-white"}`}>
          <div className="flex flex-wrap justify-between gap-2 text-sm text-gray-700">
            <strong>{message.from_agency ? "A.G.A. Estate" : agency ? "Клиент" : "Вы"}</strong>
            <time dateTime={message.created_at}>{new Date(message.created_at).toLocaleString("ru-RU")}</time>
          </div>
          <p className="mt-2 whitespace-pre-wrap break-words">{message.body}</p>
        </li>
      ))}</ol>}
      {blocked ? <p>Отправка сообщений для этого аккаунта заблокирована.</p> : !user.email_confirmed_at ? (
        <p>Подтвердите почту, чтобы отправить сообщение.</p>
      ) : agency && !current ? (
        <p>Выберите входящую переписку в списке сообщений.</p>
      ) : (
        <form onSubmit={send} className="space-y-2">
          <label htmlFor="private-message" className="block font-semibold">Сообщение</label>
          <textarea id="private-message" required maxLength={2000} value={body} disabled={busy}
            onChange={(event) => setBody(event.target.value)} className="min-h-24 w-full rounded-xl border border-gray-300 p-3" />
          <button disabled={busy || !body.trim()} className="rounded-xl bg-[#781e38] px-5 py-2 text-white disabled:opacity-50">Отправить</button>
        </form>
      )}
      {actionError && <p role="alert" className="text-red-800">{actionError}</p>}
    </div>
  );
}
