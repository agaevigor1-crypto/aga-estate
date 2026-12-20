import type { Metadata } from "next";
import MortgageSettingsEditor from "./MortgageSettingsEditor";

export const metadata: Metadata = {
  title: "Условия банков",
  robots: { index: false, follow: false },
};

export default function MortgageSettingsPage() {
  return <MortgageSettingsEditor />;
}
