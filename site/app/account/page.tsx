import type { Metadata } from "next";
import AccountClient from "./AccountClient";
import MortgageAdminLink from "./MortgageAdminLink";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Личный кабинет",
  description: "Личный кабинет A.G.A. Estate: избранные объекты и объявления на модерации.",
  robots: { index: false, follow: false },
};

export default function AccountPage() {
  return <><MortgageAdminLink /><AccountClient /></>;
}
