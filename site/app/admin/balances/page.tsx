import type { Metadata } from "next";
import ServiceBalances from "./ServiceBalances";

export const metadata: Metadata = {
  title: "Балансы сервисов",
  robots: { index: false, follow: false },
};

export default function BalancesPage() {
  return <ServiceBalances />;
}
