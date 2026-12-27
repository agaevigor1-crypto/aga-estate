"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { INTERNAL_KEY, trafficSummary, type VisitRow } from "../../lib/traffic";

type Visit = {
  session_id: string;
  started_at: string;
  last_seen_at: string;
  duration_seconds: number;
  entry_path: string;
  current_path: string;
  referrer_host: string | null;
  page_views: number;
};

type VisitStats = {
  total: number;
  today: number;
  last_7_days: number;
  average_duration_seconds: number;
  recent: Visit[];
};

async function loadVisits() {
  const since = new Date(Date.now() - 91 * 86_400_000).toISOString();
  const rows: VisitRow[] = [];
  for (let from = 0; from < 20_000; from += 1000) {
    const { data, error } = await supabase.from("site_visits")
      .select("started_at,last_seen_at,duration_seconds,entry_path,current_path,referrer_host,page_views")
      .gte("started_at", since).order("started_at", { ascending: false }).order("session_id").range(from, from + 999);
    if (error) throw error;
    rows.push(...data as VisitRow[]);
    if (data.length < 1000) break;
  }
  return { ...trafficSummary(rows), cut: rows.length >= 20_000 };
}

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  if (minutes < 1) return `${remainder} сек.`;
  return `${minutes} мин. ${remainder} сек.`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ru-RU", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Tashkent",
  }).format(new Date(value));
}

