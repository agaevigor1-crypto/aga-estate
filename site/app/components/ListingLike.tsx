"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

export default function ListingLike({ listing }: { listing: string }) {
  const [reaction, setReaction] = useState<{ like_count: number; liked: boolean } | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  useEffect(() => {
    let generation = 0;
    let timer: ReturnType<typeof setTimeout>;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => {
      const request = ++generation;
      clearTimeout(timer);
      setSignedIn(!!session);
      setReaction(null);
      timer = setTimeout(async () => {
        const { data } = await supabase.rpc("property_reaction", { listing }).single<{ like_count: number; liked: boolean }>();
        if (generation === request) setReaction(data);
      }, 0);
    });
    return () => { generation++; clearTimeout(timer); subscription.unsubscribe(); };
  }, [listing]);

  async function toggle() {
    if (!reaction || busy) return;
    setBusy(true);
    setStatus("");
    try {
      const { data, error } = await supabase.rpc("property_reaction", { listing, turn_on: !reaction.liked })
        .single<{ like_count: number; liked: boolean }>();
      if (error) setStatus(error.message === "email_required" ? "Подтвердите почту, чтобы поставить реакцию." : "Не удалось поставить реакцию.");
      else setReaction(data);
    } finally {
      setBusy(false);
    }
  }

  const label = `👍 Нравится${reaction ? ` · ${reaction.like_count}` : ""}`;
  const base = "rounded-xl border border-[#dcbfc9] px-4 py-2 text-sm font-semibold";
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {signedIn ? <button type="button" onClick={() => void toggle()} disabled={busy || !reaction} aria-pressed={reaction?.liked ?? false}
        className={`${base} ${reaction?.liked ? "bg-[#781e38] text-white" : "bg-white text-[#781e38]"}`}>{label}</button> :
        <Link href="/account" className={`${base} bg-white text-[#781e38]`} title="Войдите, чтобы поставить реакцию">{label}</Link>}
      {status && <span role="status" className="text-xs text-[#6c525d]">{status}</span>}
    </span>
  );
}
