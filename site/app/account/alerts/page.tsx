import type { Metadata } from "next";
import Alerts from "./Alerts";

export const metadata: Metadata = { title: "Уведомления об объектах", robots: { index: false, follow: false } };

export default function AlertsPage() {
  return <><Alerts /></>;
}
