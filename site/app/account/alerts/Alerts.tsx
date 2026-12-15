"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { useSiteLanguage } from "../../components/SiteLanguage";
import { siteText } from "../../lib/site-language";

type Subscription = { id: string; property_id: string | null; query: string | null; properties: { title: string } | null };
type Alert = {
  id: string; property_id: string; kind: "price" | "search"; title: string;
  old_price: number | null; new_price: number | null; currency: string | null; created_at: string; seen: boolean;
};

export default function Alerts() {
  const { language } = useSiteLanguage();
  const [user, setUser] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => setUser(session?.user.id ?? null));
    return () => subscription.unsubscribe();
  }, []);
  return (
    <main className="mx-auto max-w-4xl px-5 py-8">
      <Link href="/account" className="text-[#781e38] underline">{siteText(language, "Личный кабинет", "Shaxsiy kabinet", "My account")}</Link>
      <h1 className="mb-5 mt-3 text-3xl font-bold">{siteText(language, "Уведомления", "Bildirishnomalar", "Notifications")}</h1>
      {user === undefined ? <p>{siteText(language, "Проверяем вход…", "Kirish tekshirilmoqda…", "Checking sign-in…")}</p> : user ? <Inbox key={user} user={user} /> :
        <p><Link href="/account" className="text-[#781e38] underline">{siteText(language, "Войдите в аккаунт", "Hisobingizga kiring", "Sign in")}</Link>, {siteText(language, "чтобы открыть подписки и уведомления.", "obunalar va bildirishnomalarni ko‘rish uchun.", "to view your saved searches and notifications.")}</p>}
    </main>
  );
}

function Inbox({ user }: { user: string }) {
  const { language } = useSiteLanguage();
  const txt = (ru: string, uz: string, en: string) => siteText(language, ru, uz, en);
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
      if (subscriptionResult.error || alertResult.error) setStatus(txt("Не удалось загрузить уведомления.", "Bildirishnomalarni yuklab bo‘lmadi.", "Could not load notifications."));
      else {
        setAlerts(alertResult.data ?? []);
        setSubscriptions(subscriptionResult.data ?? []);
      }
      setLoading(false);
    }
    void load();
    return () => { active = false; };
  }, [user, language]);

  async function remove(id: string) {
    const { error } = await supabase.from("property_alert_subscriptions").delete().eq("id", id).eq("user_id", user);
    if (error) setStatus(txt("Не удалось отключить подписку.", "Obunani o‘chirib bo‘lmadi.", "Could not unsubscribe."));
    else { setSubscriptions((items) => items.filter((item) => item.id !== id)); setStatus(txt("Подписка отключена.", "Obuna o‘chirildi.", "Subscription removed.")); }
  }

  async function markRead() {
    const ids = alerts.filter((item) => !item.seen).map((item) => item.id);
    if (!ids.length) return;
    const { error } = await supabase.from("property_alerts").update({ seen: true }).eq("user_id", user).in("id", ids);
    if (error) setStatus(txt("Не удалось отметить уведомления прочитанными.", "Bildirishnomalarni o‘qilgan deb belgilab bo‘lmadi.", "Could not mark notifications as read."));
    else setAlerts((items) => items.map((item) => ids.includes(item.id) ? { ...item, seen: true } : item));
  }

  if (loading) return <p>{txt("Загружаем…", "Yuklanmoqda…", "Loading…")}</p>;
  return (
    <>
      {status && <p role="status" className="mb-3 text-sm">{status}</p>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">{txt("События", "Voqealar", "Activity")}</h2>
        {alerts.some((item) => !item.seen) && <button type="button" onClick={() => void markRead()} className="text-sm text-[#781e38] underline">{txt("Отметить прочитанными", "O‘qilgan deb belgilash", "Mark as read")}</button>}
      </div>
      {alerts.length ? <ul className="mb-8 mt-3 space-y-2">{alerts.map((item) => (
        <li key={item.id} className={`rounded-lg border border-[#eadde1] p-3 ${item.seen ? "bg-white" : "bg-[#f8edf0]"}`}>
          <Link href={`/property/${item.property_id}`} className="font-semibold text-[#781e38] hover:underline">{item.title}</Link>
          <p className="text-sm">
            {item.kind === "price" ? `${txt("Цена снизилась:", "Narx tushdi:", "Price dropped:")} ${item.old_price?.toLocaleString(language === "EN" ? "en-US" : "ru-RU")} → ${item.new_price?.toLocaleString(language === "EN" ? "en-US" : "ru-RU")} ${item.currency ?? ""}` : txt("Новый объект по сохранённому поиску", "Saqlangan qidiruv bo‘yicha yangi obyekt", "New property matching your saved search")}
          </p>
          <time dateTime={item.created_at} className="text-xs text-[#6c525d]">{new Date(item.created_at).toLocaleString(language === "EN" ? "en-US" : language === "UZ" ? "uz-UZ" : "ru-RU", { timeZone: "Asia/Tashkent" })}</time>
        </li>
      ))}</ul> : <p className="mb-8 mt-3 text-sm">{txt("Новых событий пока нет.", "Yangi voqealar yo‘q.", "No new activity yet.")}</p>}
      <h2 className="text-xl font-semibold">{txt("Ваши подписки", "Obunalaringiz", "Your subscriptions")}</h2>
      {subscriptions.length ? <ul className="mt-3 divide-y rounded-lg border border-[#eadde1] bg-white">{subscriptions.map((item) => (
        <li key={item.id} className="flex flex-wrap justify-between gap-2 p-3">
          <Link href={item.property_id ? `/property/${item.property_id}` : `/catalog?${item.query}`} className="text-sm text-[#781e38] underline">
            {item.property_id ? item.properties?.title ?? txt("Снижение цены по объекту", "Obyekt narxi pasaydi", "Property price drop") : txt("Открыть сохранённый поиск", "Saqlangan qidiruvni ochish", "Open saved search")}
          </Link>
          <button type="button" className="text-sm text-[#781e38] underline" onClick={() => void remove(item.id)}>{txt("Отключить", "O‘chirish", "Unsubscribe")}</button>
        </li>
      ))}</ul> : <p className="mt-3 text-sm">{txt("Выберите объект или настройте фильтры в", "Obyektni tanlang yoki katalogda filtrlarni sozlang", "Choose a property or set filters in the")} <Link href="/catalog" className="text-[#781e38] underline">{txt("каталоге", "katalogda", "catalog")}</Link>, {txt("чтобы подписаться.", "obuna bo‘lish uchun.", "to subscribe.")}</p>}
    </>
  );
}
