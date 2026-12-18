"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type RankedItem = { name: string; sessions: number };
type DashboardStats = {
  sessions: number;
  page_views: number;
  average_duration_seconds: number;
  daily: { day: string; sessions: number; page_views: number }[];
  sources: RankedItem[];
  pages: RankedItem[];
  published_properties: number;
  pending_submissions: number;
  rejected_submissions: number;
};
type LegacyStats = { total: number; today: number; last_7_days: number; average_duration_seconds: number };

const links = [
  { href: "/admin/visits", title: "Журнал посещений", text: "Последние визиты и отчёты Метрики" },
  { href: "/account/mortgage", title: "Условия банков", text: "Импорт Excel и настройка калькулятора" },
  { href: "/admin/banners", title: "Баннеры и реклама", text: "Изображения, видео и размещение" },
  { href: "/admin/balances", title: "Балансы сервисов", text: "Telegram Gateway, бюджеты и расходы" },
  { href: "/admin", title: "Управление объявлениями", text: "Редактирование и модерация" },
];

const number = (value: number) => value.toLocaleString("ru-RU");
function duration(seconds: number) {
  return `${Math.floor(seconds / 60)} мин ${seconds % 60} сек`;
}
function shortDay(day: string) {
  return `${day.slice(8, 10)}.${day.slice(5, 7)}`;
}

export default function AdminAccountPanel() {
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    let active = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (active) setAllowed(data.user?.app_metadata?.aga_moderator === true);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setAllowed(session?.user.app_metadata?.aga_moderator === true);
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);
  if (!allowed) return null;
  return <section id="admin-dashboard" className="border-b border-[#eadde1] bg-[#faf3f6] px-4 py-6 text-[#28171e] sm:px-6">
    <div className="mx-auto max-w-6xl space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#781e38]">Для администратора</p>
        <h2 className="mt-1 text-2xl font-bold">Панель управления</h2>
      </div>
      <nav aria-label="Инструменты администратора" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {links.map((item) => <Link key={item.href} href={item.href} className="rounded-2xl border border-[#dfcbd3] bg-white p-4 shadow-sm transition hover:border-[#781e38] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[#781e38]">
          <span className="block font-bold text-[#781e38]">{item.title} →</span>
          <span className="mt-1 block text-sm text-[#705d65]">{item.text}</span>
        </Link>)}
      </nav>
      <AdminStatistics />
    </div>
  </section>;
}

function AdminStatistics() {
  const [days, setDays] = useState<7 | 30 | 90>(7);
  const [revision, setRevision] = useState(0);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [legacy, setLegacy] = useState<LegacyStats | null>(null);
  const [status, setStatus] = useState("Загрузка отчёта…");
  const refresh = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    let active = true;
    setStats(null);
    setLegacy(null);
    setStatus("Загрузка отчёта…");
    void (async () => {
      const { data, error } = await supabase.rpc("get_admin_dashboard_stats", { p_days: days });
      if (!active) return;
      if (!error && data) {
        setStats(data as DashboardStats);
        setStatus("");
        return;
      }
      if (error?.code === "PGRST202" || error?.code === "42883") {
        const fallback = await supabase.rpc("get_site_visit_stats");
        if (!active) return;
        if (!fallback.error && fallback.data) {
          setLegacy(fallback.data as LegacyStats);
          setStatus("Расширенный отчёт станет доступен после применения миграции admin_dashboard_stats в Supabase.");
          return;
        }
      }
      setStatus("Не удалось загрузить отчёт. Проверьте права администратора и миграции посещений в Supabase.");
    })().catch(() => {
      if (active) setStatus("Не удалось загрузить отчёт. Попробуйте обновить данные.");
    });
    return () => { active = false; };
  }, [days, revision]);

  const maxSessions = Math.max(1, ...(stats?.daily.map((day) => day.sessions) ?? []));
  return <section aria-labelledby="admin-stats-title" className="space-y-4 rounded-2xl border border-[#dfcbd3] bg-white p-4 shadow-sm sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h3 id="admin-stats-title" className="text-xl font-bold">Отчёт по сайту</h3>
        <p className="text-sm text-[#705d65]">Посещения, источники и объявления</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {([7, 30, 90] as const).map((period) => <button key={period} type="button" aria-pressed={days === period} onClick={() => setDays(period)} className={`rounded-full border px-3 py-2 text-sm font-medium active:scale-95 ${days === period ? "border-[#781e38] bg-[#781e38] text-white" : "border-[#dfcbd3] bg-white text-[#781e38]"}`}>
          {period} дней
        </button>)}
        <button type="button" onClick={refresh} className="rounded-full border border-[#dfcbd3] px-3 py-2 text-sm text-[#781e38] active:scale-95">Обновить</button>
      </div>
    </div>
    {status && <p role="status" className="rounded-xl bg-[#faf3f6] p-3 text-sm text-[#705d65]">{status}</p>}
    {stats && <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric label="Визиты" value={number(stats.sessions)} />
        <Metric label="Просмотры страниц" value={number(stats.page_views)} />
        <Metric label="Среднее время визита" value={duration(stats.average_duration_seconds)} />
        <Metric label="Объявления опубликованы" value={number(stats.published_properties)} />
      </div>
      <p className="text-xs text-[#705d65]">На модерации сейчас {number(stats.pending_submissions)} · Отклонено {number(stats.rejected_submissions)}. Период включает сегодняшний день по времени Ташкента.</p>
      <div>
        <h4 className="mb-2 font-semibold">Визиты по дням</h4>
        <div className="flex h-28 items-end gap-[2px] rounded-xl bg-[#faf3f6] px-3 pt-3" role="img" aria-label={stats.daily.map((day) => `${shortDay(day.day)}: ${day.sessions}`).join("; ")}>
          {stats.daily.map((day) => <div key={day.day} title={`${shortDay(day.day)} · ${day.sessions} визитов`} className="min-w-0 flex-1 rounded-t bg-[#8b2947]" style={{ height: `${Math.max(day.sessions ? 3 : 0, day.sessions / maxSessions * 100)}%` }} />)}
        </div>
        <div className="mt-1 flex justify-between text-xs text-[#705d65]"><span>{shortDay(stats.daily[0].day)}</span><span>{shortDay(stats.daily[stats.daily.length - 1].day)}</span></div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Ranking title="Источники визитов" items={stats.sources} />
        <Ranking title="Страницы входа" items={stats.pages} />
      </div>
    </>}
    {legacy && <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Metric label="Всего визитов" value={number(legacy.total)} />
      <Metric label="Сегодня" value={number(legacy.today)} />
      <Metric label="За последние 7 суток" value={number(legacy.last_7_days)} />
      <Metric label="Среднее время визита" value={duration(legacy.average_duration_seconds)} />
    </div>}
  </section>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl border border-[#eadde1] bg-[#fcf8fa] p-3">
    <p className="text-xl font-bold text-[#781e38]">{value}</p>
    <p className="text-xs text-[#705d65]">{label}</p>
  </div>;
}

function Ranking({ title, items }: { title: string; items: RankedItem[] }) {
  return <div className="rounded-xl border border-[#eadde1] p-3">
    <h4 className="mb-2 font-semibold">{title}</h4>
    {items.length === 0 ? <p className="text-sm text-[#705d65]">Данных пока нет</p> : <ul className="space-y-1 text-sm">
      {items.map((item) => <li key={item.name} className="flex justify-between gap-3"><span className="min-w-0 break-all">{item.name}</span><span className="shrink-0 font-semibold">{number(item.sessions)}</span></li>)}
    </ul>}
  </div>;
}
