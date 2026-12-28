"use client";
import { useSiteLanguage } from "./SiteLanguage";
import { siteText } from "../lib/site-language";
import {
  capital,
  province,
  regions,
  districts,
  towns,
  resolveLocation,
} from "../lib/location";
export type Selection = { region: string; city: string; district: string };
export const emptyLocation = { region: "", city: "", district: "" };
type Props = {
  value: Selection;
  change: (next: Selection) => void;
  className: string;
  listing?: boolean;
  preserve?: boolean;
  legacyDistricts?: string[];
};
export function LocationFields({
  value,
  change,
  className,
  listing,
  preserve,
  legacyDistricts = [],
}: Props) {
  const { language: l } = useSiteLanguage();
  const txt = (ru: string, uz: string, en: string) => siteText(l, ru, uz, en);
  const { region, city, district } = value;
  const all = listing
    ? txt("Выберите", "Tanlang", "Select")
    : txt("Все", "Barchasi", "All");
  return (
    <>
      <label className="block text-sm">
        {txt("Регион", "Hudud", "Region")}
        <select
          name="region"
          required={listing && !preserve}
          className={className}
          value={region}
          onChange={(e) => change({ ...emptyLocation, region: e.target.value })}
        >
          <option value="">{all}</option>
          {regions.map((r) => (
            <option key={r.id} value={r.id}>
              {r[l]}
            </option>
          ))}
        </select>
      </label>
      {region === province.id && (
        <label className="block text-sm">
          {txt(
            "Город / населённый пункт",
            "Shahar / aholi punkti",
            "City / settlement",
          )}
          <select
            name="city"
            required={listing}
            className={className}
            value={city}
            onChange={(e) =>
              change({ region, city: e.target.value, district: "" })
            }
          >
            <option value="">{all}</option>
            {towns.map((t) => (
              <option key={t.id} value={t.id}>
                {t[l]}
              </option>
            ))}
          </select>
        </label>
      )}
      {/* Район виден и без региона: выбрал район Ташкента, город подставится сам. */}
      {(region === capital.id || !region) && (
        <label className="block text-sm">
          {txt("Район", "Tuman", "District")}
          <select
            name="district"
            required={listing && !(preserve && !region)}
            className={className}
            value={districts.find((d) => d.id === district)?.RU ?? district}
            onChange={(e) =>
              change({ region, city: "", district: e.target.value })
            }
          >
            <option value="">{all}</option>
            {!region &&
              legacyDistricts.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            {district &&
              (region || !legacyDistricts.includes(district)) &&
              !districts.some(
                (d) => d.id === district || d.RU === district,
              ) && <option value={district}>{district}</option>}
            {districts.map((d) => (
              <option key={d.id} value={d.RU}>
                {d[l]}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}
export function ListingLocation({
  value,
  change,
  className,
}: {
  value: string;
  change: (v: string) => void;
  className: string;
}) {
  const item = resolveLocation(value);
  const region = item?.region ?? regions.find((r) => r.id === value)?.id ?? "";
  const unknown = value && !region;
  return (
    <>
      <LocationFields
        listing
        preserve={Boolean(unknown)}
        className={className}
        value={{
          region,
          city: item?.city ?? "",
          district: item?.district ? item.label : "",
        }}
        change={(next) =>
          change(
            next.district ||
              towns.find((t) => t.id === next.city)?.RU ||
              next.region,
          )
        }
      />
      {unknown && <span>{value}</span>}
    </>
  );
}
