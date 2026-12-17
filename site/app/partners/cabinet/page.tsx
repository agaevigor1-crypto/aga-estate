import type { Metadata } from "next";
import { getPublishedProperties } from "../../lib/public-properties";
import PartnerCabinet from "../PartnerCabinet";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Кабинет партнёра", robots: { index: false, follow: false } };

export default async function PartnerCabinetPage() {
  const properties = await getPublishedProperties();
  const saleProperties = properties
    .filter(property => property.dealType === "sale" && (property.propertyType === "apartment" || property.propertyType === "newbuild"))
    .map(({ id, title }) => ({ id, title }));
  return <PartnerCabinet properties={saleProperties} />;
}
