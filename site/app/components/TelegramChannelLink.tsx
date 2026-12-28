import type { SiteLanguage } from "./SiteLanguage";
import { siteText } from "../lib/site-language";
import { telegramChannel } from "../lib/social-links";

/** A normal link keeps the existing Telegram click analytics and the search page open. */
export default function TelegramChannelLink({ language }: { language: SiteLanguage }) {
  return (
    <a href={telegramChannel} target="_blank" rel="noopener noreferrer"
      className="inline-flex min-h-11 max-w-full items-center justify-center gap-2 rounded-xl bg-[#0878b7] px-4 py-2.5 text-center text-sm font-semibold leading-snug text-white shadow-sm transition hover:bg-[#086896] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#54c5fa]">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5 shrink-0">
        <path d="M20.7 3.6 2.8 10.5c-1.2.5-1.2 1.2-.2 1.5l4.6 1.4 1.8 5.5c.2.6.4.8.8.8.4 0 .6-.2.9-.5l2.2-2.2 4.7 3.5c.9.5 1.5.3 1.7-.8l3-14.5c.3-1.2-.4-1.8-1.6-1.6ZM8.1 13l10.7-6.8c.5-.3.9-.1.5.2l-8.8 8-1 4.1L8.1 13Z" />
      </svg>
      <span className="min-w-0">{siteText(language, "Новые объекты и снижение цен в Telegram", "Telegram’da yangi obyektlar va narx pasayishi", "New listings and price drops on Telegram")}</span>
    </a>
  );
}
