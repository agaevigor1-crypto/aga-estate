import { unzipSync } from "fflate";
import { readListing } from "../word-import";
import { resolveLocation } from "../../lib/location";

const MiB = 1024 ** 2;
const imageTypes: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif",
};
export const categories = {
  apartment: "Квартира", house: "Дом", newbuild: "Новостройка", commercial: "Коммерческое помещение",
};
export type Listing = {
  title: string; district: string; price: string; category: keyof typeof categories;
  deal_type: "sale" | "rent"; area: string; rooms: string; floor: string;
  total_floors: string; address: string; landmark: string; residential_complex: string;
  condition: string; description: string; seller_phone?: string;
};
export type Row = {
  folder: string; id: string; listing?: Listing; photos: File[];
  selected: boolean; status?: string; done?: boolean;
};

export async function fingerprint(blob: Blob) {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", await blob.arrayBuffer()));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function problems(row: Row) {
  const listing = row.listing;
  if (!listing) return [];
  return [
    !listing.title.trim() && "заголовок",
    !resolveLocation(listing.district) && "район",
    !(Number.isFinite(Number(listing.price)) && Number(listing.price) > 0) && "цену в USD",
    !row.photos.length && "фото",
    row.folder.startsWith("aga-link-") && !/^\+998\d{9}$/.test((listing.seller_phone ?? "").replace(/\s/g, "")) && "телефон",
  ].filter(Boolean);
}

export async function readArchive(file: File): Promise<Row[]> {
  if (file.size > 150 * MiB) throw new Error("ZIP превышает 150 МБ.");
  let size = 0;
  let entries = 0;
  const files = unzipSync(new Uint8Array(await file.arrayBuffer()), { filter(entry) {
    const path = entry.name.replaceAll("\\", "/");
    if (++entries > 1000) throw new Error("В архиве больше 1000 записей.");
    if (path.split("/").some((part) => part === ".." || part.startsWith(".") || part === "__MACOSX")) return false;
    if (!path.includes("/") || !/\.(docx|jpe?g|png|webp|gif)$/i.test(path)) return false;
    size += entry.originalSize;
    if (size > 240 * MiB || entry.originalSize > 48 * MiB) throw new Error("Слишком большой объём файлов после распаковки.");
    return true;
  } });
  const groups = new Map<string, File[]>();
  for (const [rawName, bytes] of Object.entries(files)) {
    const parts = rawName.replaceAll("\\", "/").split("/");
    const name = parts.pop()!;
    if (name.startsWith("~$")) continue;
    const folder = parts.join("/");
    const type = imageTypes[name.split(".").at(-1)!.toLowerCase()] ?? "";
    const group = groups.get(folder) ?? [];
    group.push(new File([new Uint8Array(bytes)], name, { type }));
    groups.set(folder, group);
  }
  if (!groups.size || groups.size > 10) throw new Error("Для пилота нужно от 1 до 10 папок с DOCX и фотографиями на одном уровне внутри каждой папки.");
  const ids = new Set<string>();
  const rows: Row[] = [];
  for (const [folder, items] of groups) {
    const row: Row = { folder, id: "", photos: [], selected: false };
    try {
      const docs = items.filter((item) => /\.docx$/i.test(item.name));
      if (docs.length !== 1) throw new Error("В папке должен быть один файл DOCX.");
      const externalListing = /^aga-link-(olx|joymee)-[a-z0-9_%.-]+$/i.test(folder);
      const source = await fingerprint(externalListing ? new Blob([folder]) : docs[0]);
      row.id = `${source.slice(0, 8)}-${source.slice(8, 12)}-4${source.slice(13, 16)}-8${source.slice(17, 20)}-${source.slice(20, 32)}`;
      if (ids.has(row.id)) throw new Error("Тот же Word-файл уже есть в архиве.");
      const draft = await readListing(docs[0], { bulkImport: true });
      const photos = items.filter((item) => item.type.startsWith("image/"));
      row.photos = photos.sort((a, b) => a.name.localeCompare(b.name, "ru", { numeric: true }));
      if (!row.photos.length) row.photos = draft.images.map((photo) => new File([photo], photo.name, {
        type: imageTypes[photo.name.split(".").at(-1)!.toLowerCase()],
      }));
      if (row.photos.length > 20) throw new Error("В папке больше 20 фотографий.");
      row.listing = {
        title: draft.title, district: draft.districtText, price: draft.currencyConfirmed ? draft.price : "",
        category: draft.category.startsWith("house") ? "house" : draft.category.startsWith("commercial") ? "commercial" :
          draft.category.startsWith("newbuild") ? "newbuild" : "apartment",
        deal_type: draft.rent ? "rent" : "sale", area: draft.area, rooms: draft.rooms,
        floor: draft.floor, total_floors: draft.floors, address: draft.address, landmark: draft.landmark,
        residential_complex: draft.complex, condition: draft.condition, description: draft.description,
        ...(externalListing ? { seller_phone: draft.phone.replace(/\s/g, "") } : {}),
      };
      row.selected = !problems(row).length;
      ids.add(row.id);
    } catch (error) {
      row.status = error instanceof Error ? error.message : "Ошибка чтения папки.";
    }
    rows.push(row);
  }
  return rows;
}
