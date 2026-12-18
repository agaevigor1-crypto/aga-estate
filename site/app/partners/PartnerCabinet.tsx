"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import TelegramAuth from "../account/TelegramAuth";
import { useSiteLanguage } from "../components/SiteLanguage";
import { siteText } from "../lib/site-language";
import { supabase } from "../lib/supabase";
import { partnerError, partnerStatus, type PartnerProfile, type PartnerRequest, type PropertyOption } from "./partner-data";
import RequestDetails from "./RequestDetails";

const input = "mt-1 w-full rounded-xl border border-[#e1d4da] bg-white px-3 py-2.5 text-[#28171e] outline-none focus:border-[#781e38]";
const button = "rounded-full bg-[#781e38] px-5 py-2.5 font-semibold text-white hover:bg-[#602037] disabled:opacity-50";
const card = "rounded-2xl border border-[#e5d7dd] bg-white p-5 shadow-sm md:p-6";

function PartnerLogin() {
  const { language } = useSiteLanguage();
  const t = (ru: string, uz: string, en: string) => siteText(language, ru, uz, en);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [telegram, setTelegram] = useState(false);
  const [channel, setChannel] = useState<"telegram" | "email">("email");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
    if (!base || process.env.NEXT_PUBLIC_TELEGRAM_AUTH_DISABLED === "true") return;
    const controller = new AbortController();
    void fetch(base + "/functions/v1/telegram-sms-hook", { signal: controller.signal, cache: "no-store" })
      .then(async result => {
        if (result.ok && (await result.json()).ready === true) {
          setTelegram(true); setChannel("telegram");
        }
      }).catch(() => {});
    return () => controller.abort();
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setMessage("");
    try {
      const result = mode === "signup"
        ? await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: window.location.origin + "/partners/cabinet" } })
        : await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (result.error) { setMessage(t("Проверьте данные входа или попробуйте позже.", "Kirish ma’lumotlarini tekshiring yoki keyinroq urinib ko‘ring.", "Check your sign-in details or try again later.")); return; }
      if (mode === "signup" && !result.data.session) setMessage(t("Подтвердите email по ссылке из письма.", "Xatdagi havola orqali emailingizni tasdiqlang.", "Confirm your email using the link in the message."));
    } catch {
      setMessage(t("Не удалось войти. Попробуйте позже.", "Kirish imkonsiz. Keyinroq urinib ko‘ring.", "Could not sign in. Try again later."));
    } finally { setBusy(false); }
  }
  return <section className={card}>
    <h2 className="text-xl font-semibold">{t("Вход в кабинет", "Kabinetga kirish", "Sign in to your account")}</h2>
    {telegram && <div className="my-4 flex gap-3 text-sm">
      <button type="button" onClick={() => setChannel("telegram")} className={channel === "telegram" ? button : "rounded-full border px-4 py-2"}>Telegram</button>
      <button type="button" onClick={() => setChannel("email")} className={channel === "email" ? button : "rounded-full border px-4 py-2"}>Email</button>
    </div>}
    {telegram && channel === "telegram" ? <TelegramAuth onAuthenticated={async () => { /* Auth listener opens the cabinet. */ }} /> :
      <form onSubmit={submit} className="mt-4 space-y-3">
        <label className="block text-sm">Email<input className={input} type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
        <label className="block text-sm">{t("Пароль", "Parol", "Password")}<input className={input} type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} minLength={8} required value={password} onChange={e => setPassword(e.target.value)} /></label>
        <button disabled={busy} className={button}>{mode === "signup" ? t("Создать кабинет", "Kabinet yaratish", "Create account") : t("Войти", "Kirish", "Sign in")}</button>
        <button type="button" className="ml-3 text-sm text-[#781e38] underline" onClick={() => { setMode(mode === "login" ? "signup" : "login"); setMessage(""); }}>
          {mode === "login" ? t("Регистрация", "Ro‘yxatdan o‘tish", "Register") : t("Уже есть аккаунт", "Hisobim bor", "I have an account")}
        </button>
        <p><Link href="/account" className="text-sm text-[#781e38] underline">{t("Восстановить пароль", "Parolni tiklash", "Reset password")}</Link></p>
      </form>}
    {message && <p role="status" className="mt-3 text-sm text-[#781e38]">{message}</p>}
  </section>;
}

