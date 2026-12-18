import type { SiteLanguage } from "../components/SiteLanguage";
import { siteText } from "../lib/site-language";

export type PartnerProfile = {
  user_id: string;
  kind: "agent" | "agency";
  display_name: string;
  agency_name: string;
  phone: string;
  status: "pending" | "approved" | "rejected";
  review_note: string;
};

export type PartnerRequest = {
  id: string;
  user_id: string;
  program: "joint_sale" | "client_search";
  property_id: string | null;
  details: { terms?: string; district?: string; budget?: string; currency?: string; requirements?: string };
  status: "new" | "review" | "accepted" | "closed" | "rejected";
  response: string;
  created_at: string;
};

export type PropertyOption = { id: string; title: string };

export function partnerStatus(language: SiteLanguage, status: PartnerProfile["status"] | PartnerRequest["status"]) {
  const labels = {
    pending: ["На проверке", "Tekshiruvda", "Pending review"],
    approved: ["Подтверждён", "Tasdiqlangan", "Approved"],
    rejected: ["Отклонено", "Rad etildi", "Rejected"],
    new: ["Новая", "Yangi", "New"],
    review: ["На рассмотрении", "Ko‘rib chiqilmoqda", "In review"],
    accepted: ["Принята", "Qabul qilindi", "Accepted"],
    closed: ["Закрыта", "Yopildi", "Closed"],
  } as const;
  const [ru, uz, en] = labels[status];
  return siteText(language, ru, uz, en);
}

export function partnerError(error: { code?: string; message?: string } | null, language: SiteLanguage) {
  if (error?.code === "P0001" && error.message) return error.message;
  return siteText(language, "Не удалось загрузить или сохранить данные. Проверьте подключение и настройку базы.", "Ma’lumotlarni yuklash yoki saqlash imkonsiz. Ulanish va bazani tekshiring.", "Could not load or save data. Check the connection and database setup.");
}
