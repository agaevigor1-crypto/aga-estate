"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { useSiteLanguage } from "../components/SiteLanguage";
import { siteText } from "../lib/site-language";
import { supabase } from "../lib/supabase";
import { normalizeTelegramPhone } from "../lib/telegram-phone";

const inputClass = "mt-1 w-full rounded-xl border border-[#e5d9de] bg-white px-4 py-3 text-sm outline-none focus:border-[#781e38]";
const buttonClass = "w-full rounded-xl bg-[#781e38] px-5 py-3 font-semibold text-white disabled:opacity-60";

export default function TelegramAuth({ onAuthenticated }: { onAuthenticated: (user: User) => Promise<void> }) {
  const { language } = useSiteLanguage();
  const txt = (ru: string, uz: string, en: string) => siteText(language, ru, uz, en);
  const [signup, setSignup] = useState(false);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [consent, setConsent] = useState(false);
  const [sent, setSent] = useState(false);
  const [retryAt, setRetryAt] = useState(0);
  const [now, setNow] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const seconds = Math.max(0, Math.ceil((retryAt - now) / 1000));

  useEffect(() => {
    if (!sent) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [sent]);

  async function sendCode(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (busy || !consent || (sent && seconds > 0)) return;
    const normalized = normalizeTelegramPhone(phone);
    if (!normalized) {
      setError(txt("Проверьте номер телефона.", "Telefon raqamini tekshiring.", "Check your phone number."));
      return;
    }
    setBusy(true); setError("");
    try {
      const { error: authError } = await supabase.auth.signInWithOtp({
        phone: normalized, options: { shouldCreateUser: signup, channel: "sms" },
      });
      if (authError) throw authError;
      const time = Date.now();
      setPhone(normalized); setCode(""); setNow(time); setRetryAt(time + 60000); setSent(true);
    } catch {
      setError(txt("Не удалось отправить код. Проверьте номер и повторите позже.", "Kodni yuborib bo‘lmadi. Raqamni tekshirib, keyinroq urinib ko‘ring.", "Could not send the code. Check the number and try again later."));
    } finally { setBusy(false); }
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
      <button type="button" disabled={busy || seconds > 0} onClick={() => void sendCode()} className="text-sm text-[#781e38] disabled:opacity-60">{seconds > 0 ? `${txt("Повторить через", "Qayta yuborish", "Resend in")} ${seconds}s` : txt("Отправить снова", "Qayta yuborish", "Resend code")}</button>
      <button type="button" disabled={busy} onClick={() => { setSent(false); setCode(""); setError(""); }} className="block text-sm text-[#781e38]">{txt("Изменить номер", "Raqamni o‘zgartirish", "Change number")}</button>
    </form> : <form onSubmit={sendCode} className="space-y-4">
      <h2 className="text-lg font-semibold">{signup ? txt("Создать кабинет", "Kabinet yaratish", "Create an account") : txt("Вход по коду", "Kod orqali kirish", "Sign in with a code")}</h2>
      <label className="block text-sm">{txt("Номер телефона", "Telefon raqami", "Phone number")}
        <input className={inputClass} type="tel" autoComplete="tel" placeholder="+998 90 123 45 67" required value={phone} onChange={event => setPhone(event.target.value)} />
      </label>
      <label className="flex items-start gap-2 text-xs text-[#806b74]"><input type="checkbox" required checked={consent} onChange={event => setConsent(event.target.checked)} />
        {txt("Согласен получить код на этот номер в Telegram.", "Ushbu raqamga Telegram orqali kod olishga roziman.", "I agree to receive a code on this number via Telegram.")}
      </label>
      <button disabled={busy} className={buttonClass}>{busy ? txt("Отправляю…", "Yuborilmoqda…", "Sending…") : txt("Получить код в Telegram", "Telegram orqali kod olish", "Get code in Telegram")}</button>
      <button type="button" disabled={busy} onClick={() => { setSignup(!signup); setError(""); }} className="text-sm text-[#781e38]">{signup ? txt("Уже есть кабинет? Войти", "Kabinet bormi? Kirish", "Already have an account? Sign in") : txt("Создать аккаунт", "Kabinet yaratish", "Create an account")}</button>
    </form>}
    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
  </section>;
}
