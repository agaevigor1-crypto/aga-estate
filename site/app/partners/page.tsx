import type { Metadata } from "next";
import PartnerPrograms from "./PartnerPrograms";

export const metadata: Metadata = {
  title: "Партнёрские программы для риэлторов и агентств",
  description: "Совместные продажи квартир и подбор недвижимости для клиентов с A.G.A. Estate в Ташкенте.",
  alternates: { canonical: "/partners" },
};

export default function PartnersPage() {
  return <PartnerPrograms />;
}
