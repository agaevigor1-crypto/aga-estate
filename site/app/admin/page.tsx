
"use client";

import { offersRent, resolveDealType } from "../lib/deal-type";
import { ListingLocation } from "../components/LocationFields";
import { locationData, regions, locationText, resolveLocation } from "../lib/location";
import Link from "next/link";
import { catalogPhotoUrl } from "../lib/catalog-photo";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { supabase } from "../lib/supabase";
import { useAuthCaptcha } from "../components/AuthCaptcha";
import { useSiteLanguage } from "../components/SiteLanguage";
import { siteText } from "../lib/site-language";
import { getUrgencyOption, isUrgencyLevel, urgencyOptions, type UrgencyLevel } from "../lib/urgency";
import { isListingExpired } from "../lib/listing-expiry";
import { normalizeAmenities, propertyAmenities, type PropertyAmenityId } from "../lib/property-amenities";
import { cleanListingAddress, cleanListingLandmark, listingDisplayTitle } from "../lib/listing-display";
import { resolveDistrict } from "../lib/listing-districts";
import { readPropertyLocation, type PropertyLocation } from "../lib/property-location";
import { PropertyLocationField } from "../components/PropertyMap";
import { cleanFeatures, reviewed, identity } from "../lib/cadastre";
import CadastralReview from "./CadastralReview";
import { ListingOutboxButtons } from "../components/ListingOutbox";
import RemovalSurvey, { type RemovalAnswer } from "../components/RemovalSurvey";

type Listing = {
  id: string;
  title: string;
  category: string;
  deal_type: string;
  district: string | null;
  address: string | null;
  landmark: string | null;
  residential_complex: string | null;
  rooms: number | null;
  area: number | null;
  floor: number | null;
  total_floors: number | null;
  price: number | null;
  currency: string | null;
  condition: string | null;
  description: string | null;
  seller_name: string | null;
  seller_phone: string | null;
  is_published: boolean;
  status: string;
  created_at: string;
  published_at: string | null;
  features: Record<string, unknown> | null;
  coverUrl: string;
  galleryUrls: string[];
  property_images?: { storage_path: string; sort_order: number | null }[] | null;
};

type ExistingPhoto = {
  storage_path: string;
  sort_order: number | null;
  url: string;
};

type Category = "apartment-sale" | "apartment-rent" | "newbuild-sale" | "houses-sale" | "houses-rent" | "commercial-sale" | "commercial-rent";

function categoryFromDatabase(propertyCategory: string, dealType: string): Category {
  const deal = dealType === "rent" ? "rent" : "sale";
  if (propertyCategory === "commercial") return "commercial-" + deal as Category;
  if (propertyCategory === "house" || propertyCategory === "houses") return "houses-" + deal as Category;
  if (propertyCategory === "newbuild") return "newbuild-sale";
  return "apartment-" + deal as Category;
}

