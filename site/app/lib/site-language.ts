import type { SiteLanguage } from "../components/SiteLanguage";

export function siteText(language: SiteLanguage, ru: string, uz: string, en: string) {
  return language === "RU" ? ru : language === "UZ" ? uz : en;
}

const districtNames: Record<string, { UZ: string; EN: string }> = {
  "Алмазарский": { UZ: "Olmazor tumani", EN: "Almazar District" },
  "Бектемирский": { UZ: "Bektemir tumani", EN: "Bektemir District" },
  "Мирабадский": { UZ: "Mirobod tumani", EN: "Mirobod District" },
  "Мирзо-Улугбекский": { UZ: "Mirzo Ulug‘bek tumani", EN: "Mirzo-Ulugbek District" },
  "Сергелийский": { UZ: "Sergeli tumani", EN: "Sergeli District" },
  "Учтепинский": { UZ: "Uchtepa tumani", EN: "Uchtepa District" },
  "Чиланзарский": { UZ: "Chilonzor tumani", EN: "Chilanzar District" },
  "Шайхантахурский": { UZ: "Shayxontohur tumani", EN: "Shaykhantahur District" },
  "Юнусабадский": { UZ: "Yunusobod tumani", EN: "Yunusabad District" },
  "Яккасарайский": { UZ: "Yakkasaroy tumani", EN: "Yakkasaray District" },
  "Яшнабадский": { UZ: "Yashnobod tumani", EN: "Yashnabad District" },
  "Янгихаётский": { UZ: "Yangihayot tumani", EN: "Yangihayot District" },
};

export function districtText(language: SiteLanguage, name: string) {
  return language === "RU" ? name : districtNames[name]?.[language] ?? name;
}
