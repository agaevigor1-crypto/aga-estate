"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { removalIssues, removalReasons } from "../../lib/removal-survey";
import { supabase } from "../../lib/supabase";

type Period = { date: string; added: number; removed: number };
type Stats = {
  active: number; sale: number; rent: number; hidden: number; removed: number; life_days: number | null;
  days: Period[]; months: Period[]; reasons: Record<string, number>; issues: Record<string, number>;
  comments: { title: string; comment: string; at: string }[];
};

const card = "rounded-2xl border border-[#eadde1] bg-white p-4";

export default function ListingStatsPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [status, setStatus] = useState("Загрузка статистики…");

  const refresh = useCallback(async () => {
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || user?.app_metadata?.aga_moderator !== true) {
      setStatus("Войдите в админку под аккаунтом с правом модерации.");
      return;
    }
    const { data, error } = await supabase.rpc("get_listing_stats");
    if (error) {
      setStatus("Не удалось загрузить статистику. Возможно, база ещё не обновлена.");
      return;
    }
    setStats(data as Stats);
    setStatus("");
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const table = (title: string, rows: Period[], length: number) => <section className={card}>
    <h2 className="text-lg font-semibold">{title}</h2>
    <table className="mt-2 w-full text-sm"><thead><tr className="text-left text-[#806b74]"><th>Дата</th><th>Добавлено</th><th>Удалено</th></tr></thead>
      <tbody>{rows.filter((row) => row.added || row.removed).map((row) => <tr key={row.date} className="border-t border-[#f0e6e9]">
        <td className="py-1">{row.date.slice(0, length).split("-").reverse().join(".")}</td><td>{row.added}</td><td>{row.removed}</td></tr>)}</tbody></table>
  </section>;

  const tally = (title: string, labels: Record<string, string>, values: Record<string, number>) => <section className={card}>
    <h2 className="text-lg font-semibold">{title}</h2>
    {Object.entries(labels).map(([key, label]) => <p key={key} className="flex justify-between border-t border-[#f0e6e9] py-1 text-sm"><span>{label}</span><b>{values[key] ?? 0}</b></p>)}
  </section>;

  return <main className="mx-auto max-w-4xl space-y-5 px-4 py-8 text-[#28171e]">
    <div><Link href="/admin" className="text-sm text-[#781e38] underline">← Админка</Link>
      <h1 className="mt-2 text-3xl font-bold">Статистика объявлений</h1></div>
    {status && <p role="status" className={card}>{status}</p>}
    {stats && <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {([["Сейчас на сайте", stats.active], ["Продажа", stats.sale], ["Аренда", stats.rent], ["Скрытые", stats.hidden],
          ["Удалено", stats.removed], ["Средняя «жизнь», дней", stats.life_days ?? "—"]] as const).map(([label, value]) =>
          <div key={label} className={card}><p className="text-sm text-[#806b74]">{label}</p><p className="text-3xl font-bold">{value}</p></div>)}
      </div>
      <p className="text-sm text-[#806b74]">Удаления и «жизнь» считаются с момента подключения статистики: что удалено раньше, не сохранилось.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {table("По дням (30 дней)", stats.days, 10)}
        {table("По месяцам (год)", stats.months, 7)}
        {tally("Почему убирают", removalReasons, stats.reasons)}
        {tally("Что не понравилось", removalIssues, stats.issues)}
      </div>
      {stats.comments.length > 0 && <section className={card}><h2 className="text-lg font-semibold">Комментарии</h2>
        {stats.comments.map((item, index) => <p key={index} className="border-t border-[#f0e6e9] py-2 text-sm"><b>{item.title}</b>: {item.comment}</p>)}</section>}
    </>}
  </main>;
}