type JoymeeImportDraft = {
  data: Record<string, unknown>;
  images: string[];
  sourceKey: string;
};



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
const AGENCY_PHONE = "+998887519999";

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
  const [sessionIdentity, setSessionIdentity] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showResetForm, setShowResetForm] = useState(false);
  const [resetEmailSent, setResetEmailSent] = useState(false);
  const [recoveryMode, setRecoveryMode] = useState(false);
  const { language } = useSiteLanguage();
  const captcha = useAuthCaptcha(!checking && !recoveryMode && !loggedIn, showResetForm ? "admin-reset" : "admin-login");
  const captchaNotice = siteText(language, "Повторите проверку безопасности.", "Xavfsizlik tekshiruvini qaytaring.", "Retry security check.");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [items, setItems] = useState<Listing[]>([]);
  const [itemsLoaded, setItemsLoaded] = useState(false);
  const [previewItem, setPreviewItem] = useState<Listing | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [progress, setProgress] = useState({ done: 0, total: 0 });

  const photoInputRef = useRef<HTMLInputElement>(null);
  const propertyFormRef = useRef<HTMLFormElement>(null);

  const [title, setTitle] = useState("");
  const [urgency, setUrgency] = useState<UrgencyLevel>("standard");
  const [category, setCategory] = useState<Category>("apartment-sale");
  const [district, setDistrict] = useState("");
  const [location, setLocation] = useState<PropertyLocation | null>(null);
  const [cadastralNumber, setCadastralNumber] = useState("");
  const [reviewTarget, setReviewTarget] = useState<{id:string;identity:string;verified:boolean}|null>(null);
  const [savedFeatures, setSavedFeatures] = useState<Record<string, unknown>>({});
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
  const [sellerPhone, setSellerPhone] = useState(AGENCY_PHONE);
  const [contactMode, setContactMode] = useState<"agency" | "owner">("agency");
  const [sourceSellerPhone, setSourceSellerPhone] = useState("");
  const [mortgageAvailable, setMortgageAvailable] = useState(false);
  const [mortgageAmount, setMortgageAmount] = useState("");
  const [amenities, setAmenities] = useState<PropertyAmenityId[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [imported, setImported] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importNotice, setImportNotice] = useState("");
  const [currencyChecked, setCurrencyChecked] = useState(true);
  const [roomReview, setRoomReview] = useState("");
  const [originals, setOriginals] = useState<File[]>([]);
  // The extension may retry a delivery. A new delivery of the same property is allowed.
  const acceptedJoymeeKeys = useRef(new Set<string>());
  const [joymeeQueue, setJoymeeQueue] = useState<{key: string; draft: JoymeeImportDraft}[]>([]);
  const pendingJoymeeDraft = joymeeQueue[0];
  const [joymeeSourceKey, setJoymeeSourceKey] = useState("");
  const [autoSubmitJoymee, setAutoSubmitJoymee] = useState(false);

  async function importWord(file: File) {
    if (!window.confirm("Заполнить форму данными из Word и заменить выбранные фотографии?")) return;
    setImporting(true);
    setImportNotice("Читаем Word…");
    try {
      const {readListing, preparePhoto} = await import("./word-import");
      const draft = await readListing(file);
      const photos: File[] = [];
      for (const [i, image] of draft.images.entries()) {
        setImportNotice("Обработка фото " + (i + 1) + " из " + draft.images.length);
        photos.push(await preparePhoto(image, i));
      }
      resetEditor();
      setTitle(draft.title); setCategory(draft.category as Category);
      setUrgency(draft.urgency);
      setDistrict(resolveLocation(draft.districtText)?.label ?? "");
      setComplex(draft.complex); setAddress(draft.address); setLandmark(draft.landmark);
      setDescription(draft.description); setPrice(draft.price);
      setRooms(draft.rooms); setArea(draft.area); setFloor(draft.floor); setTotalFloors(draft.floors);
      const normalizedCondition = draft.condition.replace(/\s+/g, "").toLocaleLowerCase("ru");
      setCondition(conditions.find(value => value.replace(/\s+/g, "").toLocaleLowerCase("ru") === normalizedCondition) ?? "");
      setSellerName(draft.sellerName);
      setContactMode("agency"); setSourceSellerPhone(draft.phone);
      setSellerPhone(AGENCY_PHONE);
      setMortgageAvailable(draft.mortgageAvailable);
      setMortgageAmount(draft.mortgageAmount);
      setAmenities(draft.amenities);
      setRoomReview(draft.changedRooms && draft.rooms !== draft.changedRooms
        ? "Комнат по характеристикам " + draft.rooms + ", после перепланировки по описанию " + draft.changedRooms + ". Проверьте поле «Комнаты»." : "");
      setCurrencyChecked(draft.currencyConfirmed);
      setOriginals(draft.images); setFiles(photos); setImported(true);
      setImportNotice("Импорт завершён. Обработано фотографий: " + photos.length + ".");
    } catch (error) {
      setImportNotice(error instanceof Error ? error.message : "Не удалось прочитать Word.");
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

  const [publish, setPublish] = useState(true);
  const [removing, setRemoving] = useState<Listing | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingPublishedAt, setEditingPublishedAt] = useState<string | null>(null);
  const [existingPhotos, setExistingPhotos] = useState<ExistingPhoto[]>([]);
  const [removedPhotoPaths, setRemovedPhotoPaths] = useState<string[]>([]);

  const loadItems = useCallback(async () => {
    setItemsLoaded(false);
    const { data, error } = await supabase
      .from("properties")
      .select("id,title,category,deal_type,district,address,landmark,residential_complex,rooms,area,floor,total_floors,price,currency,condition,description,seller_name,seller_phone,is_published,status,created_at,published_at,features,property_images(storage_path,sort_order)")
      .order("created_at", { ascending: false });

    if (error) {
      setNotice("Ошибка загрузки объявлений: " + error.message);
      return;
    }

    setItems(((data ?? []) as unknown as Omit<Listing, "coverUrl" | "galleryUrls">[]).map((item) => {
      const photos = [...(item.property_images ?? [])].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
      const cover = photos[0];
      return {
        ...item,
        galleryUrls: photos.map((photo) => catalogPhotoUrl(photo.storage_path)),
        coverUrl: cover
          ? catalogPhotoUrl(cover.storage_path)
          : "",
      };
    }));
    setItemsLoaded(true);
  }, []);

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;

      const authenticated = data.session?.user.app_metadata?.aga_moderator === true;
      setSessionIdentity(data.session?.user.email || data.session?.user.phone || null);
      setLoggedIn(authenticated);
      setChecking(false);

      if (authenticated) void loadItems();
    });

    const { data: authListener } =
      supabase.auth.onAuthStateChange((event, session) => {
        if (event === "PASSWORD_RECOVERY") {
          setRecoveryMode(true);
          setNotice("");
        }

        const moderator = session?.user.app_metadata?.aga_moderator === true;
        setSessionIdentity(session?.user.email || session?.user.phone || null);
        setLoggedIn(moderator);

        if (moderator) void loadItems();
        else setItems([]);
      });

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, [loadItems]);

  useEffect(() => {
    const receiveJoymeeDraft = (event: MessageEvent) => {
      if (event.source !== window || event.origin !== window.location.origin || event.data?.type !== "AGA_JOYMEE_IMPORT") return;
      const key = event.data.key;
      const draft = event.data.draft as JoymeeImportDraft | undefined;
      if (typeof key !== "string" || !draft || !draft.data || !Array.isArray(draft.images) ||
          draft.images.length < 1 || draft.images.length > 10 || typeof draft.sourceKey !== "string") return;
      if (key && acceptedJoymeeKeys.current.has(key)) {
        window.postMessage({type:"AGA_JOYMEE_DRAFT_ACCEPTED", key}, window.location.origin);
        return;
      }
      setJoymeeQueue(queue => queue.some(item => item.key === key) ? queue : [...queue, {key, draft}]);
    };
    window.addEventListener("message", receiveJoymeeDraft);
    return () => window.removeEventListener("message", receiveJoymeeDraft);
  }, []);

  useEffect(() => {
    if (!pendingJoymeeDraft || !loggedIn || !itemsLoaded || busy || importing || joymeeSourceKey) return;
    const {key, draft} = pendingJoymeeDraft;
    const value = (name:string) => String(draft.data[name] ?? "").trim();
    const importedTitle = value("title");
    const importedArea = value("area");
    const importedFloor = value("floor");
    const importedFloors = value("floors");
    const importedPrice = value("price");
    (async () => {
      setImporting(true);
      setImportNotice("Joymee: проверяю и обрабатываю фотографии…");
      try {
        const {preparePhoto} = await import("./word-import");
        const photos: File[] = [];
        for (const [index, source] of draft.images.entries()) {
          if (typeof source !== "string" || !source.startsWith("data:image/jpeg;base64,")) throw new Error("В переданном альбоме есть неподдерживаемое фото.");
          const response = await fetch(source);
          const blob = await response.blob();
          const original = new File([blob], `joymee-${index + 1}.jpg`, {type:"image/jpeg"});
          photos.push(await preparePhoto(original, index));
        }
        const categoryText = value("category");
        const rentDetected = /^(?:аренда|rent)$/i.test(String(draft.data.deal_type ?? "").trim()) || offersRent(value("description"));
        const nextCategory: Category = categoryText === "commercial" ? (rentDetected ? "commercial-rent" : "commercial-sale")
          : categoryText === "newbuild" ? (rentDetected ? "apartment-rent" : "apartment-sale")
            : categoryText === "houses" ? (rentDetected ? "houses-rent" : "houses-sale")
              : categoryText === "rent" || rentDetected ? "apartment-rent" : "apartment-sale";
        const nextDistrict = resolveLocation(value("city"))?.label || resolveLocation(value("district"))?.label || resolveDistrict(value("district")) ||
          resolveDistrict(value("address"), value("landmark"), importedTitle, value("description"), value("jk"));
        resetEditor();
        setTitle(importedTitle);
        setCategory(nextCategory);
        setUrgency("standard");
        setDistrict(nextDistrict);
        setComplex(value("jk"));
        setAddress(value("address"));
        setLandmark(value("landmark"));
        setRooms(value("rooms"));
        setArea(importedArea);
        setFloor(importedFloor);
        setTotalFloors(importedFloors);
        setPrice(importedPrice);
        const repairText = value("repair").replace(/\s+/g, "").toLocaleLowerCase("ru");
        setCondition(conditions.find(item => item.replace(/\s+/g, "").toLocaleLowerCase("ru") === repairText) ?? "");
        setDescription(value("description"));
        setSellerName("");
        setContactMode("agency");
        setSellerPhone(AGENCY_PHONE);
        setSourceSellerPhone("");
        setMortgageAvailable(/^(?:да|есть|доступна|доступно|ипотека|рассрочка)/i.test(value("mortgage")));
        setMortgageAmount(value("mortgageAmount"));
        setCurrencyChecked(value("currencyConfirmed") === "true");
        setPublish(true);
        setFiles(photos);
        setImported(true);
        setOriginals([]);
        setJoymeeSourceKey(draft.sourceKey);
        setNotice("Joymee: объявление и фото перенесены в кабинет. Проверяю обязательные поля перед публикацией…");
        setAutoSubmitJoymee(true);
        if (key) acceptedJoymeeKeys.current.add(key);
        window.postMessage({type:"AGA_JOYMEE_DRAFT_ACCEPTED", key}, window.location.origin);
      } catch (error) {
        setNotice("Joymee: не удалось обработать импорт. " + (error instanceof Error ? error.message : "Повторите передачу из Joymee."));
      } finally {
        setJoymeeQueue(queue => queue.filter(item => item.key !== key));
        setImporting(false); setImportNotice("");
      }
    })();
  }, [pendingJoymeeDraft, loggedIn, itemsLoaded, busy, importing, joymeeSourceKey]);

  useEffect(() => {
    if (!autoSubmitJoymee) return;
    setAutoSubmitJoymee(false);
    const missing = [
      !title.trim() ? "название" : "",
      !resolveLocation(district) ? "район" : "",
      !area || Number(area) <= 0 ? "площадь" : "",
      !floor || Number(floor) < 0 ? "этаж" : "",
      !totalFloors || Number(totalFloors) <= 0 ? "этажность дома" : "",
      !price || Number(price) <= 0 ? "подтверждённую цену" : "",
      files.length === 0 ? "фотографии" : "",
      !currencyChecked ? "подтверждение цены в у.е." : "",
    ].filter(Boolean);
    if (missing.length) {
      setNotice("Joymee: форма заполнена, публикация остановлена — проверь/дополни: " + missing.join(", ") + ".");
      return;
    }
    requestAnimationFrame(() => propertyFormRef.current?.requestSubmit());
  }, [autoSubmitJoymee, title, district, area, floor, totalFloors, price, files, currencyChecked]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return;
    const captchaOpts = captcha.take();
    if (captchaOpts === null) { captcha.reset(); setNotice(captchaNotice); return; }
    setBusy(true);
    setNotice("");

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
        ...(captcha.enabled ? { options: { captchaToken: captchaOpts.captchaToken } } : {}),
      });

      if (error) {
        setNotice("Не удалось войти: " + error.message);
      } else if (data.user?.app_metadata?.aga_moderator !== true) {
        setLoggedIn(false);
        setNotice("У этого аккаунта нет роли модератора A.G.A. Estate. Обратитесь к владельцу сайта.");
      } else {
        setLoggedIn(true);
        await loadItems();
        setNotice("Вход выполнен.");
      }

    } catch {
      setNotice(siteText(language, "Не удалось выполнить запрос.", "So‘rov bajarilmadi.", "Could not complete the request."));
    } finally { if (captcha.enabled) captcha.reset(); setBusy(false); }
  }

  async function requestPasswordReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return;
    const captchaOpts = captcha.take();
    if (captchaOpts === null) { captcha.reset(); setNotice(captchaNotice); return; }
    setBusy(true);
    setNotice("");
    setResetEmailSent(false);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: window.location.origin + "/admin",
        captchaToken: captchaOpts.captchaToken,
      });

      if (error) {
        setNotice("Не удалось отправить ссылку: " + error.message);
      } else {
        setResetEmailSent(true);
      }

    } catch {
      setNotice(siteText(language, "Не удалось выполнить запрос.", "So‘rov bajarilmadi.", "Could not complete the request."));
    } finally { if (captcha.enabled) captcha.reset(); setBusy(false); }
  }

  async function saveRecoveredPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (newPassword !== confirmNewPassword) {
      setNotice("Пароли не совпадают.");
      return;
    }

    setBusy(true);
    setNotice("");

    const { data, error } = await supabase.auth.updateUser({ password: newPassword });

    if (error) {
      setNotice("Не удалось изменить пароль: " + error.message);
    } else {
      setPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      setRecoveryMode(false);
      const moderator = data.user?.app_metadata?.aga_moderator === true;
      setLoggedIn(moderator);
      setNotice("Пароль обновлён.");
      if (moderator) await loadItems();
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

  function makeExistingPhotoCover(index: number) {
    setExistingPhotos((current) => {
      if (index <= 0 || index >= current.length) return current;
      const next = [...current];
      next.unshift(...next.splice(index, 1));
      return next;
    });
  }

  async function startEditing(item: Listing) {
    setBusy(true);
    setNotice("");
    try {
      const { data, error } = await supabase
        .from("properties")
        .select("id,title,category,deal_type,district,address,landmark,residential_complex,rooms,area,floor,total_floors,price,currency,condition,description,features,seller_name,seller_phone,is_published,created_at,published_at,property_images(storage_path,sort_order)")
        .eq("id", item.id)
        .single();
      if (error) throw error;

      const dbCategory = categoryFromDatabase(data.category, data.deal_type);
      const featureData = (data.features ?? {}) as Record<string, unknown>;
      setSavedFeatures(cleanFeatures(featureData));
      setReviewTarget({id:item.id,identity:identity(data),verified:reviewed(data)});
      const {data:linked}=await supabase.from("property_submissions").select("payload").eq("published_property_id",item.id).eq("status","published").maybeSingle();
      setLocation(readPropertyLocation("location" in featureData ? featureData.location : linked?.payload?.location));
      const supplied=linked?.payload?.cadastral_number;
      setCadastralNumber(typeof supplied==="string"?supplied:"");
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
      const savedContactMode = featureData.contact_mode === "owner"
        ? "owner"
        : featureData.contact_mode === "agency"
          ? "agency"
          : data.seller_phone && data.seller_phone.replace(/\D/g, "") !== AGENCY_PHONE.replace(/\D/g, "")
            ? "owner"
            : "agency";
      setContactMode(savedContactMode);
      setSourceSellerPhone(typeof featureData.source_seller_phone === "string"
        ? featureData.source_seller_phone
        : savedContactMode === "owner" ? data.seller_phone ?? "" : "");
      setSellerPhone(data.seller_phone || AGENCY_PHONE);
      setMortgageAvailable(featureData.mortgage_available === true);
      setMortgageAmount(featureData.mortgage_amount == null ? "" : String(featureData.mortgage_amount));
      setAmenities(normalizeAmenities(featureData.amenities));
      setEditingPublishedAt(data.is_published ? data.published_at ?? data.created_at ?? null : null);
    setImported(false); setOriginals([]); setRoomReview("");
      setPublish(Boolean(data.is_published));
      const photos = [...(data.property_images ?? [])]
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
        .map((photo) => ({
          storage_path: photo.storage_path,
          sort_order: photo.sort_order,
          url: catalogPhotoUrl(photo.storage_path),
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
    setImportNotice("");
    setEditingId(null);
    setEditingPublishedAt(null);
    setExistingPhotos([]);
    setRemovedPhotoPaths([]);
    setFiles([]);
    setTitle(""); setUrgency("standard"); setCategory("apartment-sale"); setDistrict(""); setAddress("");
    setLocation(null); setCadastralNumber(""); setSavedFeatures({});
    setLandmark(""); setComplex(""); setRooms(""); setArea("");
    setFloor(""); setTotalFloors(""); setPrice(""); setCondition("");
    setLayout(""); setDescription(""); setSellerName(""); setSellerPhone(AGENCY_PHONE);
    setContactMode("agency"); setSourceSellerPhone("");
    setMortgageAvailable(false); setMortgageAmount(""); setAmenities([]); setCurrencyChecked(true);
    setJoymeeSourceKey("");
    setPublish(true);
    if (photoInputRef.current) photoInputRef.current.value = "";
  }

  async function deleteProperty(item: Listing, answer: RemovalAnswer) {
    setRemoving(null);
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

      // Ответ опроса не должен мешать удалению: запись в журнале уже сделала база.
      await supabase.rpc("submit_removal_survey", { target: String(item.id), answer_reason: answer.reason, answer_issues: answer.issues, answer_comment: answer.comment });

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

  function makePhotoCover(index: number) {
    setFiles((current) => {
      if (index <= 0 || index >= current.length) return current;
      const next = [...current];
      next.unshift(...next.splice(index, 1));
      return next;
    });
  }

  async function createProperty(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");

    if (regions.some(r=>r.id===district)) {
      setNotice("Выберите город или район.");
      return;
    }
    if (!title.trim()) {
      setNotice("Укажи название объекта.");
      return;
    }

    if (!resolveLocation(district) && !(editingId && district && items.find(i=>i.id===editingId)?.district===district)) {
      setNotice("Выберите район Ташкента или город области.");
      return;
    }

    if (editingId && (!price || Number(price) <= 0)) {
      setNotice("Укажи корректную цену.");
      return;
    }

    if (!editingId) {
      const missing = [
        !area || Number(area) <= 0 ? "площадь" : "",
        !floor || Number(floor) < 0 ? "этаж" : "",
        !totalFloors || Number(totalFloors) <= 0 ? "этажность дома" : "",
        !price || Number(price) <= 0 ? "подтверждённую цену" : "",
      ].filter(Boolean);
      if (floor && totalFloors && Number(floor) > Number(totalFloors)) {
        setNotice("Этаж не может быть выше этажности дома.");
        return;
      }
      if (missing.length) {
        setNotice("Нельзя сохранить объявление без данных: " + missing.join(", ") + ". Проверь Word или заполни поля вручную.");
        return;
      }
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
      const dbCategory = category.startsWith("houses-")
        ? "house"
        : category.startsWith("newbuild-")
          ? "newbuild"
          : category.startsWith("commercial-")
            ? "commercial"
            : "apartment";


      const propertyPayload = {
          title: title.trim(),
          category: dbCategory,
          deal_type: resolveDealType(category.endsWith("-rent") ? "rent" : "sale", Number(price), "USD", dbCategory),
          status: publish ? "published" : "draft",
          district: resolveLocation(district)?.label || district || null,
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
          features: {
            ...savedFeatures,
            location,
            smart_location: locationData(district),
            layout: layout || null,
            urgency,
            joymee_source_key: joymeeSourceKey || null,
            contact_mode: contactMode,
            source_seller_phone: sourceSellerPhone || null,
            mortgage_available: mortgageAvailable,
            mortgage_amount: mortgageAvailable && mortgageAmount ? Math.round(Number(mortgageAmount)) : null,
            amenities,
          },
          seller_name: sellerName || null,
          seller_phone: sellerPhone || null,
          is_published: publish,
          published_at: publish
            ? (editingId ? editingPublishedAt : null) ?? new Date().toISOString()
            : null,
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
      setUrgency("standard");
      setCategory("apartment-sale");
      setDistrict("");
      setLocation(null);
      setCadastralNumber("");
      setSavedFeatures({});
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
      setSellerPhone(AGENCY_PHONE);
      setContactMode("agency");
      setSourceSellerPhone("");
      setMortgageAvailable(false);
      setMortgageAmount("");
      setAmenities([]);
      setCurrencyChecked(true);
      setFiles([]);
      setJoymeeSourceKey("");
    setImported(false); setOriginals([]); setRoomReview("");
      setPublish(true);
      setEditingId(null);
      setEditingPublishedAt(null);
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

      const message = error && typeof error === "object" && "message" in error ? String(error.message) : String(error);
      const code = error && typeof error === "object" && "code" in error ? String(error.code || "") : "";
      const explanation = code === "42501"
        ? "Supabase запретил запись по правилам доступа. Проверьте роль модератора и политики RLS для таблицы. "
        : "";
      setNotice("Сбой на этапе " + saveStage + ". " + explanation + "Техническая ошибка: " + message + (code ? ` (код ${code})` : ""));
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

  async function renewListing(item: Listing) {
    setBusy(true);
    const { error } = await supabase.from("properties").update({
      is_published: true,
      status: "published",
      published_at: new Date().toISOString(),
    }).eq("id", item.id);
    if (error) setNotice("Не удалось возобновить объявление: " + error.message);
    else { setNotice("Объявление снова опубликовано на следующие 2 месяца."); await loadItems(); }
    setBusy(false);
  }

  async function logout() {
    await supabase.auth.signOut();
    acceptedJoymeeKeys.current.clear();
    setJoymeeQueue([]);
    setLoggedIn(false);
    setItems([]);
  }

  if (checking) {
    return <div className="p-10">Проверка авторизации...</div>;
  }

  if (recoveryMode) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#28171e] p-6">
        <form
          onSubmit={saveRecoveredPassword}
          className="w-full max-w-md space-y-4 rounded-3xl bg-white p-8"
        >
          <h1 className="text-2xl font-bold text-[#781e38]">A.G.A. ESTATE</h1>
          <p className="text-sm text-gray-500">Создайте новый пароль для входа.</p>
          <label className="block text-sm">Новый пароль
            <input
              className={fieldClass}
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
            />
          </label>
          <label className="block text-sm">Повторите новый пароль
            <input
              className={fieldClass}
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              value={confirmNewPassword}
              onChange={(event) => setConfirmNewPassword(event.target.value)}
            />
          </label>
          {notice && <p className="rounded-xl bg-[#f8edf0] p-3 text-sm" role="status">{notice}</p>}
          <button
            disabled={busy}
            className="w-full rounded-xl bg-[#781e38] py-4 font-semibold text-white disabled:opacity-50"
          >
            {busy ? "Сохраняем..." : "Сохранить новый пароль"}
          </button>
        </form>
      </main>
    );
  }

  if (!loggedIn) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#28171e] p-6">
        <form
          onSubmit={showResetForm ? requestPasswordReset : login}
          className="w-full max-w-md rounded-3xl bg-white p-8"
        >
          <h1 className="text-2xl font-bold text-[#781e38]">
            A.G.A. ESTATE
          </h1>

          <p className="mb-7 mt-2 text-sm text-gray-500">
            {showResetForm ? "Восстановление доступа" : "Вход в кабинет администратора"}
          </p>
          {sessionIdentity && !showResetForm && <p role="status" className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Вы вошли как {sessionIdentity}. У аккаунта нет роли модератора. Войдите под аккаунтом администратора.</p>}

          <label className="mb-2 block text-sm">Email</label>
          <input
            className={fieldClass + " mb-5"}
            type="email"
            name="email"
            autoComplete="username"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />

          {!showResetForm && (
            <>
              <label className="mb-2 block text-sm">Пароль</label>
              <input
                className={fieldClass + " mb-2"}
                type="password"
                name="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <button
                type="button"
                className="mb-5 text-sm text-[#781e38] underline"
                onClick={() => { setShowResetForm(true); setNotice(""); setResetEmailSent(false); }}
              >
                Забыли пароль?
              </button>
            </>
          )}

          {showResetForm && (
            <p className="mb-5 text-sm text-gray-500">
              Введите email. Если он зарегистрирован, мы отправим ссылку для сброса пароля.
            </p>
          )}

          {notice && (
            <p className={(resetEmailSent ? "text-green-700 " : "text-red-700 ") + "mb-4 text-sm"} role="status">
              {resetEmailSent
                ? "Если аккаунт с таким email существует, письмо для сброса отправлено. Проверьте входящие и папку «Спам»."
                : notice}
            </p>
          )}

          {captcha.widget}
          <button
            disabled={busy || captcha.blocked}
            className="w-full rounded-xl bg-[#781e38] py-4 font-semibold text-white disabled:opacity-50"
          >
            {busy
              ? "Выполняется..."
              : showResetForm
                ? resetEmailSent ? "Отправить ещё раз" : "Отправить ссылку"
                : "Войти"}
          </button>

          {showResetForm && (
            <button
              type="button"
              className="mt-4 w-full text-sm text-[#781e38] underline"
              onClick={() => { setShowResetForm(false); setResetEmailSent(false); setNotice(""); }}
            >
              Назад ко входу
            </button>
          )}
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
          <h1 className="flex items-baseline gap-2 text-xl font-bold tracking-wider">
            <Link href="/" aria-label="A.G.A. Estate — на главную" className="hover:underline focus-visible:underline">
              A.G.A. ESTATE
            </Link>
            <span className="text-sm font-semibold tracking-normal text-[#ff6b73]">/ ETAGI</span>
          </h1>
          <p className="text-xs text-white/60">
            Кабинет администратора · <span className="text-green-300">Вы вошли</span>{sessionIdentity ? " · " + sessionIdentity : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3">
        <Link href="/" className="rounded-full border border-white/30 px-4 py-2 text-sm">
          На сайт
        </Link>
        <Link href="/admin/stats" className="rounded-full border border-white/30 px-4 py-2 text-sm">
          Статистика объявлений
        </Link>
        <Link href="/admin/visits" className="rounded-full border border-white/30 px-4 py-2 text-sm">
          Посещения сайта
        </Link>
        <Link href="/admin/channel" className="rounded-full border border-white/30 px-4 py-2 text-sm">Канал</Link>
        <Link href="/admin/journal" className="rounded-full border border-white/30 px-4 py-2 text-sm">Журнал</Link>
        <a href="/podbor" className="rounded-full border border-white/30 px-4 py-2 text-sm">Подбор квартир</a>
        <Link href="/admin/instagram-news" className="rounded-full border border-white/30 px-4 py-2 text-sm">Новости в Instagram</Link>
        <Link href="/admin/bulk-import" className="rounded-full border border-white/30 px-4 py-2 text-sm">Массовый импорт</Link>
        <Link href="/admin/banners" className="rounded-full border border-white/30 px-4 py-2 text-sm">
          Реклама / Баннеры
        </Link>
        <button
          onClick={logout}
          className="rounded-full border border-white/30 px-4 py-2 text-sm"
        >
          Выйти
        </button>
        </div>
      </header>

      {removing && <RemovalSurvey title={removing.title} action="Удалить" onCancel={() => setRemoving(null)} onConfirm={(answer) => void deleteProperty(removing, answer)} />}
      <div inert={importing} aria-busy={importing} className="mx-auto grid max-w-6xl gap-8 px-5 py-10 lg:grid-cols-[1.4fr_1fr]">
        <form
          ref={propertyFormRef}
          data-aga-admin-ready={itemsLoaded ? "true" : "false"}
          onSubmit={createProperty}
          className="space-y-5 rounded-2xl border bg-white p-6 shadow-sm"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-2xl font-bold">{editingId ? "Редактировать объект" : "Добавить объект"}</h2>
            {editingId && <button type="button" onClick={resetEditor} disabled={busy} className="rounded-lg border px-3 py-2 text-sm">Отменить</button>}
            <button
              type="button"
              disabled={busy || importing}
              onClick={() => {
                if (!window.confirm("Сбросить поля и выбранные фотографии? Сохранённые объявления останутся без изменений.")) return;
                resetEditor();
                setNotice("");
              }}
              className="rounded-lg border border-[#8b304c] px-3 py-2 text-sm text-[#781e38] disabled:opacity-50"
            >
              {editingId ? "Сбросить форму" : "Очистить форму"}
            </button>
          </div>

          {!editingId && <section className="space-y-2 rounded-xl border p-3">
            <label className="block text-sm font-semibold">Импорт из Word
              <input className="mt-2 block" type="file" accept=".docx" disabled={busy || importing}
                onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; if (file) { setImportNotice(""); void importWord(file); } }} />
            </label>
            {importNotice && <p className="rounded-lg bg-[#f8edf0] p-2 text-sm" role="status" aria-live="polite">{importNotice}</p>}
            {imported && <>
              {roomReview && <p>{roomReview}</p>}
              <label className="block"><input type="checkbox" className="h-5 w-5 accent-[#781e38]" required checked={currencyChecked}
                onChange={event=>{ setCurrencyChecked(event.target.checked); if (event.target.checked && joymeeSourceKey) setAutoSubmitJoymee(true); }} /> Подтверждаю цену в у.е.</label>
              <p className="text-sm text-green-800">{joymeeSourceKey ? `Из Joymee передано и обработано фото: ${files.length}.` : `Обработано фотографий: ${files.length}. Оригиналы сохранены отдельно.`}</p>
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
              <option value="apartment-sale">Квартира / продажа</option>
              <option value="apartment-rent">Квартира / аренда</option>
              <option value="newbuild-sale">Новостройка / продажа</option>
              <option value="houses-sale">Дом / продажа</option>
              <option value="houses-rent">Дом / аренда</option>
              <option value="commercial-sale">Коммерческое помещение / продажа</option>
              <option value="commercial-rent">Коммерческое помещение / аренда</option>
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
            <ListingLocation className={fieldClass} value={district} change={value=>{setDistrict(value);setLocation(null)}} />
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
              Номер для сверки после сохранения. Не публикуется. При редактировании сверка сбрасывается.
              <input className={fieldClass} maxLength={48} value={cadastralNumber} onChange={(event) => setCadastralNumber(event.target.value)} />
            </label>
            <PropertyLocationField value={location} onChange={setLocation} />
            {editingId && reviewTarget?.id===editingId && (reviewTarget.verified || (cadastralNumber.trim() && address.trim())) &&
              address === items.find((item) => item.id === editingId)?.address && (
                <CadastralReview key={editingId + cadastralNumber + address} id={editingId} number={cadastralNumber.trim()} address={address}
                  expected={reviewTarget.identity} verified={reviewTarget.verified} disabled={busy} />
              )}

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
              Площадь, м² *
              <input
                className={fieldClass}
                type="number"
                min="0"
                step="0.1"
                required
                value={area}
                onChange={(event) => setArea(event.target.value)}
              />
            </label>

            <label className="text-sm">
              Этаж *
              <input
                className={fieldClass}
                type="number"
                min="0"
                required
                value={floor}
                onChange={(event) => setFloor(event.target.value)}
              />
            </label>

            <label className="text-sm">
              Этажность дома *
              <input
                className={fieldClass}
                type="number"
                min="1"
                required
                value={totalFloors}
                onChange={(event) => setTotalFloors(event.target.value)}
              />
            </label>

            <label className="text-sm">
              Цена, у.е. *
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

            <div className="rounded-xl border-2 border-[#781e38] bg-[#fff9fb] p-4 sm:col-span-2">
              <label className="flex items-center gap-3 text-base font-bold text-[#421222]">
                <input type="checkbox" className="h-5 w-5 accent-[#781e38]" checked={mortgageAvailable}
                  onChange={(event) => { setMortgageAvailable(event.target.checked); if (!event.target.checked) setMortgageAmount(""); }} />
                ИПОТЕКА ДОСТУПНА
              </label>
              <p className="mt-1 text-xs text-[#806b74]">Полная цена квартиры и сумма, проходящая под ипотеку, — разные значения.</p>
              {mortgageAvailable && <label className="mt-3 block text-sm font-semibold">
                Сумма под ипотеку, у.е.
                <input className={fieldClass} type="number" min="1" max={price || undefined} value={mortgageAmount}
                  onChange={(event) => setMortgageAmount(event.target.value)} placeholder="Необязательно" />
              </label>}
            </div>

            <fieldset className="rounded-xl border border-[#eadde1] p-4 sm:col-span-2">
              <legend className="px-1 text-sm font-semibold">Удобства объекта</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {propertyAmenities.map((item) => <label key={item.id} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={amenities.includes(item.id)} onChange={() => setAmenities((current) => current.includes(item.id)
                    ? current.filter((value) => value !== item.id)
                    : [...current, item.id])} />
                  {item.label}
                </label>)}
              </div>
            </fieldset>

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

            <div className="rounded-xl border border-[#eadde1] bg-[#fffafb] p-4 sm:col-span-2">
              <p className="mb-3 text-sm font-semibold">Кто принимает звонки?</p>
              <div className="flex flex-wrap gap-4 text-sm">
                <label className="flex items-center gap-2"><input type="radio" name="contactMode" checked={contactMode === "agency"} onChange={() => { setContactMode("agency"); setSellerPhone(AGENCY_PHONE); }} />Агентство A.G.A. Estate</label>
                <label className="flex items-center gap-2"><input type="radio" name="contactMode" checked={contactMode === "owner"} onChange={() => { setContactMode("owner"); setSellerPhone(sourceSellerPhone); }} />Собственник</label>
              </div>
              {sourceSellerPhone && <p className="mt-3 text-xs text-[#806b74]">Из Word извлечён контакт собственника: <strong>{sourceSellerPhone}</strong>. Он не будет опубликован, пока не выбран контакт собственника.
                {contactMode === "agency" && <button type="button" className="ml-2 text-[#781e38] underline" onClick={() => { setContactMode("owner"); setSellerPhone(sourceSellerPhone); }}>Использовать этот номер</button>}
              </p>}
              <label className="mt-3 block text-sm">
                {contactMode === "agency" ? "Телефон агентства" : "Телефон собственника"}
                <input className={fieldClass} value={sellerPhone}
                  onChange={(event) => { setSellerPhone(event.target.value); if (contactMode === "owner") setSourceSellerPhone(event.target.value); }} required />
              </label>
            </div>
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
                      {index > 0 && <button type="button" disabled={busy} onClick={() => makeExistingPhotoCover(index)} className="rounded border border-[#8b304c] px-2 py-1 text-[#781e38] disabled:opacity-50">Сделать главным</button>}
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
                      {index > 0 && <button type="button" disabled={busy} onClick={() => makePhotoCover(index)} className="rounded border border-[#8b304c] px-2 py-1 text-xs text-[#781e38] disabled:opacity-50">Сделать главным</button>}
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
              className="h-5 w-5 accent-[#781e38]"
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
              : editingId ? "Сохранить изменения" : publish ? "Сохранить и опубликовать" : imported ? "Сохранить черновик" : "Сохранить объект"}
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
              const expired = item.is_published && isListingExpired(item.published_at, item.created_at);
              return (
              <article
                key={item.id}
                className="rounded-xl border border-[#eadde1] p-4"
              >
                <button type="button" onClick={() => setPreviewItem(item)} className="grid w-full grid-cols-[96px_1fr] items-center gap-3 rounded-lg text-left hover:bg-[#fff9fb]">
                  {item.coverUrl
                    ? <img src={item.coverUrl} alt={"Главное фото: " + item.title} className="h-20 w-24 rounded-lg object-cover" />
                    : <span className="flex h-20 w-24 items-center justify-center rounded-lg bg-[#f7eef1] text-center text-[11px] text-[#806b74]">Фото не загружено</span>}
                  <span className="font-semibold">
                    {item.title}
                    <span className="mt-1 block text-base font-bold text-[#781e38]">{item.price == null ? "Цена не указана" : `${Number(item.price).toLocaleString("ru-RU")} ${item.currency === "UZS" ? "сум" : "у.е."}`}</span>
                    <span className="mt-1 block text-xs font-normal text-[#781e38]">Нажми, чтобы посмотреть</span>
                  </span>
                </button>
                {urgencyOption && (
                  <span className={"mt-2 inline-block rounded-full px-2.5 py-1 text-xs font-semibold " + urgencyOption.badgeClasses}>
                    Срочность: {urgencyOption.label}
                  </span>
                )}

                <p className="my-2 text-xs text-gray-500">
                  {expired ? "В архиве · срок 2 месяца истёк" : item.is_published ? "Опубликовано" : `Черновик · ${item.status}`}
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" disabled={busy} onClick={() => startEditing(item)} className="rounded-lg border px-3 py-2 text-xs">Редактировать</button>
                <button type="button" disabled={busy} onClick={() => setRemoving(item)} className="rounded-lg border border-red-200 px-3 py-2 text-xs text-red-700">Удалить</button>
                {expired ? (
                  <label className="flex items-center gap-2 rounded-lg border border-green-300 px-3 py-2 text-xs font-semibold text-green-800">
                    <input type="checkbox" disabled={busy} onChange={(event) => { if (event.target.checked) void renewListing(item); }} />
                    Возобновить на 2 месяца
                  </label>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => togglePublish(item)}
                    className="rounded-lg border border-[#8b304c] px-3 py-2 text-xs text-[#781e38] disabled:opacity-50"
                  >
                    {item.is_published ? "Снять с публикации" : "Опубликовать"}
                  </button>
                )}
                </div>
                <div className="mt-2"><ListingOutboxButtons id={item.id} /></div>
              </article>
              );
            })}
          </div>
        </section>
      </div>

      {previewItem && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4" onClick={() => setPreviewItem(null)} role="presentation">
        <section role="dialog" aria-modal="true" aria-label={"Предпросмотр: " + listingDisplayTitle(previewItem)} onClick={(event) => event.stopPropagation()} className="relative max-h-[90vh] w-full max-w-xl overflow-auto rounded-2xl bg-white p-5 shadow-2xl">
          <button type="button" onClick={() => setPreviewItem(null)} aria-label="Закрыть предпросмотр" className="absolute right-4 top-3 rounded-full bg-white/90 px-3 py-1 text-2xl">×</button>
          {previewItem.coverUrl
            ? <img src={previewItem.coverUrl} alt={"Главное фото: " + previewItem.title} className="h-64 w-full rounded-xl object-cover" />
            : <div className="flex h-48 items-center justify-center rounded-xl bg-[#f7eef1] text-sm text-[#806b74]">Фото не загружено</div>}
          {previewItem.galleryUrls.length > 1 && <div className="mt-2 grid grid-cols-4 gap-2">{previewItem.galleryUrls.slice(1).map((url, index) => <img key={url + index} src={url} alt={`Фото объявления ${index + 2}`} className="h-20 w-full rounded-lg object-cover" />)}</div>}
          <h2 className="mt-4 break-words text-xl font-bold">{listingDisplayTitle(previewItem)}</h2>
          <p className="mt-2 text-sm text-[#806b74]">{isListingExpired(previewItem.published_at, previewItem.created_at) ? "В архиве · срок размещения 2 месяца истёк" : previewItem.is_published ? "Опубликовано" : "Черновик"}</p>
          {isUrgencyLevel(previewItem.features?.urgency) && <p className="mt-2 text-sm font-semibold">Срочность: {getUrgencyOption(previewItem.features.urgency).label}</p>}
          <p className="mt-3 text-lg font-bold text-[#781e38]">{previewItem.price == null ? "Цена не указана" : `${Number(previewItem.price).toLocaleString("ru-RU")} ${previewItem.currency === "UZS" ? "сум" : "у.е."}`}</p>
          <dl className="mt-4 grid grid-cols-1 gap-x-4 gap-y-3 rounded-xl bg-[#fcf8fa] p-4 text-sm sm:grid-cols-2">
            <div><dt className="text-[#806b74]">Категория</dt><dd className="mt-1 font-medium">{previewItem.deal_type || previewItem.category || "—"}</dd></div>
            <div><dt className="text-[#806b74]">ЖК</dt><dd className="mt-1 font-medium">{previewItem.residential_complex || "—"}</dd></div>
            <div><dt className="text-[#806b74]">Местоположение</dt><dd className="mt-1 font-medium">{locationText(previewItem.district || "—","RU")}</dd></div>
            <div className="min-w-0"><dt className="text-[#806b74]">Адрес</dt><dd className="mt-1 break-words font-medium">{cleanListingAddress(previewItem.address) || "—"}</dd></div>
            <div className="min-w-0"><dt className="text-[#806b74]">Ориентир</dt><dd className="mt-1 break-words font-medium">{cleanListingLandmark(previewItem.landmark) || "—"}</dd></div>
            <div><dt className="text-[#806b74]">Комнаты · площадь</dt><dd className="mt-1 font-medium">{previewItem.rooms ?? "—"} · {previewItem.area == null ? "—" : `${previewItem.area} м²`}</dd></div>
            <div><dt className="text-[#806b74]">Этаж</dt><dd className="mt-1 font-medium">{previewItem.floor == null ? "—" : `${previewItem.floor}/${previewItem.total_floors ?? "—"}`}</dd></div>
            <div><dt className="text-[#806b74]">Состояние</dt><dd className="mt-1 font-medium">{previewItem.condition || "—"}</dd></div>
            {previewItem.seller_name && <div><dt className="text-[#806b74]">Продавец</dt><dd className="mt-1 font-medium">{previewItem.seller_name}</dd></div>}
            {previewItem.seller_phone && <div><dt className="text-[#806b74]">Телефон</dt><dd className="mt-1 font-medium">{previewItem.seller_phone}</dd></div>}
          </dl>
          {previewItem.description && <div className="mt-4"><h3 className="font-semibold">Описание</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#44353b]">{previewItem.description}</p></div>}
          {Array.isArray(previewItem.features?.amenities) && previewItem.features.amenities.length > 0 && <div className="mt-4"><h3 className="font-semibold">Дополнительно</h3><p className="mt-2 text-sm">{(previewItem.features.amenities as string[]).join(" · ")}</p></div>}
          {previewItem.features?.mortgage_available === true && <p className="mt-3 text-sm font-semibold">Ипотека доступна{previewItem.features.mortgage_amount ? ` до ${Number(previewItem.features.mortgage_amount).toLocaleString("ru-RU")} у.е.` : ""}</p>}
          <div className="mt-5 flex justify-end gap-3">
            <button type="button" onClick={() => setPreviewItem(null)} className="rounded-lg border px-4 py-2 text-sm">Закрыть</button>
            <button type="button" disabled={busy} onClick={() => { const selected = previewItem; setPreviewItem(null); void startEditing(selected); }} className="rounded-lg bg-[#781e38] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Редактировать</button>
          </div>
        </section>
      </div>}
    </main>
  );
}
