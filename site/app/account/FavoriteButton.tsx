"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../lib/supabase";

export default function FavoriteButton({ propertyId, initialIds = [] }: { propertyId: string; initialIds?: string[] }) {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [saved, setSaved] = useState(initialIds.includes(propertyId));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getUser().then(({ data: { user } }) => { if (mounted) setUserId(user?.id ?? null); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) setUserId(session?.user.id ?? null);
    });
    return () => { mounted = false; subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!userId) { setSaved(false); return; }
    let mounted = true;
    supabase.from("property_favorites").select("property_id").eq("user_id", userId).eq("property_id", propertyId).maybeSingle()
      .then(({ data }) => { if (mounted) setSaved(Boolean(data)); });
    return () => { mounted = false; };
  }, [propertyId, userId]);

  async function toggle() {
    if (!userId) { router.push("/account?next=favorites"); return; }
    setBusy(true);
    const result = saved
      ? await supabase.from("property_favorites").delete().eq("user_id", userId).eq("property_id", propertyId)
      : await supabase.from("property_favorites").insert({ user_id: userId, property_id: propertyId });
    if (!result.error) setSaved(!saved);
    setBusy(false);
  }

  return <button type="button" onClick={() => void toggle()} disabled={busy} aria-label={saved ? "Убрать из избранного" : "Добавить в избранное"} aria-pressed={saved}
    className="absolute right-4 top-4 z-20 flex h-11 w-11 items-center justify-center rounded-full bg-white/95 text-2xl shadow transition hover:scale-105 disabled:opacity-60">
    <span className={saved ? "text-[#a51e46]" : "text-[#593c47]"}>{saved ? "♥" : "♡"}</span>
  </button>;
}
