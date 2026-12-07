
"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { supabase } from "../lib/supabase";
import { getUrgencyOption, isUrgencyLevel, urgencyOptions, type UrgencyLevel } from "../lib/urgency";

type Listing = {
  id: string;
  title: string;
  is_published: boolean;
  status: string;
  created_at: string;
  features: Record<string, unknown> | null;
};

type ExistingPhoto = {
  storage_path: string;
  sort_order: number | null;
  url: string;
};

type Category = "sale" | "rent" | "newbuild" | "houses";

const districts = [
  "Алмазарский",
  "Бектемирский",
  "Мирабадский",
  "Мирзо-Улугбекский",
  "Сергелийский",
  "Учтепинский",
  "Чиланзарский",
  "Шайхантахурский",
  "Юнусабадский",
  "Яккасарайский",
  "Яшнабадский",
  "Янгихаётский",
];

const conditions = [
  "Черновая отделка",
  "Под чистовую отделку",
  "Без ремонта",
  "Требует ремонта",
  "Хорошее состояние",
  "С ремонтом",
  "Евроремонт",
  "Дизайнерский ремонт",
];

const layouts = [
  "Раздельная",
  "Смежная",
  "Студия",
  "Свободная планировка",
  "Пентхаус",
  "Другое",
];

const fieldClass =
  "mt-2 w-full rounded-xl border border-[#e5d9de] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#8b304c] focus:ring-2 focus:ring-[#8b304c]/10";

async function compressPhoto(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) {
    throw new Error(`Файл «${file.name}» не является изображением.`);
  }

  if (file.size <= 700 * 1024) return file;

  try {
    const bitmap = await createImageBitmap(file);
    const maxSide = 2000;
    const scale = Math.min(
      1,
      maxSide / Math.max(bitmap.width, bitmap.height)
    );

    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d");
    if (!context) {
      bitmap.close();
      return file;
    }

    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) resolve(result);
          else reject(new Error("Ошибка обработки изображения."));
        },
        "image/jpeg",
        0.82
      );
    });

    const baseName = file.name.replace(/\.[^.]+$/, "") || "photo";

    return new File([blob], `${baseName}.jpg`, {
      type: "image/jpeg",
      lastModified: Date.now(),
    });
  } catch {
    return file;
  }
}

function PhotoPreview({ file, alt }: { file: File; alt: string }) {
  const image = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    if (image.current) image.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return <img ref={image} alt={alt} className="h-28 w-full object-cover" />;
}

