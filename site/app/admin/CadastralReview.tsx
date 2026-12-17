"use client";

import { useState } from "react";
import { supabase } from "../lib/supabase";

const sources = {
  registry: { label: "Государственный реестр", href: "https://davreestr.uz/" },
  extract: { label: "Проверка выписки на my.gov.uz", href: "https://my.gov.uz/ru/service/506/" },
} as const;

export default function CadastralReview({ id, number, address, verified, disabled }: {
  id: string; number: string; address: string; verified: boolean; disabled: boolean;
}) {
  const [source, setSource] = useState<keyof typeof sources>("registry");
  const [officialNumber, setOfficialNumber] = useState("");
  const [matches, setMatches] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(verified);
  const [message, setMessage] = useState("");

  async function review(confirm: boolean) {
    setBusy(true);
    setMessage("");
    try {
      const { error } = await supabase.rpc("review_property_cadastre", {
        property_id: id, expected_number: number, expected_address: address,
        official_number: confirm ? officialNumber.trim() : null,
        source_name: confirm ? source : null,
      });
      if (error) throw error;
      setStatus(confirm);
      setMatches(false);
      setOfficialNumber("");
      setMessage(confirm ? "Отметка «ПРОВЕРЕНО» сохранена." : "Отметка «ПРОВЕРЕНО» снята.");
    } catch (error) {
      const detail = error && typeof error === "object" && "message" in error ? String(error.message) : "";
      setMessage("Не удалось сохранить проверку. " + detail);
    } finally {
      setBusy(false);
    }
  }

  return <fieldset disabled={disabled || busy} className="space-y-2 rounded-xl border border-[#eadde1] p-3 text-sm sm:col-span-2">
    <legend className="px-1 font-semibold">Сверка с кадастровым реестром</legend>
    {status ? <div className="flex flex-wrap items-center gap-3">
      <span className="font-bold text-emerald-800">ПРОВЕРЕНО</span>
      <button type="button" onClick={() => void review(false)} className="text-[#781e38] underline">Снять отметку</button>
    </div> : <>
      <label className="block">Официальный источник
        <select className="mt-1 block w-full rounded-lg border p-2" value={source} onChange={(event) => { setSource(event.target.value as keyof typeof sources); setMatches(false); setOfficialNumber(""); }}>
          {Object.entries(sources).map(([key, entry]) => <option key={key} value={key}>{entry.label}</option>)}
        </select>
      </label>
      <a className="inline-block text-[#781e38] underline" href={sources[source].href} target="_blank" rel="noreferrer">Открыть источник ↗</a>
      <label className="block">Кадастровый номер из источника
        <input className="mt-1 block w-full rounded-lg border p-2" maxLength={48} value={officialNumber} onChange={(event) => { setOfficialNumber(event.target.value); setMatches(false); }} />
      </label>
      <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" checked={matches} onChange={(event) => setMatches(event.target.checked)} />
        В источнике совпадают адрес и сам объект. Для квартиры я сверил номер квартиры.
      </label>
      <button type="button" disabled={busy || !matches || !officialNumber.trim()} onClick={() => void review(true)} className="rounded-lg bg-[#781e38] px-3 py-2 font-semibold text-white disabled:opacity-50">Подтвердить сверку</button>
    </>}
    {message && <p role="status">{message}</p>}
  </fieldset>;
}
