"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";

const kinds = { selection: "Подобрать квартиру", suggestion: "Предложение", complaint: "Жалоба" };
const input = "mt-1 block w-full rounded-xl border border-[#bcaab0] bg-white px-3 py-2";

export default function RequestForm({ initialKind, source, campaign, propertyId }: {
  initialKind: keyof typeof kinds;
  source: string;
  campaign: string;
  propertyId: string;
}) {
  const [kind, setKind] = useState(initialKind);
  const [busy, setBusy] = useState(false);
  const [number, setNumber] = useState<number>();
  const [error, setError] = useState("");
  const requestId = useRef("");
  const sending = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setError("");
    try {
      const fields = new FormData(event.currentTarget);
      requestId.current ||= crypto.randomUUID();
      const response = await fetch("/api/crm/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...Object.fromEntries(fields), id: requestId.current,
          kind, source, campaign, propertyId, consent: fields.get("consent") === "on" }),
      });
      const result = await response.json();
      if (response.ok) setNumber(result.number);
      else setError(result.error || "Не удалось отправить обращение.");
    } catch {
      setError("Связь прервалась. Попробуйте отправить обращение ещё раз.");
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  return (
    <main className="min-h-[70vh] bg-[#faf7f7] px-4 py-10 text-[#28171e]">
      <section className="mx-auto max-w-xl rounded-2xl border bg-white p-5 sm:p-8">
        <h1 className="mb-5 text-3xl font-bold">Обращение в A.G.A. Estate</h1>
        {number ? <p role="status">Обращение №{number} принято. Мы свяжемся с вами по указанному номеру.</p> :
          <form onSubmit={submit} className="space-y-4">
            <label className="block">Тип обращения
              <select className={input} value={kind} onChange={(event) => setKind(event.target.value as keyof typeof kinds)}>
                {Object.entries(kinds).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            {propertyId && <p>Объект из <Link className="underline" href={`/property/${propertyId}`}>карточки объявления</Link></p>}
            <label className="block">Телефон <input className={input} name="phone" type="tel" autoComplete="tel" placeholder="+998" maxLength={32} required /></label>
            <label className="block">Имя (необязательно) <input className={input} name="name" autoComplete="name" maxLength={100} /></label>
            {kind === "selection" && <div className="grid gap-4 sm:grid-cols-2">
              <label>Сделка <select className={input} name="deal"><option value="">Любая</option><option value="buy">Покупка</option><option value="rent">Аренда</option></select></label>
              <label>Район <input className={input} name="district" maxLength={100} /></label>
              <label>Бюджет и валюта <input className={input} name="budget" maxLength={100} /></label>
              <label>Количество комнат <input className={input} name="rooms" maxLength={25} /></label>
            </div>}
            <label className="block">{kind === "selection" ? "Комментарий (необязательно)" : "Сообщение"}
              <textarea key={kind} className={input} name="message" rows={4} maxLength={2000} required={kind !== "selection"} />
            </label>
            <input name="website" hidden tabIndex={-1} autoComplete="off" />
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="consent" required />
              <span>Я согласен на обработку данных для ответа на обращение. <Link href="/privacy" className="underline">Политика конфиденциальности</Link></span>
            </label>
            {error && <p role="alert" className="text-red-800">{error}</p>}
            <button className="rounded-xl bg-[#781e38] px-5 py-3 font-semibold text-white disabled:opacity-60" disabled={busy}>
              {busy ? "Отправляем…" : "Отправить обращение"}
            </button>
          </form>}
      </section>
    </main>
  );
}