export default function VisitsAdminPage() {
  const [stats, setStats] = useState<VisitStats | null>(null);
  const [status, setStatus] = useState("Загрузка журнала…");
  const [allowed, setAllowed] = useState(false);
  const [people, setPeople] = useState<Awaited<ReturnType<typeof loadVisits>> | null>(null);
  const [counted, setCounted] = useState(false);

  const refresh = useCallback(async () => {
    setStatus("Обновляю журнал…");
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || user?.app_metadata?.aga_moderator !== true) {
      setAllowed(false);
      setStats(null);
      setStatus("Войдите в админку под аккаунтом с правом модерации.");
      return;
    }

    setAllowed(true);
    // Устройство, с которого открыли эту страницу, больше не считается, пока владелец сам не включит учёт.
    try {
      if (localStorage.getItem(INTERNAL_KEY) === null) localStorage.setItem(INTERNAL_KEY, "1");
      setCounted(localStorage.getItem(INTERNAL_KEY) !== "1");
    } catch { setCounted(true); }
    setPeople(await loadVisits().catch(() => null));
    const { data, error } = await supabase.rpc("get_site_visit_stats");
    if (error) {
      setStats(null);
      setStatus("Не удалось загрузить статистику. Примените миграцию site_visits в Supabase и обновите страницу.");
      return;
    }

    setStats(data as VisitStats);
    setStatus("");
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  return <>
    <main className="mx-auto w-full min-w-0 max-w-6xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/admin" className="text-sm text-[#781e38] underline">← Админка</Link>
          <h1 className="mt-2 text-3xl font-bold">Посещения сайта</h1>
          <p className="mt-1 text-sm text-[#806b74]">Учитываются визиты, просмотренные страницы и активное время. IP и личные данные не сохраняются.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/channel" className="rounded-xl border border-[#eadde1] bg-white px-4 py-2 text-sm font-medium text-[#781e38]">Канал</Link>
          <a href="https://metrika.yandex.ru/dashboard?id=115038450" target="_blank" rel="noreferrer" className="rounded-xl border border-[#eadde1] bg-white px-4 py-2 text-sm font-medium text-[#781e38]">Отчёты Яндекс.Метрики ↗</a>
          <a href="https://analytics.google.com/" target="_blank" rel="noreferrer" className="rounded-xl border border-[#eadde1] bg-white px-4 py-2 text-sm font-medium text-[#781e38]">Google Analytics ↗</a>
          {allowed && <button type="button" onClick={() => void refresh()} className="rounded-xl border border-[#eadde1] bg-white px-4 py-2 text-sm font-medium">Обновить</button>}
        </div>
      </div>

      {status && <p role="status" className="rounded-xl border border-[#eadde1] bg-white p-4 text-sm">{status}</p>}

      {allowed && <label className="flex items-center gap-3 rounded-xl border border-[#eadde1] bg-white p-4 text-sm">
        <input type="checkbox" className="h-5 w-5 accent-[#781e38]" checked={!counted} onChange={(event) => {
          try { localStorage.setItem(INTERNAL_KEY, event.target.checked ? "1" : "0"); setCounted(!event.target.checked); } catch { /* Браузер запретил память. */ }
        }} />
        <span>Не считать это устройство. Откройте эту страницу один раз на каждом своём телефоне и компьютере.</span>
      </label>}

      {people && <>
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <StatCard label="Сейчас на сайте" value={String(people.online)} note="по активности за 2 минуты" />
          {people.periods.map((item) => <StatCard key={item.days} label={item.days === 1 ? "Активные сегодня" : `Активные за ${item.days} дней`} value={String(item.active)} note={`неизвестно, чаще роботы: ${item.all - item.active}`} />)}
        </section>
        <p className="text-xs text-[#806b74]">«Активные» это визиты от 5 секунд или с двумя страницами. Это оценка, а не точное число людей: один человек может зайти несколько раз. Ваши прошлые визиты до включения галочки тоже попали в счёт.{people.cut ? " Показаны только последние 20 000 записей." : ""}</p>
        <section className="rounded-2xl border border-[#eadde1] bg-white p-5">
          <h2 className="text-lg font-semibold">Активные визиты по дням, 14 дней</h2>
          <div className="mt-4 flex h-36 items-end gap-1">
            {people.days.map((item) => <div key={item.day} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1 text-xs">
              <span>{item.active || ""}</span>
              <div className="w-full rounded-t bg-[#781e38]" style={{ height: `${Math.round(item.active / Math.max(1, ...people.days.map((day) => day.active)) * 75)}%`, minHeight: 2 }} />
              <span className="text-[#806b74]">{item.day.slice(8)}</span>
            </div>)}
          </div>
        </section>
        <section className="grid gap-3 md:grid-cols-2">
          {([["Откуда приходят, 30 дней", people.sources], ["Популярные объявления, 30 дней", people.listings]] as const).map(([title, list]) =>
            <article key={title} className="min-w-0 rounded-2xl border border-[#eadde1] bg-white p-5"><h2 className="text-lg font-semibold">{title}</h2>
              {list.length === 0 && <p className="mt-2 text-sm text-[#806b74]">Пока нет данных.</p>}
              {list.map(([name, count]) => <p key={name} className="mt-2 flex justify-between gap-3 text-sm">
                {name.startsWith("/property/") ? <Link href={name} className="truncate text-[#781e38] underline">{name.slice(10)}</Link> : <span className="truncate">{name}</span>}<b>{count}</b></p>)}
            </article>)}
        </section>
      </>}

      {stats && <>
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Все записи с роботами" value={stats.total.toLocaleString("ru-RU")} />
          <StatCard label="Сегодня · Ташкент" value={stats.today.toLocaleString("ru-RU")} />
          <StatCard label="За 7 дней" value={stats.last_7_days.toLocaleString("ru-RU")} />
          <StatCard label="Среднее время" value={formatDuration(stats.average_duration_seconds)} />
        </section>

        <section className="overflow-hidden rounded-2xl border border-[#eadde1] bg-white shadow-sm">
          <div className="border-b border-[#eadde1] px-5 py-4">
            <h2 className="text-lg font-semibold">Последние 200 визитов</h2>
          </div>
          {stats.recent.length === 0 ? <p className="p-5 text-sm text-[#806b74]">Пока визитов нет. Новые посещения начнут записываться после установки миграции Supabase.</p> :
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-[#fcf8fa] text-xs uppercase tracking-wide text-[#806b74]">
                  <tr><th className="px-5 py-3">Начало · Ташкент</th><th className="px-5 py-3">Входная страница</th><th className="px-5 py-3">Страниц</th><th className="px-5 py-3">Время</th><th className="px-5 py-3">Источник</th></tr>
                </thead>
                <tbody className="divide-y divide-[#f0e6e9]">
                  {stats.recent.map((visit) => <tr key={visit.session_id}>
                    <td className="whitespace-nowrap px-5 py-3">{formatDate(visit.started_at)}</td>
                    <td className="max-w-[360px] px-5 py-3"><span className="block truncate" title={visit.entry_path}>{visit.entry_path}</span><span className="mt-1 block truncate text-xs text-[#806b74]" title={visit.current_path}>Последняя: {visit.current_path}</span></td>
                    <td className="px-5 py-3">{visit.page_views}</td>
                    <td className="whitespace-nowrap px-5 py-3">{formatDuration(visit.duration_seconds)}</td>
                    <td className="px-5 py-3">{visit.referrer_host ?? "Прямой переход"}</td>
                  </tr>)}
                </tbody>
              </table>
            </div>}
        </section>
        <p className="text-xs text-[#806b74]">Время приблизительное: считается по активности вкладки, показатели текущего визита обновляются примерно раз в 15 секунд.</p>
      </>}
    </main>
  </>;
}

function StatCard({ label, value, note }: { label: string; value: string; note?: string }) {
  return <article className="rounded-2xl border border-[#eadde1] bg-white p-5 shadow-sm">
    <p className="text-sm text-[#806b74]">{label}</p>
    <p className="mt-2 text-2xl font-bold text-[#28171e]">{value}</p>
    {note && <p className="mt-1 text-xs text-[#806b74]">{note}</p>}
  </article>;
}
