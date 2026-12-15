import type { Metadata } from "next";
import SiteHeader from "../components/SiteHeader";
import OffersClient from "./OffersClient";

export const metadata: Metadata = {
  title: "Специальные предложения на квартиры в Ташкенте",
  description: "Подборка скидок и вариантов рассрочки на квартиры по таблице NRG BI.",
  alternates: { canonical: "/offers" },
};

export default function OffersPage() {
  return (
    <main className="min-h-screen bg-[#faf7f7] text-[#25171d]">
      <SiteHeader />
      <OffersClient />
    </main>
  );
}
