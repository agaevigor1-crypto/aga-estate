"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useSiteLanguage } from "../components/SiteLanguage";
import { siteText } from "../lib/site-language";
import { supabase } from "../lib/supabase";
import { partnerError, partnerStatus, type PartnerProfile, type PartnerRequest } from "./partner-data";
import RequestDetails from "./RequestDetails";

type ManagedRequest = PartnerRequest & { partner_profiles: Pick<PartnerProfile, "display_name" | "agency_name" | "phone" | "kind"> | null };
const input = "mt-2 w-full rounded-xl border border-[#e1d4da] bg-white px-3 py-2";
const button = "rounded-full bg-[#781e38] px-4 py-2 font-semibold text-white disabled:opacity-50";
const card = "rounded-2xl border border-[#e5d7dd] bg-white p-5 shadow-sm";

function ProfileReview({ profile, onDone }: { profile: PartnerProfile; onDone: () => Promise<void> }) {
  const { language } = useSiteLanguage();
  const t = (ru: string, uz: string, en: string) => siteText(language, ru, uz, en);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function decide(decision: "approved" | "rejected") {
    if (busy) return;
    if (decision === "rejected" && note.trim().length < 4) {
      setError(t("Укажите причину отказа.", "Rad etish sababini kiriting.", "Enter a reason for rejection.")); return;
    }
    setBusy(true); setError("");
    try {
      const { error: failure } = await supabase.rpc("partner_review_profile", { partner_id: profile.user_id, decision, note });
      if (failure) { setError(partnerError(failure, language)); return; }
      await onDone();
    } catch { setError(partnerError(null, language)); } finally { setBusy(false); }
  }
  return <article className={card}>
    <h3 className="font-semibold">{profile.display_name} · {profile.kind === "agency" ? t("Агентство", "Agentlik", "Agency") : t("Риэлтор", "Rieltor", "Agent")}</h3>
    {profile.agency_name && <p>{profile.agency_name}</p>}
    <a href={"tel:" + profile.phone} className="text-[#781e38] underline">{profile.phone}</a>
    <label className="mt-3 block text-sm">{t("Комментарий партнёру", "Hamkorga izoh", "Note to partner")}<textarea className={input} maxLength={1000} value={note} onChange={e => setNote(e.target.value)} rows={2} /></label>
    <div className="mt-3 flex flex-wrap gap-3">
      <button disabled={busy} onClick={() => void decide("approved")} className={button}>{t("Подтвердить", "Tasdiqlash", "Approve")}</button>
      <button disabled={busy} onClick={() => void decide("rejected")} className="rounded-full border border-[#781e38] px-4 py-2 text-[#781e38]">{t("Отклонить", "Rad etish", "Reject")}</button>
    </div>
    {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
  </article>;
}

function RequestReview({ request, onDone }: { request: ManagedRequest; onDone: () => Promise<void> }) {
  const { language } = useSiteLanguage();
  const t = (ru: string, uz: string, en: string) => siteText(language, ru, uz, en);
  const [status, setStatus] = useState<"review" | "accepted" | "closed" | "rejected">(request.status === "new" ? "review" : request.status === "closed" || request.status === "rejected" ? "review" : request.status);
  const [note, setNote] = useState(request.response);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError("");
    try {
      const { error: failure } = await supabase.rpc("partner_update_request", { request_id: request.id, next_status: status, note });
      if (failure) { setError(partnerError(failure, language)); return; }
      await onDone();
    } catch { setError(partnerError(null, language)); } finally { setBusy(false); }
  }
  return <article className={card + " space-y-4"}>
    <div className="rounded-xl bg-[#f7f3f4] p-3 text-sm">
      <strong>{request.partner_profiles?.display_name ?? "—"}</strong>
      {request.partner_profiles?.agency_name && <span> · {request.partner_profiles.agency_name}</span>}
      {request.partner_profiles?.phone && <p><a className="text-[#781e38] underline" href={"tel:" + request.partner_profiles.phone}>{request.partner_profiles.phone}</a></p>}
    </div>
    <RequestDetails request={request} />
    {(request.status === "new" || request.status === "review" || request.status === "accepted") && <form onSubmit={save}>
      <label className="block text-sm">{t("Статус", "Holat", "Status")}
        <select className={input} value={status} onChange={e => setStatus(e.target.value as typeof status)}>
          {(["review", "accepted", "closed", "rejected"] as const).map(s => <option key={s} value={s}>{partnerStatus(language, s)}</option>)}
        </select>
      </label>
      <label className="mt-3 block text-sm">{t("Ответ партнёру", "Hamkorga javob", "Response to partner")}
        <textarea className={input} required minLength={4} maxLength={1000} rows={3} value={note} onChange={e => setNote(e.target.value)} />
      </label>
      <button className={button + " mt-3"} disabled={busy}>{t("Сохранить", "Saqlash", "Save")}</button>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    </form>}
  </article>;
}

