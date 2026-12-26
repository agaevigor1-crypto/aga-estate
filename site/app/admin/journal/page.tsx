"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { type JournalRow, type Pull, siteUpdates } from "../../lib/site-updates";
import { supabase } from "../../lib/supabase";
import { useModerator } from "../../lib/use-moderator";

const card = "min-w-0 rounded-2xl border border-[#eadde1] bg-white p-4";
const api = "https://api.github.com/repos/agaevigor1-crypto/aga-estate";
const kinds: Record<string, [string, string]> = {
  update: ["Обновление", "bg-[#eef3fb] text-[#1f4f8b]"], crash: ["Упало", "bg-[#fdeaea] text-[#b3261e]"],
  problem: ["Проблема", "bg-[#fff4dd] text-[#8a5a00]"], recovered: ["Заработало", "bg-[#e9f6ec] text-[#1d6b34]"],
};
const sources = { bot: "Бот", site: "Сайт", channel: "Канал" };
const time = (value: string) => new Intl.DateTimeFormat("ru-RU", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Tashkent" }).format(new Date(value));

async function fromGitHub(): Promise<JournalRow[]> {
  const pulls = await fetch(`${api}/pulls?state=closed&sort=updated&direction=desc&per_page=50`).then((response) => {
    if (!response.ok) throw new Error(String(response.status));
    return response.json() as Promise<Pull[]>;
  });
  const failed: Record<string, boolean> = {};
  // GitHub без входа даёт 60 запросов в час, поэтому сборку смотрим только у последних обновлений.
  const latest = pulls.filter((pull) => pull.merged_at && pull.merge_commit_sha)
    .sort((a, b) => b.merged_at!.localeCompare(a.merged_at!)).slice(0, 6);
  await Promise.all(latest.map(async ({ merge_commit_sha: sha }) => {
    const response = await fetch(`${api}/commits/${sha}/status`).catch(() => null);
    if (!response?.ok) return;
    const { state, total_count: count } = await response.json() as { state: string; total_count: number };
    if (count && state !== "pending") failed[sha!] = state !== "success";
  }));
  return siteUpdates(pulls, failed);
}

export default function JournalPage() {
  const allowed = useModerator();
  const [rows, setRows] = useState<JournalRow[]>([]);
  const [notes, setNotes] = useState<string[]>([]);
  const [filter, setFilter] = useState("all");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!allowed) return;
    let active = true;
    void Promise.allSettled([
      fromGitHub(),
      supabase.from("system_journal").select("*").neq("kind", "snapshot").order("happened_at", { ascending: false }).limit(200)
        .then(({ data, error }) => {
          if (error) throw error;
          return (data ?? []).map((row): JournalRow => ({ key: row.event_key, at: row.happened_at, source: row.source, kind: row.kind,
            author: row.author || "не подписано", title: row.title, note: String(row.details?.note ?? "") }));
        }),
    ]).then(([site, bot]) => {
      if (!active) return;
      setRows([site, bot].flatMap((part) => part.status === "fulfilled" ? part.value : []).sort((a, b) => b.at.localeCompare(a.at)));
      setNotes([site.status === "rejected" ? "Обновления сайта не загрузились: GitHub не ответил." : "",
        bot.status === "rejected" ? "Записи бота не загрузились: журнал в базе ещё не создан." : ""].filter(Boolean));
      setReady(true);
    });
    return () => { active = false; };
  }, [allowed]);

  const shown = rows.filter((row) => filter === "all" || (filter === "bad" ? ["crash", "problem"].includes(row.kind) : row.source === filter));

  return <main className="mx-auto w-full min-w-0 max-w-4xl space-y-4 px-4 py-8 text-[#28171e]">
    <div><Link href="/admin" className="text-sm text-[#781e38] underline">← Админка</Link>
      <h1 className="mt-2 text-3xl font-bold">Журнал</h1>
      <p className="mt-1 text-sm text-[#806b74]">Кто и что обновил, что упало и когда заработало. Время ташкентское.</p></div>
    {allowed === false && <p role="status" className={card}>Войдите в админку под аккаунтом с правом модерации.</p>}
    {allowed !== false && !ready && <p role="status" className={card}>Загрузка журнала…</p>}
    {allowed && ready && <>
      <div className="flex flex-wrap gap-2">
        {([["all", "Всё"], ["bad", "Сбои"], ["bot", "Бот"], ["site", "Сайт"]] as const).map(([key, label]) =>
          <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}
            className={`rounded-xl border px-4 py-2 text-sm font-semibold ${filter === key ? "border-[#781e38] bg-[#781e38] text-white" : "border-[#eadde1] bg-white"}`}>{label}</button>)}
      </div>
      {notes.map((note) => <p key={note} role="status" className="rounded-xl bg-[#fff4dd] p-3 text-sm text-[#8a5a00]">{note}</p>)}
      <section className={card}>
        {shown.length === 0 && <p className="text-sm text-[#806b74]">Записей нет.</p>}
        {shown.map((row) => <article key={row.key} className="border-t border-[#f0e6e9] py-3 first:border-0">
          <p className="flex flex-wrap items-center gap-2 text-xs"><span className={`rounded-full px-2 py-1 font-semibold ${kinds[row.kind]?.[1] ?? "bg-[#f3eef0]"}`}>{kinds[row.kind]?.[0] ?? row.kind}</span>
            <b>{sources[row.source] ?? row.source}</b><span className="text-[#806b74]">{time(row.at)}</span><span>Кто: <b>{row.author}</b></span></p>
          <p className="mt-1 text-sm">{row.url ? <a href={row.url} target="_blank" rel="noreferrer" className="hover:underline">{row.title}</a> : row.title}</p>
          {row.note && <p className="mt-1 text-xs text-[#806b74]">{row.note}</p>}
        </article>)}
      </section>
    </>}
  </main>;
}
