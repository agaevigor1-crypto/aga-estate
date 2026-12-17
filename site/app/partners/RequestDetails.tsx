"use client";

import Link from "next/link";
import { useSiteLanguage } from "../components/SiteLanguage";
import { siteText } from "../lib/site-language";
import { partnerStatus, type PartnerRequest } from "./partner-data";

export default function RequestDetails({ request }: { request: PartnerRequest }) {
  const { language } = useSiteLanguage();
  const t = (ru: string, uz: string, en: string) => siteText(language, ru, uz, en);
  return <div className="space-y-2 break-words">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-semibold">{request.program === "joint_sale" ? t("Совместная продажа", "Birgalikdagi savdo", "Joint sale") : t("Подбор для клиента", "Mijoz uchun tanlov", "Client search")}</h3>
      <span className="rounded-full bg-[#f4e7ec] px-3 py-1 text-xs font-semibold text-[#781e38]">{partnerStatus(language, request.status)}</span>
    </div>
    <p className="text-xs text-[#806b74]">{new Date(request.created_at).toLocaleDateString(language === "RU" ? "ru-RU" : language === "UZ" ? "uz-UZ" : "en-GB", { timeZone: "Asia/Tashkent" })}</p>
    {request.program === "joint_sale" ? <>
      {request.property_id && <Link href={"/property/" + request.property_id} className="text-sm text-[#781e38] underline">{t("Открыть объект", "Obyektni ochish", "View property")} →</Link>}
      <p className="whitespace-pre-wrap text-sm">{request.details.terms}</p>
    </> : <>
      <p className="text-sm">{request.details.district} · {request.details.budget} {request.details.currency}</p>
      <p className="whitespace-pre-wrap text-sm">{request.details.requirements}</p>
    </>}
    {request.response && <p className="rounded-lg bg-[#f7f3f4] p-3 text-sm"><strong>{t("Ответ команды", "Jamoa javobi", "Team response")}</strong><br />{request.response}</p>}
  </div>;
}