export default function PartnerCabinet({ properties }: { properties: PropertyOption[] }) {
  const { language } = useSiteLanguage();
  const t = (ru: string, uz: string, en: string) => siteText(language, ru, uz, en);
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState<PartnerProfile | null>(null);
  const [requests, setRequests] = useState<PartnerRequest[]>([]);
  const [canManage, setCanManage] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [kind, setKind] = useState<"agent" | "agency">("agent");
  const [name, setName] = useState("");
  const [agency, setAgency] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [program, setProgram] = useState<"joint_sale" | "client_search">("joint_sale");
  const [propertyId, setPropertyId] = useState("");
  const [terms, setTerms] = useState("");
  const [district, setDistrict] = useState("");
  const [budget, setBudget] = useState("");
  const [currency, setCurrency] = useState<"USD" | "UZS">("USD");
  const [requirements, setRequirements] = useState("");

  useEffect(() => {
    let active = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (active) { setUser(data.user); setChecking(false); }
    }).catch(() => { if (active) setChecking(false); });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) { setUser(session?.user ?? null); setChecking(false); }
    });
    return () => { active = false; data.subscription.unsubscribe(); };
  }, []);

  const load = useCallback(async (userId: string) => {
    const [p, r, m] = await Promise.all([
      supabase.from("partner_profiles").select("*").eq("user_id", userId).maybeSingle(),
      supabase.from("partner_requests").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(200),
      supabase.rpc("partner_can_manage"),
    ]);
    if (p.error || r.error || m.error) {
      setError(partnerError(p.error || r.error || m.error, language)); return;
    }
    setProfile(p.data as PartnerProfile | null);
    setRequests((r.data ?? []) as PartnerRequest[]);
    setCanManage(m.data === true);
    setError("");
  }, [language]);

  useEffect(() => {
    let active = true;
    setProfile(null); setRequests([]); setCanManage(false); setEditing(false); setError("");
    if (!user?.id) { setLoading(false); return; }
    setLoading(true);
    void load(user.id).catch(() => { if (active) setError(partnerError(null, language)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user?.id, load, language]);

  async function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !consent || busy) return;
    setBusy(true); setError("");
    try {
      const { error: failure } = await supabase.rpc("partner_apply", {
        partner_kind: kind, partner_name: name, agency, contact_phone: phone,
      });
      if (failure) { setError(partnerError(failure, language)); return; }
      setEditing(false); setConsent(false); await load(user.id);
    } catch { setError(partnerError(null, language)); }
    finally { setBusy(false); }
  }

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || busy) return;
    setBusy(true); setError("");
    try {
      const { error: failure } = await supabase.rpc("partner_submit", {
        program_type: program, listing_id: program === "joint_sale" ? propertyId : null,
        input_details: program === "joint_sale" ? { terms } : { district, budget, currency, requirements },
      });
      if (failure) { setError(partnerError(failure, language)); return; }
      setTerms(""); setPropertyId(""); setDistrict(""); setBudget(""); setRequirements("");
      await load(user.id);
    } catch { setError(partnerError(null, language)); }
    finally { setBusy(false); }
  }

  function editProfile() {
    if (profile) {
      setKind(profile.kind); setName(profile.display_name); setAgency(profile.agency_name); setPhone(profile.phone);
    }
    setConsent(false); setEditing(true);
  }

  return <main className="min-h-screen bg-[#f7f3f4] px-5 py-10 text-[#28171e]">
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href="/partners" className="text-sm text-[#781e38] underline">← {t("Партнёрские программы", "Hamkorlik dasturlari", "Partner programs")}</Link>
      <h1 className="text-3xl font-bold">{t("Кабинет партнёра", "Hamkor kabineti", "Partner dashboard")}</h1>
      {checking ? <p>{t("Загрузка…", "Yuklanmoqda…", "Loading…")}</p> : !user ? <PartnerLogin /> : <>
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <span>{user.email || user.phone}</span>
          <button type="button" onClick={() => void supabase.auth.signOut()} className="text-[#781e38] underline">{t("Выйти", "Chiqish", "Sign out")}</button>
        </div>
        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        {loading ? <p>{t("Загрузка профиля…", "Profil yuklanmoqda…", "Loading profile…")}</p> : <>
          {canManage && <Link href="/partners/manage" className="inline-block text-[#781e38] underline">{t("Управление партнёрами", "Hamkorlarni boshqarish", "Manage partners")} →</Link>}
          {(!profile || editing) ? <form onSubmit={apply} className={card + " space-y-4"}>
            <h2 className="text-xl font-semibold">{t("Партнёрский профиль", "Hamkor profili", "Partner profile")}</h2>
            <label className="block text-sm">{t("Тип партнёра", "Hamkor turi", "Partner type")}
              <select className={input} value={kind} onChange={e => setKind(e.target.value as "agent" | "agency")}>
                <option value="agent">{t("Риэлтор", "Rieltor", "Agent")}</option>
                <option value="agency">{t("Агентство", "Agentlik", "Agency")}</option>
              </select>
            </label>
            <label className="block text-sm">{t("Имя представителя", "Vakil ismi", "Contact name")}<input className={input} required minLength={2} maxLength={120} value={name} onChange={e => setName(e.target.value)} /></label>
            <label className="block text-sm">{t("Название агентства", "Agentlik nomi", "Agency name")}<input className={input} required={kind === "agency"} minLength={kind === "agency" ? 2 : undefined} maxLength={160} value={agency} onChange={e => setAgency(e.target.value)} /></label>
            <label className="block text-sm">{t("Телефон для связи", "Aloqa telefoni", "Contact phone")}<input className={input} type="tel" placeholder="+998…" required maxLength={24} value={phone} onChange={e => setPhone(e.target.value)} /></label>
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" required checked={consent} onChange={e => setConsent(e.target.checked)} />{t("Разрешаю команде A.G.A. Estate связаться со мной по указанному номеру для проверки профиля.", "A.G.A. Estate jamoasiga profilni tekshirish uchun ko‘rsatilgan raqam orqali bog‘lanishga roziman.", "I agree that A.G.A. Estate may contact me at this number to review my profile.")}</label>
            <button className={button} disabled={busy}>{t("Отправить на проверку", "Tekshiruvga yuborish", "Submit for review")}</button>
            {editing && <button type="button" className="ml-3 text-sm underline" onClick={() => setEditing(false)}>{t("Отмена", "Bekor qilish", "Cancel")}</button>}
          </form> : <section className={card}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-semibold">{profile.display_name}</h2>
              <span className="rounded-full bg-[#f4e7ec] px-3 py-1 text-sm text-[#781e38]">{partnerStatus(language, profile.status)}</span>
            </div>
            {profile.agency_name && <p className="mt-2 text-sm">{profile.agency_name}</p>}
            {profile.review_note && <p className="mt-2 text-sm">{profile.review_note}</p>}
            {profile.status !== "approved" && <button type="button" className="mt-3 text-sm text-[#781e38] underline" onClick={editProfile}>{t("Изменить профиль", "Profilni tahrirlash", "Edit profile")}</button>}
          </section>}
          {profile?.status === "approved" && !editing && <>
            <form onSubmit={submitRequest} className={card + " space-y-4"}>
              <h2 className="text-xl font-semibold">{t("Новая заявка", "Yangi so‘rov", "New request")}</h2>
              <label className="block text-sm">{t("Программа", "Dastur", "Program")}
                <select className={input} value={program} onChange={e => setProgram(e.target.value as "joint_sale" | "client_search")}>
                  <option value="joint_sale">{t("Совместная продажа", "Birgalikdagi savdo", "Joint sale")}</option>
                  <option value="client_search">{t("Подбор для клиента", "Mijoz uchun tanlov", "Client search")}</option>
                </select>
              </label>
              {program === "joint_sale" ? <>
                <label className="block text-sm">{t("Объект из каталога", "Katalogdagi obyekt", "Catalog property")}
                  <select className={input} required value={propertyId} onChange={e => setPropertyId(e.target.value)}>
                    <option value="">{t("Выберите объект", "Obyektni tanlang", "Select a property")}</option>
                    {properties.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
                  </select>
                </label>
                {!properties.length && <p className="text-sm text-[#806b74]">{t("Нет доступных объектов для продажи.", "Sotuvdagi obyektlar mavjud emas.", "No sale properties are available.")}</p>}
                <label className="block text-sm">{t("Предложение и условия", "Taklif va shartlar", "Proposal and terms")}
                  <textarea className={input} required minLength={10} maxLength={2000} rows={4} value={terms} onChange={e => setTerms(e.target.value)} />
                </label>
              </> : <>
                <label className="block text-sm">{t("Район", "Tuman", "District")}<input className={input} required minLength={2} maxLength={120} value={district} onChange={e => setDistrict(e.target.value)} /></label>
                <div className="grid grid-cols-[1fr_100px] gap-3">
                  <label className="block text-sm">{t("Бюджет", "Byudjet", "Budget")}<input className={input} inputMode="decimal" required pattern="[0-9]{1,12}([.][0-9]{1,2})?" value={budget} onChange={e => setBudget(e.target.value)} /></label>
                  <label className="block text-sm">{t("Валюта", "Valyuta", "Currency")}<select className={input} value={currency} onChange={e => setCurrency(e.target.value as "USD" | "UZS")}><option>USD</option><option>UZS</option></select></label>
                </div>
                <label className="block text-sm">{t("Пожелания к объекту", "Obyektga talablar", "Property requirements")}
                  <textarea className={input} required minLength={10} maxLength={2000} rows={4} value={requirements} onChange={e => setRequirements(e.target.value)} />
                </label>
                <p className="text-xs text-[#806b74]">{t("Не указывайте имя, телефон и другие данные клиента.", "Mijozning ismi, telefoni va boshqa shaxsiy ma’lumotlarini kiritmang.", "Do not include the client's name, phone or other personal data.")}</p>
              </>}
              <button className={button} disabled={busy || (program === "joint_sale" && !properties.length)}>{t("Отправить заявку", "So‘rov yuborish", "Submit request")}</button>
            </form>
            <section className={card + " space-y-4"}>
              <h2 className="text-xl font-semibold">{t("Мои заявки", "So‘rovlarim", "My requests")}</h2>
              {!requests.length && <p className="text-sm text-[#806b74]">{t("Заявок пока нет.", "Hozircha so‘rovlar yo‘q.", "No requests yet.")}</p>}
              {requests.map(r => <article key={r.id} className="border-t border-[#e5d7dd] pt-4"><RequestDetails request={r} /></article>)}
            </section>
          </>}
        </>}
      </>}
    </div>
  </main>;
}
