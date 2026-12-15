"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

type Subscription = { id: string; property_id: string | null; query: string | null; properties: { title: string } | null };
type Alert = {
  id: string; property_id: string; kind: "price" | "search"; title: string;
  old_price: number | null; new_price: number | null; currency: string | null; created_at: string; seen: boolean;
};

export default function Alerts() {
  const [user, setUser] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => setUser(session?.user.id ?? null));
    return () => subscription.unsubscribe();
  }, []);
  return (
    <main className="mx-auto max-w-4xl px-5 py-8">
      <Link href="/account" className="text-[#781e38] underline">Личный кабинет</Link>
      <h1 className="mb-5 mt-3 text-3xl font-bold">Уведомления</h1>
      {user === undefined ? <p>Проверяем вход…</p> : user ? <Inbox key={user} user={user} /> :
        <p><Link href="/account" className="text-[#781e38] underline">Войдите в аккаунт</Link>, чтобы открыть подписки и уведомления.</p>}
    </main>
  );
}

function Inbox({ user }: { user: string }) {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("");
  useEffect(() => {
    let active = true;
    async function load() {
      const [subscriptionResult, alertResult] = await Promise.all([
        supabase.from("property_alert_subscriptions").select("id,property_id,query,properties(title)")
          .eq("user_id", user).returns<Subscription[]>(),
        supabase.from("property_alerts").select("id,property_id,kind,title,old_price,new_price,currency,created_at,seen")
          .eq("user_id", user).order("created_at", { ascending: false }).limit(100).returns<Alert[]>(),
      ]);
      if (!active) return;
      if (subscriptionResult.error || alertResult.error) setStatus("Не удалось загрузить уведомления.");
      else {
        setAlerts(alertResult.data ?? []);
        setSubscriptions(subscriptionResult.data ?? []);
      }
      setLoading(false);
    }
    void load();
    return () => { active = false; };
  }, [user]);

  async function remove(id: string) {
    const { error } = await supabase.from("property_alert_subscriptions").delete().eq("id", id).eq("user_id", user);
    if (error) setStatus("Не удалось отключить подписку.");
    else { setSubscriptions((items) => items.filter((item) => item.id !== id)); setStatus("Подписка отключена."); }
  }

  async function markRead() {
    const ids = alerts.filter((item) => !item.seen).map((item) => item.id);
    if (!ids.length) return;
    const { error } = await supabase.from("property_alerts").update({ seen: true }).eq("user_id", user).in("id", ids);
    if (error) setStatus("Не удалось отметить уведомления прочитанными.");
    else setAlerts((items) => items.map((item) => ids.includes(item.id) ? { ...item, seen: true } : item));
  }

  if (loading) return <p>Загружаем…</p>;
  return (
    <>
      {status && <p role="status" className="mb-3 text-sm">{status}</p>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">События</h2>
        {alerts.some((item) => !item.seen) && <button type="button" onClick={() => void markRead()} className="text-sm text-[#781e38] underline">Отметить прочитанными</button>}
      </div>
      {alerts.length ? <ul className="mb-8 mt-3 space-y-2">{alerts.map((item) => (
        <li key={item.id} className={`rounded-lg border border-[#eadde1] p-3 ${item.seen ? "bg-white" : "bg-[#f8edf0]"}`}>
          <Link href={`/property/${item.property_id}`} className="font-semibold text-[#781e38] hover:underline">{item.title}</Link>
          <p className="text-sm">
            {item.kind === "price" ? `Цена снизилась: ${item.old_price?.toLocaleString("ru-RU")} → ${item.new_price?.toLocaleString("ru-RU")} ${item.currency ?? ""}` : "Новый объект по сохранённому поиску"}
          </p>
          <time dateTime={item.created_at} className="text-xs text-[#6c525d]">{new Date(item.created_at).toLocaleString("ru-RU", { timeZone: "Asia/Tashkent" })}</time>
        </li>
      ))}</ul> : <p className="mb-8 mt-3 text-sm">Новых событий пока нет.</p>}
      <h2 className="text-xl font-semibold">Ваши подписки</h2>
      {subscriptions.length ? <ul className="mt-3 divide-y rounded-lg border border-[#eadde1] bg-white">{subscriptions.map((item) => (
        <li key={item.id} className="flex flex-wrap justify-between gap-2 p-3">
          <Link href={item.property_id ? `/property/${item.property_id}` : `/catalog?${item.query}`} className="text-sm text-[#781e38] underline">
            {item.property_id ? item.properties?.title ?? "Снижение цены по объекту" : "Открыть сохранённый поиск"}
          </Link>
          <button type="button" className="text-sm text-[#781e38] underline" onClick={() => void remove(item.id)}>Отключить</button>
        </li>
      ))}</ul> : <p className="mt-3 text-sm">Выберите объект или настройте фильтры в <Link href="/catalog" className="text-[#781e38] underline">каталоге</Link>, чтобы подписаться.</p>}
    </>
  );
}
