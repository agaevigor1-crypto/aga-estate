"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { supabase } from "../../lib/supabase";

const units = ["USD", "UZS", "EUR", "TON", "STAR", "CREDIT"] as const;
type Unit = typeof units[number];
type Kind = "prepaid" | "budget";
type EntryKind = "topup" | "expense" | "refund" | "balance";
type Account = { id: string; code: string | null; name: string; kind: Kind; unit: Unit; balance: number | null; low_threshold: number | null; dashboard_url: string | null };
type Entry = { id: string; account_id: string; kind: EntryKind; amount: number; entry_date: string; note: string };
type Report = {
  accounts: Account[];
  entries: Entry[];
  gateway: { latest: { remaining_credits: number; observed_at: string } | null; reported_cost_30d: number; observations_30d: number };
};
const entryNames: Record<EntryKind, string> = { topup: "Пополнение / выделение бюджета", expense: "Расход", refund: "Возврат", balance: "Сверка остатка" };
const field = "w-full rounded-xl border border-[#dbc7d0] bg-white px-3 py-2 text-sm";
const button = "rounded-xl border border-[#dbc7d0] bg-white px-4 py-2 text-sm font-semibold text-[#781e38] disabled:opacity-50 active:scale-95";
const primary = "rounded-xl bg-[#781e38] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 active:scale-95";
const amount = (n: number) => n.toLocaleString("ru-RU", { maximumFractionDigits: 8 });
function dateToday() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}
function timestamp(value: string) {
  return new Intl.DateTimeFormat("ru-RU", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Tashkent" }).format(new Date(value));
}

export default function ServiceBalances() {
  const [access, setAccess] = useState<"loading" | "allowed" | "denied">("loading");
  const [report, setReport] = useState<Report | null>(null);
  const [selected, setSelected] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [newKind, setNewKind] = useState<Kind>("budget");
  const [newUnit, setNewUnit] = useState<Unit>("USD");

  const load = useCallback(async () => {
    try {
      const { data, error } = await supabase.rpc("get_admin_service_balances");
      if (error || !data) throw new Error();
      const next = data as Report;
      setReport(next);
      setSelected((current) => next.accounts.some((a) => a.id === current) ? current : next.accounts[0]?.id ?? "");
      return true;
    } catch {
      setStatus("Учёт балансов недоступен. Проверьте миграцию и права администратора.");
      return false;
    }
  }, []);

  useEffect(() => {
    let active = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (active) setAccess(data.user?.app_metadata?.aga_moderator === true ? "allowed" : "denied");
    }).catch(() => { if (active) setAccess("denied"); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setAccess(session?.user.app_metadata?.aga_moderator === true ? "allowed" : "denied");
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);
  useEffect(() => { if (access === "allowed") void load().catch(() => setStatus("Не удалось загрузить балансы.")); }, [access, load]);

  async function perform(action: () => Promise<{ error: unknown }>, success: string) {
    setBusy(true); setStatus("");
    try {
      const { error } = await action();
      if (error) { setStatus("Не удалось сохранить. Проверьте поля и обновите данные перед повтором."); return false; }
      const refreshed = await load();
      setStatus(refreshed ? success : "Сохранено, но отчёт не обновился. Обновите страницу.");
      return true;
    } catch { setStatus("Ошибка соединения. Проверьте журнал перед повтором."); return false; }
    finally { setBusy(false); }
  }
  async function addAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await perform(async () => await supabase.rpc("admin_add_service_account", { p_name: newName.trim(), p_kind: newKind, p_unit: newUnit }), "Сервис добавлен.");
    if (saved) { setNewName(""); setShowAdd(false); }
  }
  const account = report?.accounts.find((item) => item.id === selected);
  return <main className="mx-auto max-w-6xl space-y-5 px-4 py-8 text-[#28171e] sm:px-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><Link href="/account#admin-dashboard" className="text-sm text-[#781e38] underline">← Панель администратора</Link>
        <h1 className="mt-2 text-3xl font-bold">Балансы сервисов</h1>
        <p className="mt-1 text-sm text-[#705d65]">Пополнения, расходы и бюджеты A.G.A. Estate</p></div>
      {access === "allowed" && report && <div className="flex gap-2"><button type="button" className={button} disabled={busy} onClick={() => { setStatus(""); void load().catch(() => setStatus("Не удалось обновить данные.")); }}>Обновить</button>
        <button type="button" className={primary} onClick={() => setShowAdd(!showAdd)}>{showAdd ? "Закрыть" : "Добавить сервис"}</button></div>}
    </div>
    {access === "loading" && <p role="status">Проверяю доступ…</p>}
    {access === "denied" && <p role="status">Войдите в личный кабинет с правами администратора. <Link href="/account" className="underline">Войти</Link></p>}
    {access === "allowed" && <>
      {status && <p role="status" className="rounded-xl bg-[#faf3f6] p-3 text-sm">{status}</p>}
      {showAdd && <form onSubmit={addAccount} className="grid gap-3 rounded-2xl border bg-white p-4 sm:grid-cols-3">
        <label className="text-sm">Название сервиса<input required minLength={2} maxLength={100} className={field} value={newName} onChange={(e) => setNewName(e.target.value)} /></label>
        <label className="text-sm">Тип<select className={field} value={newKind} onChange={(e) => setNewKind(e.target.value as Kind)}><option value="budget">Бюджет</option><option value="prepaid">Предоплаченный счёт</option></select></label>
        <label className="text-sm">Валюта учёта<select className={field} value={newUnit} onChange={(e) => setNewUnit(e.target.value as Unit)}>{units.map((u) => <option key={u}>{u}</option>)}</select></label>
        <button className={primary} disabled={busy}>Добавить</button>
      </form>}
      {report && <>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {report.accounts.map((item) => {
            const observed = item.code === "telegram-gateway" ? report.gateway.latest?.remaining_credits : undefined;
            const balance = observed ?? item.balance;
            return <button type="button" key={item.id} onClick={() => setSelected(item.id)} aria-pressed={item.id === selected}
            className={`rounded-2xl border bg-white p-4 text-left shadow-sm transition active:scale-[0.99] ${item.id === selected ? "border-[#781e38] ring-1 ring-[#781e38]" : "border-[#eadde1]"}`}>
            <span className="block font-bold">{item.name}</span>
            <span className="text-xs text-[#705d65]">{item.kind === "prepaid" ? "Предоплаченный счёт" : "Плановый бюджет"}</span>
            <span className="mt-2 block text-lg font-semibold text-[#781e38]">{balance === null ? "Нет данных" : `${amount(balance)} ${item.unit}`}</span>
            {observed !== undefined && <span className="block text-xs text-[#705d65]">Последний ответ Telegram</span>}
            {balance !== null && item.low_threshold !== null && balance <= item.low_threshold && <span className="mt-2 block text-xs font-semibold text-amber-800">Низкий остаток</span>}
          </button>; })}
        </div>
        {account && <div className="space-y-4">
          {account.code === "telegram-gateway" && <section className="space-y-2 rounded-2xl border border-[#eadde1] bg-[#faf3f6] p-4">
            <h2 className="font-bold">Telegram Gateway · данные API</h2>
            {report.gateway.latest ? <p className="text-sm">Последний ответ API {amount(report.gateway.latest.remaining_credits)} кредитов · {timestamp(report.gateway.latest.observed_at)}</p> : <p className="text-sm">Остаток из API пока не получен.</p>}
            <p className="text-sm">Расход по полученным ответам за 30 дней {amount(report.gateway.reported_cost_30d)} кредитов · записей {report.gateway.observations_30d}.</p>
            <p className="text-xs text-[#705d65]">Данные появляются после обычных отправок. Возвраты и пополнения вне сайта требуют сверки в Telegram Gateway.</p>
          </section>}
          <AccountEditor key={account.id} account={account} busy={busy} perform={perform} />
        </div>}
        <section className="rounded-2xl border border-[#eadde1] bg-white p-4 sm:p-6">
          <h2 className="text-xl font-bold">Последние 100 записей</h2>
          {report.entries.length === 0 ? <p className="mt-3 text-sm text-[#705d65]">Записей пока нет.</p> : <div className="overflow-x-auto"><table className="mt-3 w-full text-left text-sm">
            <thead><tr className="border-b text-[#705d65]"><th className="p-2">Дата</th><th className="p-2">Сервис</th><th className="p-2">Операция</th><th className="p-2">Сумма</th><th className="p-2">Комментарий</th></tr></thead>
            <tbody>{report.entries.map((entry) => { const a = report.accounts.find((item) => item.id === entry.account_id); return <tr key={entry.id} className="border-b border-[#f0e6e9]">
              <td className="whitespace-nowrap p-2">{entry.entry_date}</td><td className="p-2">{a?.name}</td><td className="p-2">{entryNames[entry.kind]}</td><td className="whitespace-nowrap p-2">{amount(entry.amount)} {a?.unit}</td><td className="p-2">{entry.note}</td>
            </tr>; })}</tbody>
          </table></div>}
        </section>
      </>}
    </>}
  </main>;
}

type Perform = (action: () => Promise<{ error: unknown }>, success: string) => Promise<boolean>;
function AccountEditor({ account, busy, perform }: { account: Account; busy: boolean; perform: Perform }) {
  const [kind, setKind] = useState<EntryKind>("topup");
  const [value, setValue] = useState("");
  const [date, setDate] = useState(dateToday);
  const [note, setNote] = useState("");
  const [unit, setUnit] = useState<Unit>(account.unit);
  const [threshold, setThreshold] = useState(account.low_threshold === null ? "" : String(account.low_threshold));
  const entryId = useRef<string | null>(null);
  async function record(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!entryId.current) entryId.current = crypto.randomUUID();
    const saved = await perform(async () => await supabase.rpc("admin_record_service_entry", {
      p_account_id: account.id, p_id: entryId.current, p_kind: kind, p_amount: Number(value), p_date: date, p_note: note,
    }), "Запись сохранена.");
    if (saved) { entryId.current = null; setValue(""); setNote(""); }
  }
  async function settings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await perform(async () => await supabase.rpc("admin_set_service_settings", {
      p_id: account.id, p_unit: unit, p_threshold: threshold === "" ? null : Number(threshold),
    }), "Настройки учёта сохранены.");
  }
  return <section className="space-y-4 rounded-2xl border border-[#eadde1] bg-white p-4 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-bold">{account.name}</h2>
      {account.dashboard_url && <a href={account.dashboard_url} target="_blank" rel="noreferrer" className={button}>Кабинет сервиса ↗</a>}</div>
    <form onSubmit={record} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <label className="text-sm">Операция<select className={field} value={kind} onChange={(e) => setKind(e.target.value as EntryKind)}>{(Object.keys(entryNames) as EntryKind[]).map((k) => <option key={k} value={k}>{entryNames[k]}</option>)}</select></label>
      <label className="text-sm">Сумма, {account.unit}<input required type="number" min={kind === "balance" ? 0 : 0.00000001} max="1000000000000" step="any" className={field} value={value} onChange={(e) => setValue(e.target.value)} /></label>
      <label className="text-sm">Дата<input required type="date" min="2000-01-01" max={dateToday()} className={field} value={date} onChange={(e) => setDate(e.target.value)} /></label>
      <label className="text-sm">Комментарий<input maxLength={300} className={field} value={note} onChange={(e) => setNote(e.target.value)} /></label>
      <button className={primary} disabled={busy}>Записать операцию</button>
    </form>
    <form onSubmit={settings} className="grid gap-3 border-t border-[#eadde1] pt-4 sm:grid-cols-3">
      <label className="text-sm">Валюта учёта<select className={field} value={unit} disabled={account.code === "telegram-gateway"} onChange={(e) => setUnit(e.target.value as Unit)}>{units.map((u) => <option key={u}>{u}</option>)}</select></label>
      <label className="text-sm">Порог предупреждения<input type="number" min="0" max="1000000000000" step="any" placeholder="Не задан" className={field} value={threshold} onChange={(e) => setThreshold(e.target.value)} /></label>
      <button className={`${button} self-end`} disabled={busy}>Сохранить настройки</button>
    </form>
    <p className="text-xs text-[#705d65]">Учётная валюта меняется до первой записи. Сверка остатка задаёт новый исходный остаток на выбранную дату. Настройки не меняют лимиты или платежи у провайдера.</p>
  </section>;
}
