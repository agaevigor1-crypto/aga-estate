"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

const buttonClass = "rounded-xl border border-[#dcbfc9] bg-white px-4 py-2 text-sm font-semibold text-[#781e38] disabled:opacity-60";

export default function PropertyAlertButton({ listing, query, criteria }: {
  listing?: string;
  query?: string;
  criteria?: Record<string, string | number>;
}) {
  const [existing, setExisting] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [userId, setUserId] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const label = listing ? "Сообщить о снижении цены" : "Подписаться на поиск";
  useEffect(() => {
    let generation = 0;
    let timer: ReturnType<typeof setTimeout>;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => {
      const request = ++generation;
      clearTimeout(timer);
      const owner = session?.user.id ?? "";
      setUserId(owner);
      setReady(!owner);
      setExisting(null);
      if (!owner || (!listing && !query)) return;
      timer = setTimeout(async () => {
        const select = supabase.from("property_alert_subscriptions").select("id").eq("user_id", owner);
        const { data, error } = await (listing ? select.eq("property_id", listing) : select.eq("query", query!)).maybeSingle();
        if (generation !== request) return;
        if (error) setStatus("Подписки пока недоступны.");
        else { setExisting(data?.id ?? null); setReady(true); }
      }, 0);
    });
    return () => { generation++; clearTimeout(timer); subscription.unsubscribe(); };
  }, [listing, query]);

  async function change() {
    setStatus("");
    setBusy(true);
    try {
      if (existing) {
        const { error } = await supabase.from("property_alert_subscriptions").delete().eq("id", existing).eq("user_id", userId);
        if (error) throw error;
        setExisting(null);
        setStatus("Подписка отключена.");
        return;
      }
      const { error } = await supabase.rpc("save_property_alert", {
        listing: listing ?? null, search_query: query ?? null, criteria: criteria ?? null,
      });
      if (error) throw error;
      const select = supabase.from("property_alert_subscriptions").select("id").eq("user_id", userId);
      const { data } = await (listing ? select.eq("property_id", listing) : select.eq("query", query!)).maybeSingle();
      setExisting(data?.id ?? null);
      setStatus("Подписка включена. Уведомления появятся в кабинете.");
    } catch (error) {
      const message = error && typeof error === "object" && "message" in error ? error.message : "";
      setStatus(message === "email_required" ? "Войдите и подтвердите почту." :
        message === "subscription_limit" ? "Достигнут лимит подписок." : "Не удалось изменить подписку.");
    } finally {
      setBusy(false);
    }
  }

  if (!listing && !query) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {!userId && ready ? <Link href="/account" className={buttonClass}>{label}</Link> :
        <button type="button" className={buttonClass} disabled={!ready || busy} aria-pressed={!!existing} onClick={() => void change()}>
          {existing ? "Отключить подписку" : label}
        </button>}
      {status && <span role="status" className="text-xs text-[#6c525d]">{status}</span>}
    </span>
  );
}
