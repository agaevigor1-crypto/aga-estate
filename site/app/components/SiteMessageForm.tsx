"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { supabase } from "../lib/supabase";
import { siteText } from "../lib/site-language";
import { normalizeTelegramPhone } from "../lib/telegram-phone";
import { useSiteLanguage } from "./SiteLanguage";

type State = "idle" | "sending" | "sent" | "phone" | "limit" | "error";

const field = "mt-1 w-full rounded-xl border border-[#eadde1] bg-white px-4 py-3 text-base text-[#30232a] focus:border-[#781e38] focus:outline-none";

export default function SiteMessageForm({ kind }: { kind: "job" | "suggestion" }) {
  const { language } = useSiteLanguage();
  const [state, setState] = useState<State>("idle");
  const job = kind === "job";
  const t = (ru: string, uz: string, en: string) => siteText(language, ru, uz, en);

  // Пункты анкеты идут в тексте сообщения: базу и бота менять не нужно.
  function jobBody(data: FormData) {
    const value = (name: string) => String(data.get(name) ?? "").trim();
    return [["Должность", "position"], ["Опыт работы", "experience"], ["Возраст", "age"], ["Пол", "gender"], ["О себе", "body"]]
      .filter(([, name]) => value(name))
      .map(([label, name]) => `${label}: ${value(name)}`)
      .join("\n")
      .slice(0, 1000);
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    // Скрытое поле заполняют только роботы.
    if (data.get("website")) return setState("sent");
    const rawPhone = String(data.get("phone") ?? "").trim();
    const phone = rawPhone ? normalizeTelegramPhone(rawPhone) : "";
    if (phone === null) return setState("phone");
    setState("sending");
    const { error } = await supabase.rpc("submit_site_message", {
      message_kind: kind,
      sender_name: String(data.get("name") ?? ""),
      sender_phone: phone,
      message_body: job ? jobBody(data) : String(data.get("body") ?? ""),
    });
    setState(!error ? "sent" : error.message.includes("message_rate_limit") ? "limit" : "error");
  }

  if (state === "sent") {
    return (
      <p role="status" className="rounded-2xl border border-green-200 bg-green-50 p-5 text-lg font-semibold text-green-800">
        {job ? t("Анкета отправлена. Мы вам позвоним.", "Anketa yuborildi. Sizga qo‘ng‘iroq qilamiz.", "Application sent. We will call you.")
             : t("Спасибо, предложение отправлено.", "Rahmat, taklifingiz yuborildi.", "Thank you, your suggestion was sent.")}
      </p>
    );
  }

  return (
    <form onSubmit={send} className="space-y-4 rounded-2xl border border-[#eadde1] bg-white p-5 shadow-sm">
      <label className="block text-sm font-medium">
        {job ? t("Имя", "Ismingiz", "Name") : t("Имя (необязательно)", "Ismingiz (ixtiyoriy)", "Name (optional)")}
        <input name="name" required={job} minLength={job ? 2 : undefined} maxLength={80} autoComplete="name" className={field} />
      </label>
      <label className="block text-sm font-medium">
        {job ? t("Номер телефона", "Telefon raqami", "Phone number") : t("Номер телефона (необязательно)", "Telefon raqami (ixtiyoriy)", "Phone number (optional)")}
        <input name="phone" type="tel" inputMode="tel" required={job} autoComplete="tel" placeholder="+998 90 123 45 67" className={field} />
      </label>
      {job && (
        <>
          <label className="block text-sm font-medium">
            {t("Какую должность рассматриваете", "Qaysi lavozimni ko‘rib chiqyapsiz", "Position you are interested in")}
            <input name="position" maxLength={80} placeholder={t("Например: риэлтор", "Masalan: rieltor", "For example: realtor")} className={field} />
          </label>
          <label className="block text-sm font-medium">
            {t("Опыт работы", "Ish tajribasi", "Work experience")}
            <input name="experience" maxLength={120} placeholder={t("Например: 2 года в продажах", "Masalan: savdoda 2 yil", "For example: 2 years in sales")} className={field} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm font-medium">
              {t("Возраст", "Yoshingiz", "Age")}
              <input name="age" type="number" inputMode="numeric" min={18} max={80} className={field} />
            </label>
            <label className="block text-sm font-medium">
              {t("Пол", "Jinsi", "Gender")}
              <select name="gender" defaultValue="" className={field}>
                <option value="">—</option>
                <option value="мужской">{t("Мужской", "Erkak", "Male")}</option>
                <option value="женский">{t("Женский", "Ayol", "Female")}</option>
              </select>
            </label>
          </div>
        </>
      )}
      <label className="block text-sm font-medium">
        {job ? t("О себе (необязательно)", "O‘zingiz haqingizda (ixtiyoriy)", "About you (optional)")
             : t("Ваше предложение", "Taklifingiz", "Your suggestion")}
        <textarea name="body" required={!job} minLength={job ? undefined : 3} maxLength={job ? 600 : 1000} rows={4} className={field} />
      </label>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <button type="submit" disabled={state === "sending"} className="w-full rounded-full bg-[#781e38] px-5 py-3 text-base font-semibold text-white disabled:opacity-60">
        {state === "sending" ? t("Отправляем…", "Yuborilmoqda…", "Sending…") : t("Отправить", "Yuborish", "Send")}
      </button>
      <p role="alert" className="text-sm font-semibold text-[#d3222a]">
        {state === "phone" && t("Проверьте номер телефона.", "Telefon raqamini tekshiring.", "Please check the phone number.")}
        {state === "limit" && t("Слишком много отправок. Позвоните нам или попробуйте позже.", "Juda ko‘p yuborildi. Qo‘ng‘iroq qiling yoki keyinroq urinib ko‘ring.", "Too many submissions. Call us or try later.")}
        {state === "error" && t("Не отправилось. Позвоните нам по номеру выше.", "Yuborilmadi. Yuqoridagi raqamga qo‘ng‘iroq qiling.", "Not sent. Please call the number above.")}
      </p>
      <p className="text-xs text-[#806b74]">
        {t("Отправляя форму, вы разрешаете нам связаться с вами.", "Shaklni yuborib, siz bilan bog‘lanishimizga rozilik bildirasiz.", "By sending this form you allow us to contact you.")}{" "}
        <Link href="/privacy" className="underline">{t("Политика конфиденциальности", "Maxfiylik siyosati", "Privacy policy")}</Link>
      </p>
    </form>
  );
}
