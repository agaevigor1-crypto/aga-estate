import "server-only";
import { cookies } from "next/headers";
import type { SiteLanguage } from "../components/SiteLanguage";

export async function getSiteLanguage(): Promise<SiteLanguage> {
  const value = (await cookies()).get("aga-estate-language")?.value;
  return value === "UZ" || value === "EN" ? value : "RU";
}
