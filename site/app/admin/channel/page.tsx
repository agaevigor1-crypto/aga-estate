"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { subscriberGrowth, type ChannelPost, type ChannelStats } from "../../lib/channel-stats";
import { telegramChannel } from "../../lib/social-links";
import { supabase } from "../../lib/supabase";
import { useModerator } from "../../lib/use-moderator";

const card = "min-w-0 rounded-2xl border border-[#eadde1] bg-white p-4";
const day = (value: string) => value.slice(0, 10).split("-").reverse().join(".");
const time = (value: string) => new Intl.DateTimeFormat("ru-RU", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Tashkent" }).format(new Date(value));
const today = () => new Date(Date.now() + 5 * 3600_000).toISOString().slice(0, 10);

type Snapshot = { date: string; subscribers: number };

export default function ChannelStatsPage() {
  const allowed = useModerator();
  const [stats, setStats] = useState<ChannelStats | null>(null);
  const [growth, setGrowth] = useState<Snapshot[]>([]);
  const [status, setStatus] = useState("Загрузка статистики канала…");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!allowed) return;
    let active = true;
    void (async () => {
      const response = await fetch("/api/channel-stats").catch(() => null);
      const data = response?.ok ? await response.json() as ChannelStats : null;
      if (!active) return;
      setStats(data);
      setStatus(data ? "" : "Telegram сейчас не отвечает. Обновите страницу через пару минут.");
      if (data?.subscribers) {
        await supabase.rpc("log_system_event", { event_key: `channel:${today()}`, source: "channel", kind: "snapshot",
          title: `Подписчиков: ${data.subscribers}`, details: { subscribers: data.subscribers, date: today() } });
      }
      const { data: rows, error } = await supabase.from("system_journal").select("details").eq("kind", "snapshot")
        .order("happened_at", { ascending: false }).limit(31);
      if (!active) return;
      if (error) setNote("Рост по дням появится, когда в базе будет создан журнал.");
      else setGrowth((rows ?? []).map((row) => row.details as Snapshot));
    })();
    return () => { active = false; };
  }, [allowed]);

  const posts = (title: string, rows: ChannelPost[]) => <section className={card}>
    <h2 className="text-lg font-semibold">{title}</h2>
    {rows.map((post) => <a key={post.id} href={`${telegramChannel}/${post.id}`} target="_blank" rel="noreferrer"
      className="flex justify-between gap-3 border-t border-[#f0e6e9] py-2 text-sm hover:underline">
      <span className="min-w-0"><span className="block truncate">{post.title}</span><span className="text-xs text-[#806b74]">{time(post.at)}</span></span>
      <b className="shrink-0">👁 {post.views}</b></a>)}
  </section>;

  return <main className="mx-auto w-full min-w-0 max-w-4xl space-y-5 px-4 py-8 text-[#28171e]">
    <div><Link href="/admin" className="text-sm text-[#781e38] underline">← Админка</Link>
      <h1 className="mt-2 text-3xl font-bold">Канал</h1>
      <p className="mt-1 text-sm"><a href={telegramChannel} target="_blank" rel="noreferrer" className="text-[#781e38] underline">{telegramChannel.replace("https://", "")}</a>
        {" · "}<Link href="/admin/visits" className="text-[#781e38] underline">Посещения сайта</Link></p></div>
    {allowed === false && <p role="status" className={card}>Войдите в админку под аккаунтом с правом модерации.</p>}
    {allowed !== false && status && <p role="status" className={card}>{status}</p>}
    {allowed && stats && <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {([["Подписчики", stats.subscribers ?? "—"], ["Постов сегодня", stats.today], ["Постов за 7 дней", stats.weekComplete ? stats.week : `${stats.week}+`],
          ["Просмотров на пост", stats.averageViews]] as const).map(([label, value]) =>
          <div key={label} className={card}><p className="text-sm text-[#806b74]">{label}</p><p className="text-3xl font-bold">{value}</p></div>)}
      </div>
      <p className="text-sm text-[#806b74]">Посчитано постов: {stats.counted}{stats.since ? `, с ${day(stats.since)}` : ""}. Более старые Telegram не показывает. Альбом считается одним постом. Обновляется раз в 15 минут.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <section className={card}><h2 className="text-lg font-semibold">Посты по дням</h2>
          <table className="mt-2 w-full text-sm"><thead><tr className="text-left text-[#806b74]"><th>Дата</th><th>Постов</th><th>Просмотров</th></tr></thead>
            <tbody>{stats.days.map((row) => <tr key={row.date} className="border-t border-[#f0e6e9]"><td className="py-1">{day(row.date)}</td><td>{row.posts}</td><td>{row.views}</td></tr>)}</tbody></table></section>
        <section className={card}><h2 className="text-lg font-semibold">Подписчики по дням</h2>
          {note && <p className="mt-2 text-sm text-[#806b74]">{note}</p>}
          {!note && growth.length < 2 && <p className="mt-2 text-sm text-[#806b74]">Рост считается с сегодняшнего дня: Telegram не отдаёт прошлые числа.</p>}
          {subscriberGrowth(growth).map(({ date, subscribers, change, days }) =>
            <p key={date} className="flex justify-between border-t border-[#f0e6e9] py-1 text-sm"><span>{day(date)}</span>
              <span><b>{subscribers}</b>{change !== 0 && <span className={change > 0 ? "text-green-700" : "text-red-700"}> {change > 0 ? "+" : ""}{change}</span>}
                {change !== 0 && days > 1 && <span className="text-xs text-[#806b74]"> за {days} дн.</span>}</span></p>)}
          {growth.length > 1 && <p className="mt-2 text-xs text-[#806b74]">Число записывается, только когда открыта эта страница.</p>}</section>
      </div>
      {posts("Самые просматриваемые", stats.top)}
      {posts("Последние посты", stats.recent)}
    </>}
  </main>;
}
