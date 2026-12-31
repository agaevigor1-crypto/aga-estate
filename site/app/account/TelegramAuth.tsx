"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { AsYouType, getCountries, getCountryCallingCode, type CountryCode } from "libphonenumber-js/min";
import { useSiteLanguage } from "../components/SiteLanguage";
import { siteText } from "../lib/site-language";
import { supabase } from "../lib/supabase";
import { useAuthCaptcha } from "../components/AuthCaptcha";
import { normalizeTelegramPhone } from "../lib/telegram-phone";

const inputClass = "mt-1 w-full rounded-xl border border-[#e5d9de] bg-white px-4 py-3 text-sm outline-none focus:border-[#781e38]";
const buttonClass = "w-full rounded-xl bg-[#781e38] px-5 py-3 font-semibold text-white disabled:opacity-60";

export default function TelegramAuth({ onAuthenticated }: { onAuthenticated: (user: User) => Promise<void> }) {
  const { language } = useSiteLanguage();
  const txt = (ru: string, uz: string, en: string) => siteText(language, ru, uz, en);
  const [country, setCountry] = useState<CountryCode>("UZ");
  const [phone, setPhone] = useState("+998");
  const [code, setCode] = useState("");
  const [consent, setConsent] = useState(false);
  const [sent, setSent] = useState(false);
  const [retryAt, setRetryAt] = useState(0);
  const [now, setNow] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const seconds = Math.max(0, Math.ceil((retryAt - now) / 1000));
  const captcha = useAuthCaptcha(!sent || seconds === 0, sent ? "otp-resend" : "otp-send");
  const regionNames = new Intl.DisplayNames([language === "RU" ? "ru" : language === "UZ" ? "uz" : "en", "en"], { type: "region" });
  const countries = getCountries().sort((a, b) => a === b ? 0 : a === "UZ" ? -1 : b === "UZ" ? 1 : (regionNames.of(a) ?? a).localeCompare(regionNames.of(b) ?? b));

  function changeCountry(next: CountryCode) {
    const prefix = `+${getCountryCallingCode(country)}`;
    const rest = phone.startsWith(prefix) ? phone.slice(prefix.length) : phone.replace(/^\+\d+/, "");
    setCountry(next);
    setPhone(`+${getCountryCallingCode(next)}${rest}`);
    setError("");
  }

  function changePhone(value: string) {
    // A full number pasted after the default prefix should replace it.
    const lastPlus = value.lastIndexOf("+");
    const next = lastPlus > 0 ? value.slice(lastPlus) : value;
    if (next.startsWith("+")) {
      const formatter = new AsYouType();
      formatter.input(next);
      const detected = formatter.getCountry();
      if (detected && getCountryCallingCode(detected) !== getCountryCallingCode(country)) setCountry(detected);
    }
    setPhone(next);
    setError("");
  }

  useEffect(() => {
    if (!sent) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [sent]);

  async function sendCode(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (busy || !consent || (sent && seconds > 0)) return;
    const trimmed = phone.trim();
    const normalized = normalizeTelegramPhone(trimmed.startsWith("+") ? trimmed : `+${getCountryCallingCode(country)}${trimmed.replace(/\D/g, "")}`);
    if (!normalized) {
      setError(txt("Проверьте номер телефона.", "Telefon raqamini tekshiring.", "Check your phone number."));
      return;
    }
    const captchaOpts = captcha.take();
    if (captchaOpts === null) { captcha.reset(); setError(txt("Повторите проверку безопасности.", "Xavfsizlik tekshiruvini qaytaring.", "Retry security check.")); return; }
    setBusy(true); setError("");
    try {
      const { error: authError } = await supabase.auth.signInWithOtp({
        phone: normalized, options: { shouldCreateUser: true, channel: "sms", captchaToken: captchaOpts.captchaToken },
      });
      if (authError) throw authError;
      const time = Date.now();
      setPhone(normalized); setCode(""); setNow(time); setRetryAt(time + 60000); setSent(true);
    } catch {
      setError(txt("Не удалось отправить код. Проверьте номер и повторите позже.", "Kodni yuborib bo‘lmadi. Raqamni tekshirib, keyinroq urinib ko‘ring.", "Could not send the code. Check the number and try again later."));
    } finally { if (captcha.enabled) captcha.reset(); setBusy(false); }
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError("");
    try {
      const { data, error: authError } = await supabase.auth.verifyOtp({ phone, token: code, type: "sms" });
      if (authError || !data.user) throw authError ?? new Error("Missing user");
      await onAuthenticated(data.user);
    } catch {
      setError(txt("Код неверен или истёк. Попробуйте ещё раз.", "Kod noto‘g‘ri yoki muddati tugagan. Qayta urinib ko‘ring.", "The code is invalid or expired. Try again."));
    } finally { setBusy(false); }
  }

  return <section className="mt-6 space-y-4">
    {sent ? <form onSubmit={verifyCode} className="space-y-4">
      <p className="rounded-xl bg-[#fff7f9] p-4 text-sm">{txt("Введите код из Telegram для", "Telegram kodini kiriting", "Enter the Telegram code for")} <strong>{phone}</strong>.</p>
      <label className="block text-sm">{txt("Код подтверждения", "Tasdiqlash kodi", "Verification code")}
        <input className={inputClass} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{4,8}" minLength={4} maxLength={8} required value={code} onChange={event => setCode(event.target.value.replace(/\D/g, ""))} />
      </label>
      <button disabled={busy} className={buttonClass}>{txt("Подтвердить и войти", "Tasdiqlash va kirish", "Verify and sign in")}</button>
      {captcha.widget}
      <button type="button" disabled={busy || seconds > 0 || captcha.blocked} onClick={() => void sendCode()} className="text-sm text-[#781e38] disabled:opacity-60">{seconds > 0 ? `${txt("Повторить через", "Qayta yuborish", "Resend in")} ${seconds}s` : txt("Отправить снова", "Qayta yuborish", "Resend code")}</button>
      <button type="button" disabled={busy} onClick={() => { setSent(false); setCode(""); setError(""); }} className="block text-sm text-[#781e38]">{txt("Изменить номер", "Raqamni o‘zgartirish", "Change number")}</button>
    </form> : <form onSubmit={sendCode} className="space-y-4">
      <h2 className="text-lg font-semibold">{txt("Вход или регистрация", "Kirish yoki ro‘yxatdan o‘tish", "Sign in or register")}</h2>
      <p className="text-sm text-[#806b74]">{txt("Подтвердите номер кодом из Telegram. Если кабинет уже есть, откроется он. Для нового номера кабинет создастся автоматически.", "Raqamni Telegram kodi bilan tasdiqlang. Mavjud kabinet ochiladi yoki yangisi yaratiladi.", "Verify your number with a Telegram code to open your existing account or create a new one.")}</p>
      <label className="block text-sm">{txt("Страна", "Mamlakat", "Country")}
        <select className={inputClass} value={country} onChange={event => changeCountry(event.target.value as CountryCode)}>
          {countries.map(code => <option key={code} value={code}>{regionNames.of(code) ?? code} (+{getCountryCallingCode(code)})</option>)}
        </select>
      </label>
      <label className="block text-sm">{txt("Номер телефона", "Telefon raqami", "Phone number")}
        <input className={inputClass} type="tel" autoComplete="tel" placeholder={`+${getCountryCallingCode(country)}`} required value={phone} onChange={event => changePhone(event.target.value)} />
      </label>
      <label className="flex items-start gap-2 text-xs text-[#806b74]"><input type="checkbox" required checked={consent} onChange={event => setConsent(event.target.checked)} />
        {txt("Согласен получить код на этот номер в Telegram.", "Ushbu raqamga Telegram orqali kod olishga roziman.", "I agree to receive a code on this number via Telegram.")}
      </label>
      {captcha.widget}
      <button disabled={busy || captcha.blocked} className={buttonClass}>{busy ? txt("Отправляю…", "Yuborilmoqda…", "Sending…") : txt("Получить код в Telegram", "Telegram orqali kod olish", "Get code in Telegram")}</button>
    </form>}
    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
  </section>;
}