export default function AdminPage() {
  const [loggedIn, setLoggedIn] = useState(false);
  const [checking, setChecking] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [items, setItems] = useState<Listing[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [progress, setProgress] = useState({ done: 0, total: 0 });

  const photoInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState("");
  const [urgency, setUrgency] = useState<UrgencyLevel>("standard");
  const [category, setCategory] = useState<Category>("sale");
  const [district, setDistrict] = useState("");
  const [address, setAddress] = useState("");
  const [landmark, setLandmark] = useState("");
  const [complex, setComplex] = useState("");
  const [rooms, setRooms] = useState("");
  const [area, setArea] = useState("");
  const [floor, setFloor] = useState("");
  const [totalFloors, setTotalFloors] = useState("");
  const [price, setPrice] = useState("");
  const [condition, setCondition] = useState("");
  const [layout, setLayout] = useState("");
  const [description, setDescription] = useState("");
  const [sellerName, setSellerName] = useState("");
  const [sellerPhone, setSellerPhone] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [imported, setImported] = useState(false);
  const [importing, setImporting] = useState(false);
  const [currencyChecked, setCurrencyChecked] = useState(false);
  const [roomReview, setRoomReview] = useState("");
  const [originals, setOriginals] = useState<File[]>([]);

  async function importWord(file: File) {
    if (!window.confirm("Заполнить форму данными из Word и заменить выбранные фотографии?")) return;
    setImporting(true);
    setNotice("Читаем Word…");
    try {
      const {readListing, preparePhoto} = await import("./word-import");
      const draft = await readListing(file);
      const photos: File[] = [];
      for (const [i, image] of draft.images.entries()) {
        setNotice("Обработка фото " + (i + 1) + " из " + draft.images.length);
        photos.push(await preparePhoto(image, i));
      }
      resetEditor();
      setTitle(draft.title); setCategory(draft.rent ? "rent" : "sale");
      setUrgency(draft.urgency);
      setDistrict(districts.find(d => draft.districtText.includes(d)) ?? "");
      setComplex(draft.complex); setAddress(draft.address); setLandmark(draft.landmark);
      setDescription(draft.description); setPrice(draft.price);
      setRooms(draft.rooms); setArea(draft.area); setFloor(draft.floor); setTotalFloors(draft.floors);
      const normalizedCondition = draft.condition.replace(/\s+/g, "").toLocaleLowerCase("ru");
      setCondition(conditions.find(value => value.replace(/\s+/g, "").toLocaleLowerCase("ru") === normalizedCondition) ?? "");
      setSellerName(draft.sellerName); setSellerPhone(draft.phone);
      setRoomReview(draft.changedRooms && draft.rooms !== draft.changedRooms
        ? "Комнат по характеристикам " + draft.rooms + ", после перепланировки по описанию " + draft.changedRooms + ". Проверьте поле «Комнаты»." : "");
      setCurrencyChecked(draft.currencyConfirmed);
      setOriginals(draft.images); setFiles(photos); setImported(true);
      setNotice("Предпросмотр готов. Обработано фотографий: " + photos.length + ".");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Не удалось прочитать Word.");
    } finally { setImporting(false); }
  }

  async function downloadOriginals() {
    const {zipSync} = await import("fflate");
    const entries: Record<string, Uint8Array> = {};
    for (const [i,file] of originals.entries()) entries[(i+1)+"-"+file.name] = new Uint8Array(await file.arrayBuffer());
    const blob = new Blob([new Uint8Array(zipSync(entries,{level:0}))],{type:"application/zip"});
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href=url; link.download="originals.zip"; link.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }

  const [publish, setPublish] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [existingPhotos, setExistingPhotos] = useState<ExistingPhoto[]>([]);
  const [removedPhotoPaths, setRemovedPhotoPaths] = useState<string[]>([]);

  const loadItems = useCallback(async () => {
    const { data, error } = await supabase
      .from("properties")
      .select("id,title,is_published,status,created_at,features")
      .order("created_at", { ascending: false });

    if (error) {
      setNotice("Ошибка загрузки объявлений: " + error.message);
      return;
    }

    setItems((data ?? []) as Listing[]);
  }, []);

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;

      const authenticated = Boolean(data.session);
      setLoggedIn(authenticated);
      setChecking(false);

      if (authenticated) void loadItems();
    });

    const { data: authListener } =
      supabase.auth.onAuthStateChange((_event, session) => {
        setLoggedIn(Boolean(session));

        if (session) void loadItems();
        else setItems([]);
      });

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, [loadItems]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice("");

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setNotice("Не удалось войти: " + error.message);
    } else {
      setLoggedIn(true);
      await loadItems();
      setNotice("Вход выполнен.");
    }

    setBusy(false);
  }

  function choosePhotos(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []);

    if (selected.length + existingPhotos.length > 20) {
      setNotice("Можно выбрать не более 20 фотографий вместе с уже сохранёнными.");
      event.target.value = "";
      return;
    }

    const invalid = selected.find(
      (file) => !file.type.startsWith("image/")
    );

    if (invalid) {
      setNotice(`Файл «${invalid.name}» не является изображением.`);
      event.target.value = "";
      return;
    }

    setNotice("");
    setFiles(selected);
  }

  function removePhoto(index: number) {
    setFiles((current) => current.filter((_, i) => i !== index));
  }

  function removeExistingPhoto(index: number) {
    const photo = existingPhotos[index];
    if (!photo) return;
    setRemovedPhotoPaths((current) => [...current, photo.storage_path]);
    setExistingPhotos((current) => current.filter((_, i) => i !== index));
  }

  function moveExistingPhoto(index: number, direction: -1 | 1) {
    setExistingPhotos((current) => {
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= current.length) return current;
      const next = [...current];
      [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
      return next;
    });
  }

  async function startEditing(item: Listing) {
    setBusy(true);
    setNotice("");
    try {
      const { data, error } = await supabase
        .from("properties")
        .select("id,title,category,deal_type,district,address,landmark,residential_complex,rooms,area,floor,total_floors,price,currency,condition,description,features,seller_name,seller_phone,is_published,property_images(storage_path,sort_order)")
        .eq("id", item.id)
        .single();
      if (error) throw error;

      const dbCategory: Category = data.category === "house" || data.category === "houses"
        ? "houses"
        : data.category === "newbuild" ? "newbuild" : data.deal_type === "rent" ? "rent" : "sale";
      const featureData = (data.features ?? {}) as Record<string, unknown>;
      setTitle(data.title ?? "");
      setUrgency(
        featureData.urgency === "urgent" || featureData.urgency === "flexible" || featureData.urgency === "standard"
          ? featureData.urgency
          : "standard",
      );
      setCategory(dbCategory);
      setDistrict(data.district ?? "");
      setAddress(data.address ?? "");
      setLandmark(data.landmark ?? "");
      setComplex(data.residential_complex ?? "");
      setRooms(data.rooms == null ? "" : String(data.rooms));
      setArea(data.area == null ? "" : String(data.area));
      setFloor(data.floor == null ? "" : String(data.floor));
      setTotalFloors(data.total_floors == null ? "" : String(data.total_floors));
      setPrice(data.price == null ? "" : String(data.price));
      setCondition(data.condition ?? "");
      setLayout(typeof featureData.layout === "string" ? featureData.layout : "");
      setDescription(data.description ?? "");
      setSellerName(data.seller_name ?? "");
      setSellerPhone(data.seller_phone ?? "");
    setImported(false); setOriginals([]); setRoomReview("");
      setPublish(Boolean(data.is_published));
      const photos = [...(data.property_images ?? [])]
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
        .map((photo) => ({
          storage_path: photo.storage_path,
          sort_order: photo.sort_order,
          url: supabase.storage.from("property-photos").getPublicUrl(photo.storage_path).data.publicUrl,
        }));
      setExistingPhotos(photos);
      setRemovedPhotoPaths([]);
      setFiles([]);
      setEditingId(item.id);
      if (photoInputRef.current) photoInputRef.current.value = "";
      setNotice("Объект загружен для редактирования.");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      setNotice("Не удалось открыть объект: " + (error instanceof Error ? error.message : String(error)));
    } finally {
      setBusy(false);
    }
  }

  function resetEditor() {
    setImported(false); setOriginals([]); setRoomReview("");
    setEditingId(null);
    setExistingPhotos([]);
    setRemovedPhotoPaths([]);
    setFiles([]);
    setTitle(""); setUrgency("standard"); setCategory("sale"); setDistrict(""); setAddress("");
    setLandmark(""); setComplex(""); setRooms(""); setArea("");
    setFloor(""); setTotalFloors(""); setPrice(""); setCondition("");
    setLayout(""); setDescription(""); setSellerName(""); setSellerPhone("");
    setPublish(false);
    if (photoInputRef.current) photoInputRef.current.value = "";
  }

  async function deleteProperty(item: Listing) {
    const confirmed = window.confirm(`Удалить объявление «${item.title}»? Это действие нельзя отменить.`);
    if (!confirmed) return;
    setBusy(true);
    setNotice("");
    try {
      const { data: photos, error: photosError } = await supabase
        .from("property_images")
        .select("storage_path,sort_order")
        .eq("property_id", item.id);
      if (photosError) throw photosError;

      const { error: imagesDeleteError } = await supabase
        .from("property_images")
        .delete()
        .eq("property_id", item.id);
      if (imagesDeleteError) throw imagesDeleteError;

      const { error: propertyDeleteError } = await supabase
        .from("properties")
        .delete()
        .eq("id", item.id);
      if (propertyDeleteError) {
        if (photos?.length) await supabase.from("property_images").insert(photos.map((photo) => ({ ...photo, property_id: item.id })));
        throw propertyDeleteError;
      }

      const paths = (photos ?? []).map((photo) => photo.storage_path).filter(Boolean);
      if (paths.length) {
        const { error: storageError } = await supabase.storage.from("property-photos").remove(paths);
        if (storageError) setNotice("Объявление удалено, но часть файлов фотографий не удалось очистить: " + storageError.message);
        else setNotice("Объявление и фотографии удалены.");
      } else setNotice("Объявление удалено.");
      if (editingId === item.id) resetEditor();
      await loadItems();
    } catch (error) {
      setNotice("Не удалось удалить объявление: " + (error instanceof Error ? error.message : String(error)));
    } finally {
      setBusy(false);
    }
  }

  function movePhoto(index: number, direction: -1 | 1) {
    setFiles((current) => {
      const nextIndex = index + direction;

      if (nextIndex < 0 || nextIndex >= current.length) {
        return current;
      }

      const next = [...current];
      [next[index], next[nextIndex]] = [
        next[nextIndex],
        next[index],
      ];

      return next;
    });
  }

  async function createProperty(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");

    if (!title.trim() || !price || Number(price) <= 0) {
      setNotice("Укажи название объекта и корректную цену.");
      return;
    }

    if (files.length + existingPhotos.length === 0) {
      setNotice("Добавь хотя бы одну фотографию объекта.");
      return;
    }

    if (files.length + existingPhotos.length > 20) {
      setNotice("Можно загрузить не более 20 фотографий.");
      return;
    }

    setBusy(true);
    setProgress({ done: 0, total: files.length });

    const propertyId = editingId ?? crypto.randomUUID();
    const uploadedPaths: string[] = [];
    let propertyInserted = false;
    let saveStage = "записи карточки";

    try {
      const dbCategory =
        category === "houses"
          ? "house"
          : category === "newbuild"
            ? "newbuild"
            : "apartment";


      const propertyPayload = {
          title: title.trim(),
          category: dbCategory,
          deal_type: category === "rent" ? "rent" : "sale",
          status: publish ? "published" : "draft",
          district: district || null,
          address: address || null,
          landmark: landmark || null,
          residential_complex: complex || null,
          rooms: rooms ? Number(rooms) : null,
          area: area ? Number(area) : null,
          floor: floor ? Number(floor) : null,
          total_floors: totalFloors ? Number(totalFloors) : null,
          price: Number(price),
          currency: "USD",
          condition: condition || null,
          description: description || null,
          features: { layout: layout || null, urgency },
          seller_name: sellerName || null,
          seller_phone: sellerPhone || null,
          is_published: publish,
          published_at: publish ? new Date().toISOString() : null,
        };

      const { error: insertError } = editingId
        ? await supabase.from("properties").update(propertyPayload).eq("id", propertyId)
        : await supabase.from("properties").insert({
          id: propertyId,
          slug: `${Date.now()}-${propertyId.slice(0, 8)}`,
          ...propertyPayload,
        });
      ;

      if (insertError) throw insertError;
      propertyInserted = !editingId;

      saveStage = "загрузки фотографий";
      const paths = new Array<string>(files.length);
      let nextIndex = 0;
      let completed = 0;

      async function uploadWorker() {
        while (true) {
          const index = nextIndex++;

          if (index >= files.length) return;

          const original = files[index];
          const photo = await compressPhoto(original);
          const safeName = photo.name.replace(
            /[^a-zA-Z0-9._-]/g,
            "_"
          );

          const path =
            `${propertyId}/${Date.now()}-${index}-${safeName}`;

          const { error } = await supabase.storage
            .from("property-photos")
            .upload(path, photo, {
              upsert: false,
              contentType: photo.type,
              cacheControl: "31536000",
            });

          if (error) throw error;

          paths[index] = path;
          uploadedPaths.push(path);
          completed += 1;

          setProgress({
            done: completed,
            total: files.length,
          });
        }
      }

      const workerCount = Math.min(3, files.length);

      const results = await Promise.allSettled(
        Array.from({ length: workerCount }, () => uploadWorker())
      );

      const failed = results.find(
        (result) => result.status === "rejected"
      );

      if (failed?.status === "rejected") {
        throw failed.reason;
      }

      saveStage = "сохранения порядка фотографий";
      const orderedExisting = existingPhotos.filter((photo) => !removedPhotoPaths.includes(photo.storage_path));
      if (editingId) {
        for (let index = 0; index < orderedExisting.length; index += 1) {
          const photo = orderedExisting[index];
          const { error: orderError } = await supabase
            .from("property_images")
            .update({ sort_order: index })
            .eq("property_id", propertyId)
            .eq("storage_path", photo.storage_path);
          if (orderError) throw orderError;
        }
      }
      if (paths.length) {
        const { error: imagesError } = await supabase
          .from("property_images")
          .insert(paths.map((path, index) => ({
            property_id: propertyId,
            storage_path: path,
            sort_order: orderedExisting.length + index,
          })));
        if (imagesError) throw imagesError;
      }
      if (removedPhotoPaths.length) {
        const { error: removeRowsError } = await supabase
          .from("property_images")
          .delete()
          .eq("property_id", propertyId)
          .in("storage_path", removedPhotoPaths);
        if (removeRowsError) throw removeRowsError;
        const { error: removeError } = await supabase.storage
          .from("property-photos")
          .remove(removedPhotoPaths);
        if (removeError) throw removeError;
      }

      setNotice(
        editingId
          ? (publish ? "Изменения сохранены, объект опубликован." : "Изменения сохранены.")
          : (publish ? "Объект опубликован, фотографии загружены." : "Объект сохранён как черновик, фотографии загружены.")
      );

      setTitle("");
      setCategory("sale");
      setDistrict("");
      setAddress("");
      setLandmark("");
      setComplex("");
      setRooms("");
      setArea("");
      setFloor("");
      setTotalFloors("");
      setPrice("");
      setCondition("");
      setLayout("");
      setDescription("");
      setSellerName("");
      setSellerPhone("");
      setFiles([]);
    setImported(false); setOriginals([]); setRoomReview("");
      setPublish(false);
      setEditingId(null);
      setExistingPhotos([]);
      setRemovedPhotoPaths([]);

      if (photoInputRef.current) {
        photoInputRef.current.value = "";
      }

      await loadItems();
    } catch (error) {
      if (uploadedPaths.length) {
        await supabase.storage
          .from("property-photos")
          .remove(uploadedPaths);
      }

      if (propertyInserted) {
        await supabase
          .from("property_images")
          .delete()
          .eq("property_id", propertyId);

        await supabase
          .from("properties")
          .delete()
          .eq("id", propertyId);
      }

      setNotice(
        "Сбой на этапе " + saveStage + ": " +
          (error instanceof Error ? error.message : String(error))
      );
    } finally {
      setBusy(false);
    }
  }

  async function togglePublish(item: Listing) {
    setBusy(true);
    const next = !item.is_published;

    const { error } = await supabase
      .from("properties")
      .update({
        is_published: next,
        status: next ? "published" : "draft",
        published_at: next ? new Date().toISOString() : null,
      })
      .eq("id", item.id);

    if (error) {
      setNotice("Ошибка публикации: " + error.message);
    } else {
      setNotice(
        next ? "Объект опубликован." : "Публикация снята."
      );
      await loadItems();
    }

    setBusy(false);
  }

  async function logout() {
    await supabase.auth.signOut();
    setLoggedIn(false);
    setItems([]);
  }

  if (checking) {
    return <div className="p-10">Проверка авторизации...</div>;
  }

  if (!loggedIn) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#28171e] p-6">
        <form
          onSubmit={login}
          className="w-full max-w-md rounded-3xl bg-white p-8"
        >
          <h1 className="text-2xl font-bold text-[#781e38]">
            A.G.A. ESTATE
          </h1>

          <p className="mb-7 mt-2 text-sm text-gray-500">
            Вход в кабинет администратора
          </p>

          <label className="mb-2 block text-sm">Email</label>
          <input
            className={fieldClass + " mb-5"}
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />

          <label className="mb-2 block text-sm">Пароль</label>
          <input
            className={fieldClass + " mb-5"}
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />

          {notice && (
            <p className="mb-4 text-sm text-red-700">{notice}</p>
          )}

          <button
            disabled={busy}
            className="w-full rounded-xl bg-[#781e38] py-4 font-semibold text-white disabled:opacity-50"
          >
            {busy ? "Выполняется..." : "Войти"}
          </button>
        </form>
      </main>
    );
  }

  const progressPercent =
    progress.total > 0
      ? Math.round((progress.done / progress.total) * 100)
      : 0;

  return (
    <main className="min-h-screen bg-[#faf7f7] text-[#28171e]">
      <header className="flex items-center justify-between bg-[#28171e] px-6 py-5 text-white">
        <div>
          <h1 className="text-xl font-bold tracking-wider">
            A.G.A. ESTATE
          </h1>
          <p className="text-xs text-white/60">
            Кабинет администратора
          </p>
        </div>

        <button
          onClick={logout}
          className="rounded-full border border-white/30 px-4 py-2 text-sm"
        >
          Выйти
        </button>
      </header>

      <div inert={importing} aria-busy={importing} className="mx-auto grid max-w-6xl gap-8 px-5 py-10 lg:grid-cols-[1.4fr_1fr]">
        <form
          onSubmit={createProperty}
          className="space-y-5 rounded-2xl border bg-white p-6 shadow-sm"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-2xl font-bold">{editingId ? "Редактировать объект" : "Добавить объект"}</h2>
            {editingId && <button type="button" onClick={resetEditor} disabled={busy} className="rounded-lg border px-3 py-2 text-sm">Отменить</button>}
          </div>

          {!editingId && <section className="space-y-2 rounded-xl border p-3">
            <label className="block text-sm font-semibold">Импорт из Word
              <input className="mt-2 block" type="file" accept=".docx" disabled={busy || importing}
                onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void importWord(file); }} />
            </label>
            {imported && <>
              {roomReview && <p>{roomReview}</p>}
              <label className="block"><input type="checkbox" required checked={currencyChecked}
                onChange={event=>setCurrencyChecked(event.target.checked)} /> Подтверждаю цену в USD</label>
              <p className="text-sm text-green-800">Обработано фотографий: {files.length}. Оригиналы сохранены отдельно.</p>
              {originals.length > 0 && <button type="button" onClick={downloadOriginals}>Скачать оригиналы фото (ZIP)</button>}
            </>}
          </section>}
          <label className="block text-sm">
            Название объекта *
            <input
              className={fieldClass}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
            />
          </label>

          <label className="block text-sm">
            Категория *
            <select
              className={fieldClass}
              value={category}
              onChange={(event) =>
                setCategory(event.target.value as Category)
              }
            >
              <option value="sale">Продажа</option>
              <option value="rent">Аренда</option>
              <option value="newbuild">Новостройки</option>
              <option value="houses">Дома</option>
            </select>
          </label>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Срочность объявления</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {urgencyOptions.map((option) => (
                <label
                  key={option.value}
                  className={"flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-3 text-sm " + option.classes}
                >
                  <input
                    type="radio"
                    name="urgency"
                    value={option.value}
                    checked={urgency === option.value}
                    onChange={() => setUrgency(option.value)}
                    className="accent-current"
                  />
                  <span>{option.label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm">
              Район
              <select
                className={fieldClass}
                value={district}
                onChange={(event) => setDistrict(event.target.value)}
              >
                <option value="">Выбрать район</option>
                {districts.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
                <option value="Другой">Другой / не указан</option>
              </select>
            </label>

            <label className="text-sm">
              ЖК
              <input
                className={fieldClass}
                value={complex}
                onChange={(event) => setComplex(event.target.value)}
              />
            </label>

            <label className="text-sm">
              Адрес
              <input
                className={fieldClass}
                value={address}
                onChange={(event) => setAddress(event.target.value)}
              />
            </label>

            <label className="text-sm">
              Ориентир
              <input
                className={fieldClass}
                value={landmark}
                onChange={(event) => setLandmark(event.target.value)}
              />
            </label>

            <label className="text-sm">
              Комнаты
              <input
                className={fieldClass}
                type="number"
                min="0"
                value={rooms}
                onChange={(event) => setRooms(event.target.value)}
              />
            </label>

            <label className="text-sm">
              Площадь, м²
              <input
                className={fieldClass}
                type="number"
                min="0"
                step="0.1"
                value={area}
                onChange={(event) => setArea(event.target.value)}
              />
            </label>

            <label className="text-sm">
              Этаж
              <input
                className={fieldClass}
                type="number"
                min="0"
                value={floor}
                onChange={(event) => setFloor(event.target.value)}
              />
            </label>

            <label className="text-sm">
              Этажность дома
              <input
                className={fieldClass}
                type="number"
                min="0"
                value={totalFloors}
                onChange={(event) => setTotalFloors(event.target.value)}
              />
            </label>

            <label className="text-sm">
              Цена, USD *
              <input
                className={fieldClass}
                type="number"
                min="1"
                step="0.01"
                value={price}
                onChange={(event) => setPrice(event.target.value)}
                required
              />
            </label>

            <label className="text-sm">
              Состояние / ремонт
              <select
                className={fieldClass}
                value={condition}
                onChange={(event) => setCondition(event.target.value)}
              >
                <option value="">Выбрать состояние</option>
                {conditions.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-sm sm:col-span-2">
              Планировка
              <select
                className={fieldClass}
                value={layout}
                onChange={(event) => setLayout(event.target.value)}
              >
                <option value="">Выбрать планировку</option>
                {layouts.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block text-sm">
            Описание
            <textarea
              className={fieldClass + " min-h-28"}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm">
              Имя продавца
              <input
                className={fieldClass}
                value={sellerName}
                onChange={(event) => setSellerName(event.target.value)}
              />
            </label>

            <label className="text-sm">
              Телефон продавца
              <input
                className={fieldClass}
                value={sellerPhone}
                onChange={(event) => setSellerPhone(event.target.value)}
              />
            </label>
          </div>

          <div>
            <label className="block text-sm">
              Фотографии объекта *
              <input
                ref={photoInputRef}
                className="mt-2 block w-full rounded-xl border border-dashed border-[#b995a1] p-4 text-sm"
                type="file"
                accept="image/*"
                multiple
                onChange={choosePhotos}
              />
            </label>

            <p className="mt-2 text-xs text-gray-500">
              Первое фото используется обложкой карточки. Перемести нужный снимок стрелками на первое место.
            </p>
            <p className="mt-2 text-xs text-gray-500">
              {imported && files.length > 0 && (
                <span className="mb-2 block rounded-lg bg-green-50 px-3 py-2 font-semibold text-green-800">
                  ✓ Фото обработаны: {files.length}. Применены коррекция, обрезка и водяной знак A.G.A. Estate.
                </span>
              )}
              Сохранено: {existingPhotos.length}; новых выбрано: {files.length}; максимум 20.
            </p>
            {existingPhotos.length > 0 && (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {existingPhotos.map((photo, index) => (
                  <div key={photo.storage_path} className="overflow-hidden rounded-xl border border-[#eadde1] bg-white">
                    <img src={photo.url} alt={`Сохранённое фото ${index + 1}`} className="h-28 w-full object-cover" />
                    <div className="flex items-center gap-1 p-2 text-xs">
                      <button type="button" disabled={busy || index === 0} onClick={() => moveExistingPhoto(index, -1)} className="rounded border px-2 py-1 disabled:opacity-30">←</button>
                      <button type="button" disabled={busy || index === existingPhotos.length - 1} onClick={() => moveExistingPhoto(index, 1)} className="rounded border px-2 py-1 disabled:opacity-30">→</button>
                      <span className="flex-1">{index === 0 ? "Обложка" : "Фото " + (index + 1)}</span>
                      <button type="button" disabled={busy} onClick={() => removeExistingPhoto(index)} className="text-red-700">Удалить</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {files.length > 0 && (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {files.map((file, index) => (
                  <div
                    key={`${files[index]?.name ?? "photo"}-${index}`}
                    className="overflow-hidden rounded-xl border border-[#eadde1] bg-white"
                  >
                    <PhotoPreview
                      file={file}
                      alt={`Фото ${index + 1}`}
                    />

                    <div className="truncate p-2 text-xs">
                      {index + 1}. {files[index]?.name}{index === 0 ? " · Обложка" : ""}
                    </div>
                    {imported && <div className="px-2 pb-1 text-xs font-medium text-green-800">✓ Обработано</div>}

                    <div className="flex gap-1 px-2 pb-2">
                      <button
                        type="button"
                        disabled={index === 0 || busy}
                        onClick={() => movePhoto(index, -1)}
                        className="rounded border px-2 py-1 disabled:opacity-30"
                      >
                        ←
                      </button>

                      <button
                        type="button"
                        disabled={index === files.length - 1 || busy}
                        onClick={() => movePhoto(index, 1)}
                        className="rounded border px-2 py-1 disabled:opacity-30"
                      >
                        →
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => removePhoto(index)}
                        className="ml-auto rounded border border-red-200 px-2 py-1 text-red-700 disabled:opacity-30"
                      >
                        Удалить
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <label className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              disabled={imported}
              checked={publish}
              onChange={(event) => setPublish(event.target.checked)}
            />
            Опубликовать сразу после сохранения
          </label>

          {busy && progress.total > 0 && (
            <div className="rounded-xl border border-[#eadde1] p-3">
              <div className="mb-2 flex justify-between text-sm">
                <span>Загрузка фотографий</span>
                <strong>{progressPercent}%</strong>
              </div>

              <div className="h-2 overflow-hidden rounded-full bg-[#f1e5e9]">
                <div
                  className="h-full rounded-full bg-[#781e38] transition-all"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              <p className="mt-2 text-xs text-gray-500">
                Загружено {progress.done} из {progress.total}.
                До трёх файлов одновременно.
              </p>
            </div>
          )}

          {notice && (
            <p
              className="rounded-xl bg-[#f8edf0] p-3 text-sm"
              role="status"
            >
              {notice}
            </p>
          )}

          <button
            disabled={busy}
            className="w-full rounded-xl bg-[#781e38] px-5 py-4 font-semibold text-white disabled:opacity-50"
          >
            {busy
              ? "Сохраняем объект и фотографии..."
              : editingId ? "Сохранить изменения" : imported ? "Сохранить черновик" : "Сохранить объект"}
          </button>
        </form>

        <section className="rounded-2xl border bg-white p-6 shadow-sm">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-xl font-bold">Объявления</h2>

            <button
              onClick={loadItems}
              disabled={busy}
              className="text-sm text-[#8b304c] disabled:opacity-50"
            >
              Обновить
            </button>
          </div>

          {items.length === 0 && (
            <p className="text-sm text-gray-500">
              Объявлений пока нет.
            </p>
          )}

          <div className="space-y-3">
            {items.map((item) => {
              const urgencyOption = isUrgencyLevel(item.features?.urgency)
                ? getUrgencyOption(item.features.urgency)
                : null;
              return (
              <article
                key={item.id}
                className="rounded-xl border border-[#eadde1] p-4"
              >
                <p className="font-semibold">{item.title}</p>
                {urgencyOption && (
                  <span className={"mt-2 inline-block rounded-full px-2.5 py-1 text-xs font-semibold " + urgencyOption.badgeClasses}>
                    {urgencyOption.label}
                  </span>
                )}

                <p className="my-2 text-xs text-gray-500">
                  {item.is_published ? "Опубликовано" : "Черновик"}
                  {" · "}
                  {item.status}
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" disabled={busy} onClick={() => startEditing(item)} className="rounded-lg border px-3 py-2 text-xs">Редактировать</button>
                <button type="button" disabled={busy} onClick={() => deleteProperty(item)} className="rounded-lg border border-red-200 px-3 py-2 text-xs text-red-700">Удалить</button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => togglePublish(item)}
                  className="rounded-lg border border-[#8b304c] px-3 py-2 text-xs text-[#781e38] disabled:opacity-50"
                >
                  {item.is_published
                    ? "Снять с публикации"
                    : "Опубликовать"}
                </button>
                </div>
              </article>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}
