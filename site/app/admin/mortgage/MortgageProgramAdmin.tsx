"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { parseMortgageWorkbook } from "./parse-workbook";
import type { MortgageProgram } from "../../mortgage/programs";

export default function MortgageProgramAdmin() {
  const [allowed, setAllowed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [updatedAt, setUpdatedAt] = useState("");
  const [count, setCount] = useState(0);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function loadLatest() {
    const { data, error } = await supabase.from("mortgage_program_updates").select("programs,uploaded_at")
      .order("uploaded_at", { ascending: false }).limit(1).maybeSingle();
    if (error) { setStatus("Раздел ещё не подключён к базе. Сначала примените миграцию ипотеки."); return; }
    setUpdatedAt(data?.uploaded_at ?? "");
    setCount(Array.isArray(data?.programs) ? data.programs.length : 0);
  }

  useEffect(() => {
    void (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user?.app_metadata?.aga_moderator !== true) setStatus("Войдите в админку под аккаунтом с правом модерации.");
      else { setAllowed(true); await loadLatest(); }
      setLoading(false);
    })();
  }, []);

  async function upload(file: File | undefined) {
    if (!file || busy) return;
    setBusy(true); setStatus("");
    try {
      const programs: MortgageProgram[] = await parseMortgageWorkbook(file);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || user.app_metadata.aga_moderator !== true) throw new Error("Нет прав на загрузку условий банков.");
      const { error } = await supabase.from("mortgage_program_updates").insert({ programs, uploaded_by: user.id });
      if (error) throw error;
      await loadLatest();
      setStatus(`Загружено программ: ${programs.length}. Дата условий обновлена автоматически.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Не удалось загрузить файл.");
    } finally { setBusy(false); }
  }

  return <main className="mx-auto max-w-3xl space-y-5 px-5 py-8">
    <Link href="/admin" className="text-[#781e38] underline">← Админка</Link>
    <h1 className="text-3xl font-bold">Ипотека · условия банков</h1>
    {loading ? <p>Проверяем доступ…</p> : !allowed ? <p role="status">{status}</p> : <>
      <section className="space-y-3 rounded-2xl border border-[#eadde1] bg-white p-5">
        <h2 className="text-xl font-semibold">Ежемесячное обновление</h2>
        <p className="text-sm text-[#6c525d]">Каждый месяц открой Админка → «Ипотека / Банки» или перейди прямо по адресу <code>/admin/mortgage</code>. Загрузи актуальную банковскую книгу .xlsx с листом сводной таблицы и отдельными листами программ. Ставки, пороги суммы кредита, первоначальный взнос и сроки будут прочитаны из листов. Дата обновится автоматически, а новые условия появятся в калькуляторе.</p>
        <label className="block text-sm font-semibold">Файл программ банков
          <input className="mt-2 block w-full" type="file" accept=".xlsx" disabled={busy}
            onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ""; void upload(file); }} />
        </label>
        <p className="text-xs text-[#6c525d]">Не меняй структуру листов книги. До 8 МБ.</p>
        {updatedAt && <p className="rounded-lg bg-[#f8edf0] p-3 text-sm">Последняя загрузка: {new Date(updatedAt).toLocaleString("ru-RU", { timeZone: "Asia/Tashkent" })} · {count} программ</p>}
        {status && <p role="status" className="text-sm">{status}</p>}
      </section>
      <Link href="/mortgage" className="inline-flex rounded-xl bg-[#781e38] px-4 py-2 text-white">Открыть калькулятор</Link>
    </>}
  </main>;
}
