"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { useSiteLanguage } from "../components/SiteLanguage";
import { siteText } from "../lib/site-language";
export default function AdminLink() {
  const { language } = useSiteLanguage();
  const [ok, set] = useState(false);
  useEffect(() => {
    void supabase.auth
      .getSession()
      .then(({ data }) =>
        fetch("/api/market", {
          headers: { authorization: "Bearer " + data.session?.access_token },
        }),
      )
      .then((r) => set(r.status === 204))
      .catch(() => {});
  }, []);
  return ok ? (
    <Link
      className="rounded-full border border-white/30 px-4 py-2 text-sm"
      href="/admin/monetization"
    >
      {siteText(
        language,
        "Реклама и монетизация",
        "Reklama va monetizatsiya",
        "Ads and monetization",
      )}
    </Link>
  ) : null;
}
