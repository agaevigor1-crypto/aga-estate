"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

export default function MortgageAdminLink() {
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
  return <div className="border-b border-[#eadde1] bg-[#faf3f6] px-5 py-3">
    <div className="mx-auto flex max-w-6xl flex-wrap gap-2">
      <Link href="/admin/stats" className="inline-flex rounded-xl bg-[#781e38] px-4 py-2 font-semibold text-white">
        Статистика объявлений
      </Link>
      <Link href="/admin/channel" className="inline-flex rounded-xl bg-[#781e38] px-4 py-2 font-semibold text-white">Канал</Link>
      <Link href="/admin/journal" className="inline-flex rounded-xl bg-[#781e38] px-4 py-2 font-semibold text-white">Журнал</Link>
      <Link href="/account/mortgage" className="inline-flex rounded-xl border border-[#caa6b4] bg-white px-4 py-2 font-semibold text-[#781e38]">
        Управление условиями банков
      </Link>
    </div>
  </div>;
}
