"use client";

import { useEffect, useRef, useState } from "react";
import type { LayerGroup, Map as LeafletMap } from "leaflet";
import { useSiteLanguage } from "./SiteLanguage";
import { siteText } from "../lib/site-language";
import { readPropertyLocation, type MapBounds, type PropertyLocation } from "../lib/property-location";

type Pin = { id: string; title: string; location: PropertyLocation };
type MapProps = {
  point?: PropertyLocation | null;
  onPick?: (location: PropertyLocation) => void;
  pins?: Pin[];
  onBoundsChange?: (bounds: MapBounds) => void;
};

export default function PropertyMap(props: MapProps) {
  const container = useRef<HTMLDivElement>(null);
  const callbacks = useRef(props);
  const [mapState, setMapState] = useState<{ map: LeafletMap; layer: LayerGroup; leaflet: typeof import("leaflet") } | null>(null);
  const [failed, setFailed] = useState(false);
  const { language } = useSiteLanguage();
  const { point, pins } = props;
  const center = useRef(point);

  useEffect(() => { callbacks.current = props; }, [props]);
  useEffect(() => {
    let cancelled = false;
    let resize: ResizeObserver | undefined;
    let map: LeafletMap | undefined;
    const element = container.current;
    void import("leaflet").then((leaflet) => {
      if (!element || cancelled) return;
      const initial = center.current;
      const instance = leaflet.map(element).setView(initial ? [initial.lat, initial.lng] : [41.311, 69.279], initial ? 15 : 11);
      map = instance;
      resize = new ResizeObserver(()=>instance.invalidateSize());
      resize.observe(element);
      const tiles = leaflet.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(instance);
      tiles.on("tileerror", () => setFailed(true));
      tiles.on("load", () => { if (instance.getContainer().querySelector(".leaflet-tile-loaded")) setFailed(false); });
      const publishBounds = () => {
        const bounds = instance.getBounds();
        callbacks.current.onBoundsChange?.({
          south: bounds.getSouth(), north: bounds.getNorth(),
          west: bounds.getWest(), east: bounds.getEast(),
        });
      };
      instance.on("moveend", publishBounds);
      instance.on("click", ({ latlng }) => {
        const location = readPropertyLocation(latlng.wrap());
        if (location) callbacks.current.onPick?.(location);
      });
      const layer = leaflet.layerGroup().addTo(instance);
      setMapState({ map: instance, leaflet, layer });
      publishBounds();
    }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; resize?.disconnect(); map?.remove(); };
  }, []);

  useEffect(() => {
    if (!mapState) return;
    const { layer, leaflet } = mapState;
    layer.clearLayers();
    if(pins?.length)mapState.map.fitBounds(pins.map(p=>[p.location.lat,p.location.lng] as [number,number]),{maxZoom:14,padding:[24,24],animate:false});
    const icon = leaflet.divIcon({
      className: "",
      html: '<span style="display:block;width:20px;height:20px;background:#781e38;border:3px solid white;border-radius:50%;box-shadow:0 1px 5px #333"></span>',
      iconSize: [20, 20],
      iconAnchor: [10, 10],
    });
    if (point) leaflet.marker([point.lat, point.lng], { icon, keyboard: false }).addTo(layer);
    for (const pin of pins ?? []) {
      const link = document.createElement("a");
      link.href = "/property/" + encodeURIComponent(pin.id);
      link.textContent = pin.title;
      leaflet.marker([pin.location.lat, pin.location.lng], { icon, title: pin.title }).addTo(layer).bindPopup(link);
    }
  }, [mapState, point, pins]);

  return (
    <div className="space-y-2">
      <div
        ref={container}
        className="relative z-0 h-72 w-full overflow-hidden rounded-xl border border-[#eadde1] bg-[#f5eeee]"
        role="region"
        aria-label={siteText(language, "Карта объектов", "Obyektlar xaritasi", "Property map")}
      />
      {failed && <p role="status" className="text-sm text-[#781e38]">{siteText(language, "Карта не загрузилась полностью. Попробуйте ещё раз.", "Xarita to‘liq yuklanmadi. Qayta urinib ko‘ring.", "The map did not fully load. Please try again.")}</p>}
    </div>
  );
}

export function PropertyLocationField({ value, onChange }: {
  value: PropertyLocation | null;
  onChange: (value: PropertyLocation | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const { language } = useSiteLanguage();
  return (
    <fieldset className="space-y-2 rounded-xl border border-[#eadde1] p-3 sm:col-span-2">
      <legend className="px-1 text-sm font-semibold">{siteText(language, "Точка на карте (необязательно)", "Xaritadagi nuqta (ixtiyoriy)", "Map location (optional)")}</legend>
      <p className="text-sm text-[#806b74]">{siteText(language, "Отмеченная точка будет видна в каталоге.", "Belgilangan nuqta katalogda ko‘rinadi.", "The selected location will be shown in the catalog.")}</p>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="rounded-lg border border-[#eadde1] px-3 py-2 text-sm font-semibold">
          {open ? siteText(language, "Свернуть карту", "Xaritani yopish", "Hide map") : siteText(language, "Открыть карту", "Xaritani ochish", "Open map")}
        </button>
        {value && <>
          <span className="text-xs tabular-nums">{value.lat.toFixed(5)}, {value.lng.toFixed(5)}</span>
          <button type="button" onClick={() => onChange(null)} className="text-sm text-[#781e38] underline">{siteText(language, "Убрать точку", "Nuqtani olib tashlash", "Remove pin")}</button>
        </>}
      </div>
      {open && <>
        <p className="text-sm">{siteText(language, "Нажмите на карту, чтобы поставить или переместить точку.", "Nuqtani qo‘yish yoki ko‘chirish uchun xaritani bosing.", "Click the map to place or move the pin.")}</p>
        <PropertyMap point={value} onPick={onChange} />
      </>}
    </fieldset>
  );
}
