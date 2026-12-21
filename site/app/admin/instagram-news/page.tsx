"use client";

import Link from "next/link";
import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

type Draft = {
  id: string; title: string; caption: string; source_name: string; source_url: string;
  published_at: string; updated_at: string; status: "draft" | "processing" | "published" | "uncertain";
  post_url: string | null; previews: string[]; editorial_method: "template" | "ai";
};
type PageData = { settings: { mode: "manual" | "auto"; auto_since: string | null }; drafts: Draft[]; live: boolean; configured: boolean; aiEnabled: boolean };

async function api(method = "GET", body?: object) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error("Войдите в админку под аккаунтом модератора.");
  const response = await fetch("/api/instagram-news", {
    method, headers: { Authorization: "Bearer " + session.access_token, "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}), cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Запрос не выполнен.");
  return data;
}

const labels: Record<Draft["status"], string> = {
  draft: "Черновик", processing: "Проверяется отправка", published: "Опубликовано", uncertain: "Нужна проверка в Instagram",
};
const button = "rounded-xl border border-[#d9c6ce] bg-white px-4 py-2 text-sm font-semibold text-[#781e38] disabled:opacity-50";
const field = "w-full rounded-xl border border-[#d9c6ce] bg-white p-3 text-sm";

export default function InstagramNewsAdmin() {
  const [data, setData] = useState<PageData | null>(null);
  const [notice, setNotice] = useState("Загрузка…");
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState("");
  const load = useCallback(async () => {
    try {
      const next = await api() as PageData;
      setData(next);
      setSelected(old => next.drafts.some(draft => draft.id === old) ? old : next.drafts[0]?.id ?? "");
      setNotice("");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Не удалось загрузить раздел.");
    }
  }, []);
  useEffect(() => {
    let active = true;
    void api().then((next: PageData) => {
      if (!active) return;
      setData(next);
      setSelected(next.drafts[0]?.id ?? "");
      setNotice("");
    }).catch(error => {
      if (active) setNotice(error instanceof Error ? error.message : "Не удалось загрузить раздел.");
    });
    return () => { active = false; };
  }, []);

  async function action(method: string, body: object) {
    setBusy(true);
    try {
      await api(method, body);
      await load();
      setNotice("Действие выполнено.");
      return true;
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Действие не выполнено.");
      return false;
    } finally { setBusy(false); }
  }
  const draft = data?.drafts.find(item => item.id === selected);
  return <main className="mx-auto max-w-5xl space-y-6 px-5 py-8 text-[#30212a]">
    <Link href="/admin" className="text-sm text-[#781e38] underline">← Админка</Link>
    <h1 className="text-3xl font-bold">Новости в Instagram</h1>
    {notice && <p role="status" className="rounded-xl bg-[#fff4e5] p-3">{notice}</p>}
    {data && <>
      <section className="space-y-3 rounded-2xl border border-[#eadde1] bg-white p-5">
        <h2 className="text-xl font-semibold">Режим работы</h2>
        <p className="text-sm">Подготовка черновиков выполняется автоматически. В ручном режиме публикация требует нажатия кнопки.</p>
        <div className="flex flex-wrap gap-2">
          {(["manual", "auto"] as const).map(mode => <button key={mode} className={button}
            disabled={busy || data.settings.mode === mode}
            onClick={() => {
              if (mode === "auto" && !window.confirm("Новые новости будут публиковаться автоматически. Включить?")) return;
              void action("PATCH", { action: "mode", mode });
            }}>{mode === "manual" ? "Ручной режим" : "Автопубликация"}{data.settings.mode === mode ? " ✓" : ""}</button>)}
        </div>
        <p className="text-sm">{data.live && data.configured ? "Отправка разрешена настройками сервера." : "Отправка выключена или не настроена. Черновики доступны."}</p>
        <p className="text-sm">{data.aiEnabled ? "Редакторская обработка GPT включена." : "Редакторская обработка по шаблону."}</p>
        <button className={button} disabled={busy} onClick={() => void action("POST", { action: "prepare" })}>Подготовить новости сейчас</button>
        <button className={button} disabled={busy} onClick={() => void load()}>Обновить список</button>
      </section>
      <section className="grid gap-5 md:grid-cols-[minmax(180px,1fr)_2fr]">
        <div className="space-y-2">
          <h2 className="font-semibold">Новости</h2>
          {!data.drafts.length && <p className="text-sm">Черновиков пока нет.</p>}
          {data.drafts.map(item => <button key={item.id} onClick={() => setSelected(item.id)}
            className={"block w-full rounded-xl border p-3 text-left text-sm " + (selected === item.id ? "border-[#781e38] bg-[#fff2f6]" : "border-[#eadde1] bg-white")}>
            <span className="block font-semibold">{item.title}</span><span className="mt-1 block text-[#66525a]">{labels[item.status]}</span>
          </button>)}
        </div>
        {draft && <DraftEditor key={draft.id + ":" + draft.updated_at} draft={draft} busy={busy}
          live={data.live && data.configured} action={action} />}
      </section>
    </>}
  </main>;
}

function DraftEditor({ draft, busy, live, action }: {
  draft: Draft; busy: boolean; live: boolean; action: (method: string, body: object) => Promise<boolean>;
}) {
  const [title, setTitle] = useState(draft.title);
  const [caption, setCaption] = useState(draft.caption);
  const dirty = title !== draft.title || caption !== draft.caption;
  return <div className="space-y-4 rounded-2xl border border-[#eadde1] bg-white p-5">
    <p className="text-sm font-semibold">{labels[draft.status]}</p>
    <p className="text-sm text-[#66525a]">{draft.editorial_method === "ai" ? "Обработано GPT" : "Подготовлено по шаблону"}</p>
    <a href={draft.source_url} target="_blank" rel="noreferrer" className="text-sm text-[#781e38] underline">Источник: {draft.source_name} ↗</a>
    {draft.previews.length > 0 && <div className="grid grid-cols-2 gap-2">
      {draft.previews.map((url, index) => <Image key={url} src={url} width={1080} height={1350} unoptimized alt={"Карточка " + (index + 1)} className="h-auto w-full rounded-lg" />)}
    </div>}
    <label className="block space-y-1 text-sm">Заголовок карточки
      <input className={field} value={title} maxLength={220} disabled={draft.status !== "draft"} onChange={e => setTitle(e.target.value)} />
    </label>
    <label className="block space-y-1 text-sm">Подпись Instagram
      <textarea className={field} rows={8} value={caption} maxLength={2200} disabled={draft.status !== "draft"} onChange={e => setCaption(e.target.value)} />
    </label>
    {draft.status === "draft" && <div className="flex flex-wrap gap-2">
      <button className={button} disabled={busy || !dirty || !title.trim() || !caption.trim()}
        onClick={() => void action("PATCH", { action: "edit", id: draft.id, title, caption, updated_at: draft.updated_at })}>Сохранить</button>
      <button className={button} disabled={busy || !live || dirty} onClick={() => {
        if (window.confirm("Опубликовать эту карусель в @a.g.a_estate?")) void action("POST", { action: "publish", id: draft.id, confirm: "publish" });
      }}>Опубликовать</button>
    </div>}
    {(draft.status === "processing" || draft.status === "uncertain") &&
      <button className={button} disabled={busy} onClick={() => void action("POST", { action: "check", id: draft.id })}>Проверить статус</button>}
    {draft.status === "uncertain" && draft.post_url && <p>Пост уже опубликован. Проверьте ссылки в подписи Instagram.</p>}
    {draft.status === "uncertain" && !draft.post_url && <button className={button} disabled={busy} onClick={() => {
      if (window.confirm("Вы проверили Instagram и убедились, что публикации нет? Черновик снова станет доступен для отправки.")) {
        void action("POST", { action: "reset", id: draft.id, confirm: "checked-instagram" });
      }
    }}>Вернуть в черновики после проверки</button>}
    {draft.post_url?.startsWith("https://www.instagram.com/") &&
      <a href={draft.post_url} target="_blank" rel="noreferrer" className="text-sm underline">Открыть публикацию ↗</a>}
  </div>;
}
