"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

const kinds = { selection: "Подбор", suggestion: "Предложение", complaint: "Жалоба" };
const statuses = { new: "Новая", working: "В работе", sent: "Подборка отправлена", viewing: "Просмотр", closed: "Закрыта" };
const sources = { site: "Сайт", telegram: "Telegram", instagram: "Instagram" };
const date = new Intl.DateTimeFormat("ru-RU", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Tashkent" });

type RequestRow = {
  id: string; number: number; created_at: string; kind: keyof typeof kinds;
  status: keyof typeof statuses; source: keyof typeof sources; campaign: string;
  phone: string; name: string; message: string; deal: "buy" | "rent" | null;
  district: string; budget: string; rooms: string; property_id: string | null;
  assignee: string | null; follow_up_at: string | null;
};

const PAGE_SIZE = 30;

export default function StaffRequests() {
  const [staff, setStaff] = useState<string | null | undefined>(undefined);
  const [rows, setRows] = useState<RequestRow[]>([]);
  const [total, setTotal] = useState(0);
  const [newCount, setNewCount] = useState(0);
  const [checkedAt, setCheckedAt] = useState(0);
  const [kind, setKind] = useState("");
  const [phone, setPhone] = useState("");
  const [page, setPage] = useState(0);
  const [reload, setReload] = useState(0);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState("");

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setStaff(session?.user.app_metadata?.aga_moderator === true ? session.user.id : null);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!staff) return;
    let active = true;
    async function load() {
      let query = supabase.from("crm_requests").select("*", { count: "exact" })
        .order("created_at", { ascending: false }).order("number", { ascending: false })
        .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
      if (kind) query = query.eq("kind", kind);
      if (phone) query = query.eq("phone", phone);
      const [list, inbox] = await Promise.all([query, supabase.from("crm_requests")
        .select("id", { count: "exact", head: true }).eq("status", "new")]);
      if (!active) return;
      if (list.error || inbox.error) {
        setError("Не удалось загрузить обращения.");
        return;
      }
      setRows(list.data as RequestRow[]);
      setTotal(list.count ?? 0);
      setNewCount(inbox.count ?? 0);
      setCheckedAt(Date.now());
    }
    void load();
    const timer = window.setInterval(load, 15000);
    return () => { active = false; window.clearInterval(timer); };
  }, [staff, kind, phone, page, reload]);

  async function update(row: RequestRow, changes: Partial<Pick<RequestRow, "status" | "assignee" | "follow_up_at">>) {
    if (!staff || saving) return;
    setSaving(row.id);
    setError("");
    try {
      let query = supabase.from("crm_requests").update(changes).eq("id", row.id).eq("status", row.status);
      query = row.assignee ? query.eq("assignee", row.assignee) : query.is("assignee", null);
      query = row.follow_up_at ? query.eq("follow_up_at", row.follow_up_at) : query.is("follow_up_at", null);
      const { data, error } = await query.select("id").maybeSingle();
      if (error || !data) setError("Не удалось сохранить. Возможно, обращение уже обновил коллега.");
      setReload((value) => value + 1);
    } finally {
      setSaving("");
    }
  }

  return (
    <main className="min-h-screen bg-[#faf7f7] px-4 py-8 text-[#28171e]">
      <section className="mx-auto max-w-5xl space-y-5">
        <Link href="/admin" className="underline">Кабинет администратора</Link>
        <h1 className="text-3xl font-bold">Обращения</h1>
        {staff === undefined && <p role="status">Проверяем доступ…</p>}
        {staff === null && <p>Войдите в кабинет с доступом администратора.</p>}
        {staff && <>
          <div className="flex flex-wrap items-center gap-4">
            <p role="status">Новых: {newCount}</p>
            <label>Тип <select className="rounded border p-2" value={kind} onChange={(event) => {
              setKind(event.target.value); setPage(0); setError("");
            }}><option value="">Все</option>{Object.entries(kinds).map(([key, label]) =>
              <option key={key} value={key}>{label}</option>)}</select></label>
            {phone && <button className="underline" onClick={() => { setPhone(""); setPage(0); }}>Сбросить фильтр {phone}</button>}
          </div>
          {error && <p role="alert" className="text-red-800">{error}</p>}
          {rows.map((row) => {
            const followUp = row.follow_up_at ? date.format(new Date(row.follow_up_at)) : "";
            const overdue = row.status !== "closed" && row.follow_up_at && Date.parse(row.follow_up_at) < checkedAt;
            return <article key={row.id} className="space-y-3 rounded-2xl border bg-white p-5">
              <h2 className="text-lg font-bold">№{row.number} · {kinds[row.kind]} · {row.name || row.phone}</h2>
              <p className="text-sm">{date.format(new Date(row.created_at))} · {sources[row.source]}{row.campaign && ` · ${row.campaign}`}</p>
              <div className="flex flex-wrap gap-3">
                <a className="underline" href={`tel:${row.phone}`}>{row.phone}</a>
                <button className="underline" onClick={() => { setPhone(row.phone); setPage(0); }}>История по номеру</button>
                {row.property_id && <Link className="underline" href={`/property/${row.property_id}`}>Объявление</Link>}
              </div>
              <p>{[row.deal === "buy" ? "Покупка" : row.deal === "rent" ? "Аренда" : "", row.district,
                row.budget, row.rooms && `Комнат: ${row.rooms}`].filter(Boolean).join(" · ")}</p>
              {row.message && <p className="whitespace-pre-wrap break-words">{row.message}</p>}
              <div className="flex flex-wrap items-center gap-3">
                <label>Статус <select className="rounded border p-2" value={row.status} disabled={!!saving}
                  onChange={(event) => void update(row, { status: event.target.value as RequestRow["status"] })}>
                  {Object.entries(statuses).filter(([value]) => row.kind === "selection" || !["sent", "viewing"].includes(value))
                    .map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select></label>
                <button className="rounded border p-2" disabled={!!saving || Boolean(row.assignee && row.assignee !== staff)}
                  onClick={() => void update(row, { assignee: row.assignee ? null : staff })}>
                  {row.assignee === staff ? "Снять с себя" : row.assignee ? "У коллеги" : "Взять в работу"}
                </button>
                <form className="flex flex-wrap items-center gap-2" onSubmit={(event) => {
                  event.preventDefault();
                  const value = new FormData(event.currentTarget).get("followUp");
                  if (typeof value === "string" && value) void update(row, { follow_up_at: new Date(`${value}:00+05:00`).toISOString() });
                }}>
                  <label>Звонок (Ташкент) <input className="rounded border p-2" name="followUp" type="datetime-local" required /></label>
                  <button className="underline" disabled={!!saving}>Назначить</button>
                </form>
                {followUp && <span className={overdue ? "font-semibold text-red-800" : ""}>{overdue ? "Просрочен: " : ""}{followUp} <button
                  className="underline" disabled={!!saving} onClick={() => void update(row, { follow_up_at: null })}>Снять</button></span>}
              </div>
            </article>;
          })}
          {total > PAGE_SIZE && <nav className="flex gap-4" aria-label="Страницы обращений">
            <button className="underline disabled:opacity-50" disabled={page === 0} onClick={() => setPage(page - 1)}>Назад</button>
            <button className="underline disabled:opacity-50" disabled={(page + 1) * PAGE_SIZE >= total} onClick={() => setPage(page + 1)}>Дальше</button>
          </nav>}
        </>}
      </section>
    </main>
  );
}
