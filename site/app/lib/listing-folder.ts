import { docxParts, folderName, ownerSheet, photoName, tashkentDate, type OutboxListing } from "./listing-outbox";

// Запись прямо в папку на компьютере умеют Chrome и Edge. На телефоне отдаём архив с такими же папками.
type Directory = FileSystemDirectoryHandle & {
  queryPermission(options: { mode: "readwrite" }): Promise<PermissionState>;
  requestPermission(options: { mode: "readwrite" }): Promise<PermissionState>;
};
type PickerWindow = Window & { showDirectoryPicker?: (options: { id: string; mode: "readwrite"; startIn: "desktop" }) => Promise<Directory> };

export const canWriteFolders = () => typeof window !== "undefined" && Boolean((window as PickerWindow).showDirectoryPicker);

function store<T>(mode: IDBTransactionMode, action: (items: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("aga-folders", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("items");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const request = action(open.result.transaction("items", mode).objectStore("items"));
      request.onsuccess = () => { resolve(request.result); open.result.close(); };
      request.onerror = () => { reject(request.error); open.result.close(); };
    };
  });
}

export const savedFolder = () => store<Directory | undefined>("readonly", (items) => items.get("main")).catch(() => undefined);

/** Вызывать сразу по нажатию: браузер спрашивает разрешение только в ответ на действие человека. */
export async function chooseFolder(saved?: Directory) {
  if (saved && (await saved.queryPermission({ mode: "readwrite" }) === "granted" || await saved.requestPermission({ mode: "readwrite" }) === "granted")) return saved;
  const picked = await (window as PickerWindow).showDirectoryPicker!({ id: "aga-objects", mode: "readwrite", startIn: "desktop" });
  await store("readwrite", (items) => items.put(picked, "main")).catch(() => undefined);
  return picked;
}

export async function listingFiles(listing: OutboxListing, photos: string[], ownerPhone: string, now = new Date()) {
  const { zipSync, strToU8 } = await import("fflate");
  const date = tashkentDate(now);
  const name = folderName(listing);
  const parts = Object.fromEntries(Object.entries(docxParts(ownerSheet(listing, ownerPhone, "https://www.agaestate.uz"))).map(([path, text]) => [path, strToU8(text)]));
  const files: Record<string, Uint8Array<ArrayBuffer>> = { [`${name}.docx`]: new Uint8Array(zipSync(parts)) };
  for (const [index, photo] of photos.entries()) {
    const response = await fetch(photo);
    if (!response.ok) throw new Error(`Фото ${index + 1} не загрузилось. Папка не создана.`);
    const extension = { "image/png": "png", "image/webp": "webp", "image/gif": "gif" }[response.headers.get("content-type")?.split(";")[0] ?? ""] ?? "jpg";
    files[photoName(listing, date.dotted, index, extension)] = new Uint8Array(await response.arrayBuffer());
  }
  return { day: date.folder, name, files };
}

async function exists(parent: FileSystemDirectoryHandle, name: string) {
  try { await parent.getDirectoryHandle(name); return true; }
  catch (error) { if ((error as DOMException).name === "NotFoundError") return false; throw error; }
}

/** Готовые папки не перезаписываем: рядом появится «… (2)». */
export async function writeFolder(root: FileSystemDirectoryHandle, pack: Awaited<ReturnType<typeof listingFiles>>) {
  const day = await root.getDirectoryHandle(pack.day, { create: true });
  let name = pack.name;
  for (let copy = 2; await exists(day, name); copy += 1) name = `${pack.name} (${copy})`;
  const folder = await day.getDirectoryHandle(name, { create: true });
  for (const [file, bytes] of Object.entries(pack.files)) {
    const writer = await (await folder.getFileHandle(file, { create: true })).createWritable();
    await writer.write(bytes);
    await writer.close();
  }
  return `${root.name} / ${pack.day} / ${name}`;
}

export async function downloadFolder(pack: Awaited<ReturnType<typeof listingFiles>>) {
  const { zipSync } = await import("fflate");
  const entries = Object.fromEntries(Object.entries(pack.files).map(([file, bytes]) => [`${pack.day}/${pack.name}/${file}`, bytes]));
  const url = URL.createObjectURL(new Blob([new Uint8Array(zipSync(entries, { level: 0 }))], { type: "application/zip" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${pack.name}.zip`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
  return link.download;
}
