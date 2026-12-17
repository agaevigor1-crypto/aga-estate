import type { Metadata } from "next";
import PartnerManagement from "../PartnerManagement";

export const metadata: Metadata = { title: "Управление партнёрами", robots: { index: false, follow: false } };

export default function PartnerManagePage() {
  return <PartnerManagement />;
}