export default function PartnerManagement() {
  const { language } = useSiteLanguage();
  const t = (ru: string, uz: string, en: string) => siteText(language, ru, uz, en);
  const [access, setAccess] = useState<"loading" | "allowed" | "denied">("loading");
  const [profiles, setProfiles] = useState<PartnerProfile[]>([]);
  const [requests, setRequests] = useState<ManagedRequest[]>([]);
  const [error, setError] = useState("");
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [p, r] = await Promise.all([
        supabase.from("partner_profiles").select("*").eq("status", "pending").order("created_at").limit(200),
        supabase.from("partner_requests").select("*,partner_profiles(display_name,agency_name,phone,kind)").order("created_at", { ascending: false }).range(0, (page + 1) * 50),
      ]);
      if (p.error || r.error) { setError(partnerError(p.error || r.error, language)); return; }
      setProfiles((p.data ?? []) as PartnerProfile[]);
      const rows = (r.data ?? []) as unknown as ManagedRequest[];
      setHasMore(rows.length > (page + 1) * 50);
      setRequests(rows.slice(0, (page + 1) * 50)); setError("");
    } catch { setError(partnerError(null, language)); } finally { setLoading(false); }
  }, [language, page]);
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) { if (active) setAccess("denied"); return; }
        const { data, error: failure } = await supabase.rpc("partner_can_manage");
        if (active) { setAccess(!failure && data === true ? "allowed" : "denied"); if (failure) setError(partnerError(failure, language)); }
      } catch { if (active) { setAccess("denied"); setError(partnerError(null, language)); } }
    })();
    return () => { active = false; };
  }, [language]);
  useEffect(() => { if (access === "allowed") void load(); }, [access, load]);
  return <main className="min-h-screen bg-[#f7f3f4] px-5 py-10 text-[#28171e]">
    <div className="mx-auto max-w-4xl space-y-5">
      <Link href="/partners/cabinet" className="text-sm text-[#781e38] underline">← {t("Кабинет партнёра", "Hamkor kabineti", "Partner dashboard")}</Link>
      <h1 className="text-3xl font-bold">{t("Управление партнёрами", "Hamkorlarni boshqarish", "Manage partners")}</h1>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-800">{error}</p>}
      {access === "loading" && <p>{t("Проверяю доступ…", "Kirish tekshirilmoqda…", "Checking access…")}</p>}
      {access === "denied" && <p>{t("Раздел доступен модераторам A.G.A. Estate. Войдите с соответствующим аккаунтом.", "Bo‘lim A.G.A. Estate moderatorlari uchun. Tegishli hisob bilan kiring.", "This section is available to A.G.A. Estate moderators. Sign in with an authorized account.")}</p>}
      {access === "allowed" && <>
        <h2 className="text-xl font-semibold">{t("Профили на проверке", "Tekshiruvdagi profillar", "Profiles awaiting review")}</h2>
        {!profiles.length && !loading && <p>{t("Новых профилей нет.", "Yangi profillar yo‘q.", "No pending profiles.")}</p>}
        {profiles.map(p => <ProfileReview key={p.user_id} profile={p} onDone={load} />)}
        <h2 className="pt-4 text-xl font-semibold">{t("Заявки партнёров", "Hamkor so‘rovlari", "Partner requests")}</h2>
        {!requests.length && !loading && <p>{t("Заявок пока нет.", "Hozircha so‘rovlar yo‘q.", "No requests yet.")}</p>}
        {requests.map(r => <RequestReview key={r.id + r.status + r.response} request={r} onDone={load} />)}
        {hasMore && <button className={button} disabled={loading} onClick={() => setPage(p => p + 1)}>{t("Показать ещё", "Yana ko‘rsatish", "Load more")}</button>}
      </>}
    </div>
  </main>;
}
