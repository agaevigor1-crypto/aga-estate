"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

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
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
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

      {stats && <>
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Всего визитов" value={stats.total.toLocaleString("ru-RU")} />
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

function StatCard({ label, value }: { label: string; value: string }) {
  return <article className="rounded-2xl border border-[#eadde1] bg-white p-5 shadow-sm">
    <p className="text-sm text-[#806b74]">{label}</p>
    <p className="mt-2 text-2xl font-bold text-[#28171e]">{value}</p>
  </article>;
}
