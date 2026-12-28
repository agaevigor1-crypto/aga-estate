import SiteHeader from "./components/SiteHeader";
import { getSiteLanguage } from "./lib/site-language-server";
import AppShell from "./components/AppShell";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "leaflet/dist/leaflet.css";
import VisitTracker from "./components/VisitTracker";
import MetricaTracker from "./components/MetricaTracker";
import GoogleAnalyticsTracker from "./components/GoogleAnalyticsTracker";
import { SiteLanguageProvider } from "./components/SiteLanguage";
import NewYearDecor from "./components/NewYearDecor";
import { getNewYearCampaign } from "./lib/new-year-2027";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const siteUrl = "https://www.agaestate.uz";

const baseMetadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "A.G.A. Estate — агентство недвижимости в Ташкенте",
    template: "%s | A.G.A. Estate",
  },
  description:
    "A.G.A. Estate — недвижимость в Ташкенте: продажа и аренда квартир, новостройки и дома. Подбор объектов и сопровождение сделок.",
  applicationName: "A.G.A. Estate",
  verification: { yandex: "f217376a30be19e7" },
  appleWebApp: { capable: true, title: "A.G.A.", statusBarStyle: "default" },
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "ru_UZ",
    url: siteUrl,
    siteName: "A.G.A. Estate",
    title: "A.G.A. Estate — агентство недвижимости в Ташкенте",
    description: "Продажа и аренда недвижимости, новостройки и дома в Ташкенте.",
  },
  twitter: {
    card: "summary",
    title: "A.G.A. Estate — недвижимость Ташкента",
    description: "Продажа и аренда недвижимости, новостройки и дома в Ташкенте.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  category: "real estate",
};

// Значок вкладки: в новогоднюю кампанию — с колпаком, потом сам вернётся обычный.
export function generateMetadata(): Metadata {
  const [svg, ico] = getNewYearCampaign().active
    ? ["/icons/ny2027-tab.svg", "/icons/ny2027-tab.ico"]
    : ["/icon.svg", "/favicon.ico"];
  return {
    ...baseMetadata,
    icons: {
      icon: [
        { url: svg, type: "image/svg+xml" },
        { url: ico, type: "image/x-icon", sizes: "any" },
      ],
      shortcut: ico,
      apple: "/icons/ny2027-apple-180.png",
    },
  };
}

export const viewport: Viewport = { themeColor: "#651b2d" };

const organizationStructuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "RealEstateAgent",
      "@id": `${siteUrl}/#organization`,
      name: "A.G.A. Estate",
      url: siteUrl,
      telephone: "+998887519999",
      areaServed: {
        "@type": "City",
        name: "Tashkent",
      },
      description:
        "Агентство недвижимости A.G.A. Estate в Ташкенте: продажа и аренда квартир, новостройки и дома.",
    },
    {
      "@type": "WebSite",
      "@id": `${siteUrl}/#website`,
      url: siteUrl,
      name: "A.G.A. Estate",
      inLanguage: "ru-UZ",
      publisher: { "@id": `${siteUrl}/#organization` },
    },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const language = await getSiteLanguage();
  const { active: showNewYearDecor } = getNewYearCampaign();
  return (
    <html lang={language.toLowerCase()} data-new-year={showNewYearDecor ? "2027" : undefined} className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <VisitTracker />
        <MetricaTracker />
        <GoogleAnalyticsTracker />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(organizationStructuredData).replace(/</g, "\\u003c"),
          }}
        />
        <SiteLanguageProvider initialLanguage={language}>
          <NewYearDecor active={showNewYearDecor}>
            <SiteHeader />
            {children}
          </NewYearDecor>
          <AppShell />
        </SiteLanguageProvider>
      </body>
    </html>
  );
}
