"use client";

import { useState } from "react";
import { supabase } from "../lib/supabase";

const sources = {
  registry: {
    label: "Государственный реестр",
    href: "https://davreestr.uz/ru",
  },
  extract: {
    label: "Проверка выписки на my.gov.uz",
    href: "https://my.gov.uz/uz/service/506",
  },
} as const;

export default function CadastralReview({
  id,
  number,
  address,
  verified,
  disabled,
  expected,
}: {
  expected: string;
  id: string;
  number: string;
  address: string;
  verified: boolean;
  disabled: boolean;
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
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) throw Error("Войдите в аккаунт");
      const response = await fetch("/api/cadastre", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + session.access_token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id,
          number,
          official: officialNumber,
          source,
          address,
          expected,
          confirmed: matches,
          remove: !confirm,
        }),
      });
      if (!response.ok)
        throw Error(
          response.status === 403
            ? "Требуются права модератора."
            : "Проверьте номер и заново откройте сохранённый объект.",
        );
      setStatus(confirm);
      setMatches(false);
      setOfficialNumber("");
      setMessage(
        confirm
          ? "Отметка «ПРОВЕРЕНО» сохранена."
          : "Отметка «ПРОВЕРЕНО» снята.",
      );
    } catch (error) {
      const detail =
        error && typeof error === "object" && "message" in error
          ? String(error.message)
          : "";
      setMessage("Не удалось сохранить проверку. " + detail);
    } finally {
      setBusy(false);
    }
  }

  return (
    <fieldset
      disabled={disabled || busy}
      className="space-y-2 rounded-xl border border-[#eadde1] p-3 text-sm sm:col-span-2"
    >
      <legend className="px-1 font-semibold">
        Ручная сверка по сохранённой карточке
      </legend>
      <p>
        Сначала сохраните изменения и заново откройте объект. Сверьте адрес,
        номер и объект с выпиской. Карта сама по себе не подтверждает права.
      </p>
      <a
        className="text-[#781e38] underline"
        href="https://gis.kadastr.uz/arcgis/apps/sites/#/portal"
        target="_blank"
        rel="noreferrer"
      >
        Геопортал Агентства по кадастру ↗
      </a>
      <a
        className="block text-[#781e38] underline"
        href="https://my.gov.uz/oz/service/893"
        target="_blank"
        rel="noreferrer"
      >
        История объекта на my.gov.uz ↗
      </a>
      {status ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-bold text-emerald-800">ПРОВЕРЕНО</span>
          <button
            type="button"
            onClick={() => void review(false)}
            className="text-[#781e38] underline"
          >
            Снять отметку
          </button>
        </div>
      ) : (
        <>
          <label className="block">
            Официальный источник
            <select
              className="mt-1 block w-full rounded-lg border p-2"
              value={source}
              onChange={(event) => {
                setSource(event.target.value as keyof typeof sources);
                setMatches(false);
                setOfficialNumber("");
              }}
            >
              {Object.entries(sources).map(([key, entry]) => (
                <option key={key} value={key}>
                  {entry.label}
                </option>
              ))}
            </select>
          </label>
          <a
            className="inline-block text-[#781e38] underline"
            href={sources[source].href}
            target="_blank"
            rel="noreferrer"
          >
            Открыть источник ↗
          </a>
          <label className="block">
            Кадастровый номер из источника
            <input
              className="mt-1 block w-full rounded-lg border p-2"
              maxLength={48}
              value={officialNumber}
              onChange={(event) => {
                setOfficialNumber(event.target.value);
                setMatches(false);
              }}
            />
          </label>
          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              className="mt-1"
              checked={matches}
              onChange={(event) => setMatches(event.target.checked)}
            />
            В источнике совпадают адрес и сам объект. Для квартиры я сверил
            номер квартиры.
          </label>
          <button
            type="button"
            disabled={busy || !matches || !officialNumber.trim()}
            onClick={() => void review(true)}
            className="rounded-lg bg-[#781e38] px-3 py-2 font-semibold text-white disabled:opacity-50"
          >
            Подтвердить сверку
          </button>
        </>
      )}
      {message && <p role="status">{message}</p>}
    </fieldset>
  );
}
