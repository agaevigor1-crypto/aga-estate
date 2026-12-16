"use client";

import { useSiteLanguage } from "./SiteLanguage";
import Link from "next/link";
import { useAdminAccess } from "../lib/use-admin-access";

export default function AdminHeaderLink() {
  const { language } = useSiteLanguage();
  const access = useAdminAccess();
  if (access !== "allowed") return null;

  return (
    <Link href="/admin" className="rounded-full bg-[#781e38] px-3 py-2 font-semibold text-white hover:bg-[#651b2d]">
      {language === "RU" ? "Админка" : "Admin"}
    </Link>
  );
}
