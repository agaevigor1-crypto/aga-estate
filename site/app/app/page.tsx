import type { Metadata } from "next";
import InstallGuide from "./InstallGuide";

export const metadata: Metadata = {
  title: "Приложение A.G.A. Estate на телефон",
  description: "Поставьте A.G.A. Estate на экран телефона: iPhone и Android, бесплатно, без магазина приложений.",
  alternates: { canonical: "/app" },
};

export default function AppPage() {
  return <InstallGuide />;
}
