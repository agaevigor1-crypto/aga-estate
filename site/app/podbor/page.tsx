import type { Metadata } from "next";
import RequestForm from "./RequestForm";

export const metadata: Metadata = { title: "Подбор квартиры и обращения" };

export default async function RequestsPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  return <RequestForm
    initialKind={params.type === "suggestion" || params.type === "complaint" ? params.type : "selection"}
    source={params.utm_source === "instagram" || params.utm_source === "telegram" ? params.utm_source : "site"}
    campaign={typeof params.utm_campaign === "string" ? params.utm_campaign.slice(0, 100) : ""}
    propertyId={typeof params.property === "string" && /^[a-f\d-]{36}$/i.test(params.property) ? params.property : ""}
  />;
}
