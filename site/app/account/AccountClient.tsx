"use client";

import Link from "next/link";
import TelegramAuth from "./TelegramAuth";
import FavoriteShare from "./FavoriteShare";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { supabase } from "../lib/supabase";
import { getListingFieldErrors, getListingTextHint } from "../lib/user-listing-check";
import { compressPhoto } from "../lib/property-photo";
import type { PublicProperty } from "../lib/public-properties";
import { categoryLabels } from "../lib/public-properties";
import type { User } from "@supabase/supabase-js";
import { propertyAmenities, type PropertyAmenityId } from "../lib/property-amenities";
import { useSiteLanguage } from "../components/SiteLanguage";
import { districtText, siteText } from "../lib/site-language";
import { districts, resolveDistrict } from "../lib/listing-districts";
import { readPropertyLocation, type PropertyLocation } from "../lib/property-location";
import { PropertyLocationField } from "../components/PropertyMap";
import ListingSearchField from "../components/ListingSearchField";
import ListingCategorySelect from "../components/ListingCategorySelect";
import { matchesListingSearch } from "../lib/listing-search";
import { listingCardFacts } from "../lib/listing-display";
import { matchesFilters, readFilters } from "../catalog/filters";
import { readSavedSearches } from "../catalog/saved-searches";
import LiveListingPhoto from "../components/LiveListingPhoto";
import LivePhotoSetting from "../components/LivePhotoSetting";

type AuthMode = "login" | "signup" | "forgot";
type ListingDraft = {
  location?: PropertyLocation | null;
  cadastral_number?: string;
  title: string; category: "sale" | "rent" | "newbuild" | "houses"; district: string; complex: string;
  rooms: string; area: string; floor: string; totalFloors: string; price: string; phone: string;
  address: string; landmark: string; description: string;
};
type SavedFields = Partial<ListingDraft> & {
  poster_type?: "owner" | "realtor"; amenities?: PropertyAmenityId[];
  mortgage_available?: boolean; mortgage_amount?: string; condition?: string; layout?: string;
  live_photo_enabled?: boolean;
};
type UserSubmission = {
  id: string; status: "draft" | "pending" | "published" | "rejected" | "archived";
  payload: SavedFields; created_at: string; moderation_note: string | null; review_flag: string | null;
  published_property_id: string | null; photo_paths: string[]; revision: number;
};
const bucket = "property-submission-photos";
type ListingPhoto = { id: string; file?: File; path?: string; name: string };
const allowedImages = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;

const emptyDraft: ListingDraft = { title: "", category: "sale", district: "", complex: "", rooms: "", area: "", floor: "", totalFloors: "", price: "", phone: "", address: "", landmark: "", description: "" };
const inputClass = "mt-1 w-full rounded-xl border border-[#e5d9de] bg-white px-4 py-3 text-sm outline-none focus:border-[#781e38]";
const categories: ListingDraft["category"][] = ["sale", "rent", "newbuild", "houses"];

export default function AccountClient({ properties }: { properties: PublicProperty[] }) {
  const { language } = useSiteLanguage();
  const txt = (ru: string, uz: string, en: string) => siteText(language, ru, uz, en);
  const localizedStatus = (status: UserSubmission["status"]) => status === "draft"
    ? txt("Черновик", "Qoralama", "Draft")
    : status === "pending" ? txt("Проверяется", "Tekshirilmoqda", "Under review")
      : status === "published" ? txt("Опубликовано", "E’lon qilindi", "Published")
        : status === "rejected" ? txt("Отклонено", "Rad etildi", "Rejected")
          : txt("Архив", "Arxiv", "Archived");
  const formatReviewReason = (reason: string) => {
    const translations: [string, string, string][] = [
      ["Проверьте тематику: в тексте не найдены признаки объявления о недвижимости.", "Mavzuni tekshiring. Matnda ko‘chmas mulk haqida ma’lumot topilmadi.", "Check the topic. The text does not mention real estate."],
      ["Возможный дубль по заголовку, району и цене.", "Sarlavha, tuman va narx bo‘yicha o‘xshash e’lon bor.", "A similar listing with the same title, district and price is already published."],
      ["Несколько внешних ссылок: проверьте на спам.", "Bir nechta tashqi havolani tekshiring.", "Check the multiple external links for spam."],
      ["Включена ручная проверка. Объявление ожидает решения модератора.", "Qo‘lda tekshirish yoqilgan. E’lon moderator qarorini kutmoqda.", "Manual review is enabled. The listing is awaiting a moderator."],
      ["Предыдущая проверка не завершилась. Откройте объявление и отправьте его повторно.", "Avvalgi tekshiruv tugamadi. E’lonni ochib qayta yuboring.", "The previous review did not finish. Open the listing and submit it again."],
      ["Укажите категорию, район, телефон, заголовок и описание объекта.", "Toifa, tuman, telefon, sarlavha va tavsifni kiriting.", "Enter the category, district, phone, title and description."],
      ["Добавьте хотя бы одну фотографию.", "Kamida bitta rasm qo‘shing.", "Add at least one photo."],
      ["Укажите цену, площадь, этаж и этажность числами.", "Narx, maydon, qavat va qavatlar sonini raqam bilan kiriting.", "Enter price, area, floor and total floors as numbers."],
      ["Цена и площадь должны быть больше нуля, а этаж не может превышать этажность.", "Narx va maydon noldan katta bo‘lishi, qavat esa umumiy qavatlar sonidan oshmasligi kerak.", "Price and area must be positive, and the floor cannot exceed the total floors."],
      ["В тексте найдена недопустимая лексика. Исправьте её и отправьте объявление повторно.", "Matnda nomaqbul so‘zlar bor. Ularni tuzatib qayta yuboring.", "The text contains inappropriate language. Edit it and submit again."],
      ["Текст содержит признаки спама. Оставьте сведения об объекте недвижимости.", "Matnda spam belgilari bor. Ko‘chmas mulk haqidagi ma’lumotlarni qoldiring.", "The text resembles spam. Keep the property details."],
      ["Объявление не относится к недвижимости.", "E’lon ko‘chmas mulkka tegishli emas.", "The listing does not appear to be for real estate."]
    ];
    return translations.reduce((message, [ru, uz, en]) => message.replaceAll(ru, txt(ru, uz, en)), reason);
  };
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [profileName, setProfileName] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [editingName, setEditingName] = useState(false);
  const [favoriteCategory, setFavoriteCategory] = useState("all");
  const [favoriteDistrict, setFavoriteDistrict] = useState("");
  const [favoriteSort, setFavoriteSort] = useState("default");
  const [favoriteView, setFavoriteView] = useState<"properties" | "searches">("properties");
  const [savedSearches, setSavedSearches] = useState<string[]>([]);
  const [telegramAuthEnabled, setTelegramAuthEnabled] = useState(false);
  const [mode, setMode] = useState<AuthMode>("login");
  const [authChannel, setAuthChannel] = useState<"telegram" | "email">("telegram");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [googleError, setGoogleError] = useState("");
  const [touchedFields, setTouchedFields] = useState<string[]>([]);
  const [showFieldErrors, setShowFieldErrors] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [tab, setTab] = useState<"submit" | "favorites" | "listings">("listings");
  const [statusFilter, setStatusFilter] = useState<"all" | UserSubmission["status"]>("all");
  const [listingQuery, setListingQuery] = useState("");
  const [listingCategory, setListingCategory] = useState("all");
  const [listingImages, setListingImages] = useState<Record<string, string>>({});
  const [favorites, setFavorites] = useState<string[]>([]);
  const [submissions, setSubmissions] = useState<UserSubmission[]>([]);
  const [draft, setDraft] = useState<ListingDraft>(emptyDraft);
  const draftId = useRef<string | null>(null);
  const [editing, setEditing] = useState<UserSubmission | null>(null);
  const [photos, setPhotos] = useState<ListingPhoto[]>([]);
  const [livePhotoEnabled, setLivePhotoEnabled] = useState(true);
  const [coverOverrides, setCoverOverrides] = useState<Record<string, boolean>>({});
  const [condition, setCondition] = useState("");
  const [layout, setLayout] = useState("");
  const loadVersion = useRef(0);
  const ownerRef = useRef<string | null>(null);
  const [mortgageAvailable, setMortgageAvailable] = useState(false);
  const [mortgageAmount, setMortgageAmount] = useState("");
  const [posterType, setPosterType] = useState<"owner" | "realtor">("owner");
  const [amenities, setAmenities] = useState<PropertyAmenityId[]>([]);
  const publishedById = useMemo(() => new Map(properties.map((property) => [property.id, property])), [properties]);
  const visibleSubmissions = useMemo(() => submissions.filter(item =>
    (statusFilter === "all" || item.status === statusFilter) &&
    (listingCategory === "all" || String(item.payload.category) === listingCategory) &&
    matchesListingSearch(listingQuery, item.payload)
  ), [submissions, statusFilter, listingCategory, listingQuery]);
  const ownSearchSuggestions = useMemo(() => submissions.map(item => ({ id: item.id, ...item.payload })), [submissions]);
  const favoriteProperties = useMemo(() => {
    const params = new URLSearchParams();
    if (favoriteCategory !== "all") params.set("category", favoriteCategory);
    if (favoriteDistrict) params.set("district", favoriteDistrict);
    const filters = readFilters(params);
    const result = favorites.flatMap(id => {
      const property = publishedById.get(id);
      return property && matchesFilters(property, filters) ? [property] : [];
    });
    if (favoriteSort !== "default") result.sort((a, b) => favoriteSort === "low" ? a.price - b.price : b.price - a.price);
    return result;
  }, [favorites, publishedById, favoriteCategory, favoriteDistrict, favoriteSort]);

  useEffect(() => {
    if (process.env.NEXT_PUBLIC_TELEGRAM_AUTH_DISABLED === "true") return;
    const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
    if (!baseUrl) return;
    const controller = new AbortController();
    void fetch(`${baseUrl}/functions/v1/telegram-sms-hook`, { signal: controller.signal, cache: "no-store" })
      .then(async response => {
        if (response.ok && (await response.json()).ready === true) setTelegramAuthEnabled(true);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const loadPrivateData = useCallback(async (knownUser?: User | null) => {
    const version = ++loadVersion.current;
    const user = knownUser === undefined ? (await supabase.auth.getUser()).data.user : knownUser;
    if (loadVersion.current !== version) return;
    if (ownerRef.current !== (user?.id ?? null)) {
      ownerRef.current = user?.id ?? null;
      draftId.current = null;
      setTouchedFields([]); setShowFieldErrors(false);
      setFavorites([]); setSubmissions([]); setListingImages({}); setDraft(emptyDraft);
      setEditing(null); setPhotos([]); setCondition(""); setLayout(""); setLivePhotoEnabled(true); setCoverOverrides({});
      setMortgageAvailable(false); setMortgageAmount(""); setPosterType("owner"); setAmenities([]);
    }
    setUserEmail(user?.email || user?.phone || null);
    const metadata = user?.user_metadata;
    const name = [metadata?.display_name, metadata?.username, metadata?.full_name, metadata?.name]
      .find((value): value is string => typeof value === "string" && Boolean(value.trim()))?.trim() ?? "";
    setProfileName(name);
    setNameInput(name);
    setSavedSearches(readSavedSearches(metadata?.saved_searches));
    setEditingName(false);
    setCheckingAuth(false);
    if (!user) { setFavorites([]); setSubmissions([]); return; }
    const [favoriteResult, submissionResult] = await Promise.all([
      supabase.from("property_favorites").select("property_id").eq("user_id", user.id),
      supabase.from("property_submissions").select("id,status,payload,created_at,moderation_note,review_flag,published_property_id,photo_paths,revision").eq("owner_id", user.id).order("created_at", { ascending: false }),
    ]);
    if (loadVersion.current !== version) return;
    if (favoriteResult.error || submissionResult.error) {
      setError("Не удалось загрузить кабинет. Нужно подключить структуру пользовательских данных в Supabase.");
      return;
    }
    setFavorites((favoriteResult.data ?? []).map((item) => item.property_id as string));
    setSubmissions((submissionResult.data ?? []) as UserSubmission[]);
  }, []);

  useEffect(() => {
    void loadPrivateData();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") setRecoveryMode(true);
      window.setTimeout(() => void loadPrivateData(session?.user ?? null), 0);
    });
    const next = new URLSearchParams(window.location.search).get("next");
    if (next === "favorites") setTab("favorites");
    if (next === "submit") setTab("submit");
    return () => { ++loadVersion.current; subscription.unsubscribe(); };
  }, [loadPrivateData]);

  async function saveProfileName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = nameInput.trim();
    if (!name || name.length > 60) return;
    setBusy(true); setError("");
    const { error: updateError } = await supabase.auth.updateUser({ data: { display_name: name } });
    if (updateError) setError(updateError.message);
    else { setProfileName(name); setEditingName(false); setNotice(txt("Имя сохранено.", "Ism saqlandi.", "Name saved.")); }
    setBusy(false);
  }

  async function removeSavedSearch(query: string) {
    setBusy(true); setError("");
    const next = savedSearches.filter(item => item !== query);
    const { error: updateError } = await supabase.auth.updateUser({ data: { saved_searches: next } });
    if (updateError) setError(updateError.message);
    else setSavedSearches(next);
    setBusy(false);
  }

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      if (mode === "signup") {
        if (password.length < 8) throw new Error("Пароль должен содержать не менее 8 символов.");
        const { data, error: authError } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: window.location.origin + "/account" } });
        if (authError) throw authError;
        setNotice(data.session ? "Аккаунт создан. Добро пожаловать в A.G.A. Estate." : "Проверь почту и подтверди регистрацию по ссылке.");
      } else if (mode === "forgot") {
        const { error: authError } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/account` });
        if (authError) throw authError;
        setNotice("Если аккаунт существует, письмо для восстановления уже отправлено.");
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (authError) throw authError;
        setNotice("Вход выполнен."); await loadPrivateData();
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Не удалось выполнить запрос."); }
    finally { setBusy(false); }
  }

  async function signInWithGoogle() {
    setGoogleBusy(true); setGoogleError("");
    try {
      const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
      const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (!base || !key) throw new Error("unavailable");
      const settings = await fetch(`${base}/auth/v1/settings`, { headers: { apikey: key }, cache: "no-store" });
      const config = settings.ok ? await settings.json() as { external?: { google?: boolean } } : null;
      if (!config?.external?.google) {
        setGoogleError(txt("Вход через Google пока не подключён. Используйте Telegram или email.", "Google orqali kirish hali ulanmagan. Telegram yoki emaildan foydalaning.", "Google sign-in is not connected yet. Use Telegram or email."));
        return;
      }
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: "google", options: { redirectTo: `${window.location.origin}/account`, queryParams: { prompt: "select_account" } },
      });
      if (authError) throw authError;
    } catch {
      setGoogleError(txt("Не удалось открыть вход через Google. Попробуйте позже.", "Google orqali kirishni ochib bo‘lmadi. Keyinroq urinib ko‘ring.", "Could not open Google sign-in. Please try again later."));
    } finally { setGoogleBusy(false); }
  }

  const previewPath = photos[0]?.path;
  useEffect(() => {
    let active = true;
    const paths = [...new Set([...submissions.flatMap(item => item.photo_paths[0] ? [item.photo_paths[0]] : []), ...(previewPath ? [previewPath] : [])])];
    if (!userEmail || !paths.length) return;
    void supabase.storage.from(bucket).createSignedUrls(paths, 3600).then(({ data }) => {
      if (active) setListingImages(Object.fromEntries((data ?? []).flatMap(entry => entry.path && entry.signedUrl ? [[entry.path, entry.signedUrl]] : [])));
    });
    return () => { active = false; };
  }, [submissions, userEmail, previewPath]);

  function editListing(item: UserSubmission | null) {
    setShowFieldErrors(false);
    setTouchedFields([]);
    draftId.current = null;
    setEditing(item);
    setDraft({
      ...emptyDraft, ...item?.payload,
      district: resolveDistrict(item?.payload.district ?? ""),
      location: readPropertyLocation(item?.payload.location),
    });
    setCondition(item?.payload.condition ?? "");
    setLayout(item?.payload.layout ?? "");
    setLivePhotoEnabled(item?.payload.live_photo_enabled !== false);
    setMortgageAvailable(Boolean(item?.payload.mortgage_available));
    setMortgageAmount(item?.payload.mortgage_amount ?? "");
    setPosterType(item?.payload.poster_type ?? "owner");
    setAmenities(item?.payload.amenities ?? []);
    setPhotos((item?.photo_paths ?? []).map((path, index) => ({ id: path, path, name: "Фото " + (index + 1) })));
    setTab("submit"); setNotice(""); setError("");
  }

  function selectPhotos(files: FileList | null) {
    if (!files?.length) return;
    const selected = Array.from(files);
    if (selected.some(file => !(file.type in allowedImages) || file.size > 25 * 1024 * 1024)) {
      setError("Выберите JPEG, PNG или WebP размером до 25 МБ."); return;
    }
    if (selected.length + photos.length > 20) { setError("Можно загрузить не более 20 фотографий."); return; }
    setPhotos(current => [...current, ...selected.map(file => ({ id: crypto.randomUUID(), file, name: file.name }))]);
    setError("");
  }

  function coverEnabled(item: UserSubmission) {
    return coverOverrides[item.id] ?? (item.published_property_id
      ? publishedById.get(item.published_property_id)?.livePhotoEnabled : undefined)
      ?? (item.payload.live_photo_enabled !== false);
  }

  async function updatePublishedCover(item: UserSubmission, enabled: boolean) {
    const owner = ownerRef.current;
    if (!owner || busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const { data, error: updateError } = await supabase.rpc("set_own_listing_live_photo", {
        listing_id: item.id, expected_revision: item.revision, enabled,
      });
      if (ownerRef.current !== owner) return;
      const updated = (Array.isArray(data) ? data[0] : data) as UserSubmission | undefined;
      if (updateError || !updated?.id) {
        setError(txt("Не удалось изменить обложку. Обновите кабинет и повторите попытку.", "Muqovani o‘zgartirib bo‘lmadi. Kabinetni yangilab qayta urinib ko‘ring.", "Could not update the cover. Refresh the account and try again."));
        return;
      }
      setSubmissions(current => current.map(entry => entry.id === updated.id ? updated : entry));
      setCoverOverrides(current => ({ ...current, [item.id]: enabled }));
      setNotice(txt("Настройка обложки сохранена.", "Muqova sozlamasi saqlandi.", "Cover setting saved."));
    } catch {
      if (ownerRef.current === owner) setError(txt("Проверьте соединение и повторите попытку.", "Aloqani tekshirib qayta urinib ko‘ring.", "Check your connection and try again."));
    } finally { setBusy(false); }
  }

  async function saveListing(action: "save" | "submit" | "archive", target = editing) {
    if (busy) return;
    setBusy(true); setError(""); setNotice("");
    let userId: string | undefined;
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || (!user.email_confirmed_at && !user.phone_confirmed_at)) { setError("Войдите и подтвердите email или телефон."); return; }
      userId = user.id;
      const id = target?.id ?? (draftId.current ??= crypto.randomUUID());
      const payload = { ...draft, phone: draft.phone.trim(), district: draft.district.trim(),
        poster_type: posterType, amenities, condition, layout, live_photo_enabled: livePhotoEnabled,
        mortgage_available: mortgageAvailable, mortgage_amount: mortgageAvailable ? mortgageAmount : "" };
      if (action === "submit" && mortgageAvailable && mortgageAmount.trim() !== "" &&
          (!(Number(mortgageAmount) > 0) || Number(mortgageAmount) > Number(draft.price))) {
        setError("Укажите сумму ипотеки в пределах цены объекта."); return;
      }
      const paths: string[] = [];
      if (action !== "archive") {
        const prepared: ListingPhoto[] = [];
        for (const entry of photos) {
          if (entry.path) { paths.push(entry.path); prepared.push(entry); continue; }
          const file = await compressPhoto(entry.file!);
          const ext = allowedImages[file.type as keyof typeof allowedImages];
          if (!ext || file.size > 10 * 1024 * 1024) { setError("Не удалось подготовить «" + entry.name + "». Выберите фото до 10 МБ."); return; }
          const path = user.id + "/" + id + "/" + entry.id + "." + ext;
          const { error: uploadError } = await supabase.storage.from(bucket).upload(path, file, { upsert: false });
          if (uploadError && Number(uploadError.statusCode) !== 409) {
            setError("Не удалось загрузить фото. Проверьте хранилище и повторите попытку."); return;
          }
          paths.push(path); prepared.push({ ...entry, path });
        }
        const { data, error: saveError } = await supabase.rpc("save_property_submission", {
          listing_id: id, expected_revision: target?.revision ?? 0, fields: payload, photos: paths, action,
        });
        if (saveError || !data) { setError("Не удалось сохранить объявление. Обновите кабинет и проверьте состояние заявки."); return; }
        if (ownerRef.current !== user.id) return;
        const item = data as UserSubmission;
        setEditing(item); setPhotos(prepared);
        if (item.status === "rejected") setError(formatReviewReason(item.moderation_note ?? txt("Исправьте объявление и отправьте его повторно.", "E’lonni tuzatib qayta yuboring.", "Edit the listing and submit it again.")));
        else if (item.status === "published") setNotice("Объявление опубликовано в каталоге.");
        else setNotice(action === "submit" ? "Объявление отправлено на проверку." : "Черновик сохранён.");
        if (item.status === "pending" || item.status === "published") setTab("listings");
      } else {
        const { error: archiveError } = await supabase.rpc("save_property_submission", {
          listing_id: id, expected_revision: target?.revision ?? 0, fields: {}, photos: [], action,
        });
        if (archiveError) { setError("Не удалось архивировать объявление. Обновите кабинет."); return; }
        if (ownerRef.current !== user.id) return;
        if (editing?.id === id) { setEditing(null); setDraft(emptyDraft); setPhotos([]); }
        setNotice("Объявление перенесено в архив.");
      }
      await loadPrivateData(user);
    } catch {
      if (!userId || ownerRef.current === userId) setError("Не удалось завершить операцию. Проверьте соединение и кабинет.");
    } finally { setBusy(false); }
  }

  async function submitListing(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    const errors = getListingFieldErrors(draft, photos.length);
    const first = Object.keys(errors)[0];
    setShowFieldErrors(Boolean(first));
    if (first) {
      const field = event.currentTarget.elements.namedItem(first);
      if (field instanceof HTMLElement) field.focus();
      return;
    }
    await saveListing("submit");
  }

  async function removeFavorite(id: string) {
    const { data: { user } } = await supabase.auth.getUser(); if (!user) return;
    const { error: deleteError } = await supabase.from("property_favorites").delete().eq("user_id", user.id).eq("property_id", id);
    if (deleteError) { setError("Не удалось убрать объект из избранного."); return; }
    setFavorites((current) => current.filter((value) => value !== id));
  }
  async function saveNewPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setNotice("");
    if (newPassword.length < 8) { setError("Новый пароль должен содержать не менее 8 символов."); return; }
    if (newPassword !== confirmPassword) { setError("Пароли не совпадают."); return; }
    setBusy(true);
    const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
    setBusy(false);
    if (updateError) { setError(updateError.message); return; }
    setRecoveryMode(false); setNewPassword(""); setConfirmPassword("");
    setNotice("Пароль обновлён.");
  }
  async function logout() {
    const { error: logoutError } = await supabase.auth.signOut();
    if (logoutError) { setError("Не удалось выйти. Повторите попытку."); return; }
    ownerRef.current = null; draftId.current = null; ++loadVersion.current;
    setUserEmail(null); setFavorites([]); setSubmissions([]); setListingImages({}); setDraft(emptyDraft); setEditing(null); setPhotos([]);
    setLivePhotoEnabled(true); setCoverOverrides({});
    setCondition(""); setLayout(""); setMortgageAvailable(false); setMortgageAmount(""); setPosterType("owner"); setAmenities([]);
    setPassword(""); setNotice("Вы вышли из кабинета.");
  }

  const allFieldErrors = getListingFieldErrors(draft, photos.length);
  const fieldErrors = showFieldErrors ? allFieldErrors : Object.fromEntries(
    Object.entries(allFieldErrors).filter(([field]) => touchedFields.includes(field)),
  ) as typeof allFieldErrors;
  function fieldMessage(field: keyof typeof fieldErrors) {
    const message = fieldErrors[field];
    return message && <span id={"listing-error-" + field} aria-live="polite" className="mt-1 block text-sm text-red-800">{message}</span>;
  }

  const listingHint = draft.title && draft.description ? getListingTextHint(draft.title, draft.description) : null;

  if (checkingAuth) return <main className="flex min-h-screen items-center justify-center bg-[#28171e] text-white">{txt("Загружаю кабинет…", "Kabinet yuklanmoqda…", "Loading account…")}</main>;

  if (recoveryMode) return <main className="min-h-screen bg-[#28171e] px-5 py-12 text-[#25171d]"><section className="mx-auto max-w-md rounded-3xl bg-white p-7 shadow-xl sm:p-9">
    <Link href="/" className="text-xs font-semibold tracking-[0.3em] text-[#781e38]">A.G.A. ESTATE</Link><h1 className="mt-5 text-3xl font-semibold">{txt("Новый пароль", "Yangi parol", "New password")}</h1>
    <form onSubmit={saveNewPassword} className="mt-7 space-y-4"><label className="block text-sm">{txt("Пароль", "Parol", "Password")}<input className={inputClass} type="password" autoComplete="new-password" minLength={8} required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} /></label>
      <label className="block text-sm">{txt("Повтори пароль", "Parolni takrorlang", "Repeat password")}<input className={inputClass} type="password" autoComplete="new-password" minLength={8} required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} /></label>
      <button disabled={busy} className="w-full rounded-xl bg-[#781e38] px-5 py-3 font-semibold text-white disabled:opacity-60">{busy ? txt("Сохраняю…", "Saqlanmoqda…", "Saving…") : txt("Сохранить пароль", "Parolni saqlash", "Save password")}</button></form>
    {error && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</p>}{notice && <p className="mt-4 rounded-xl bg-green-50 p-3 text-sm text-green-800" role="status">{notice}</p>}
  </section></main>;

  if (!userEmail) return (
    <main className="min-h-screen bg-[#28171e] px-5 py-12 text-[#25171d]">
      <section className="mx-auto max-w-md rounded-3xl bg-white p-7 shadow-xl sm:p-9">
        <Link href="/" className="text-xs font-semibold tracking-[0.3em] text-[#781e38]">A.G.A. ESTATE</Link>
        <h1 className="mt-5 text-3xl font-semibold">{mode === "signup" ? txt("Создать кабинет", "Kabinet yaratish", "Create an account") : mode === "forgot" ? txt("Восстановить пароль", "Parolni tiklash", "Reset password") : txt("Вход в кабинет", "Kabinetga kirish", "Sign in")}</h1>
        <p className="mt-2 text-sm text-[#806b74]">{txt("Избранные объекты и объявления на модерации — в одном месте.", "Saralangan obyektlar va tekshiruvdagi e’lonlar bir joyda.", "Saved properties and listings under review, all in one place.")}</p>
        {mode !== "forgot" && <div className="mt-5">
          <button type="button" disabled={googleBusy} onClick={() => void signInWithGoogle()}
            className="flex w-full items-center justify-center gap-3 rounded-xl border border-[#dadce0] bg-white px-4 py-3 font-semibold text-[#3c4043] hover:bg-[#f8f9fa] disabled:opacity-60">
            <svg aria-hidden="true" viewBox="0 0 48 48" className="h-5 w-5">
              <path fill="#4285F4" d="M43.6 24.5c0-1.5-.1-3-.4-4.5H24v8.5h11c-.5 2.8-2.1 5.1-4.5 6.7v5.6h7.3c4.3-4 5.8-9.5 5.8-16.3z" />
              <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.8-5.2l-7.3-5.6c-1.8 1.2-4 1.9-6.5 1.9-5.3 0-9.8-3.6-11.4-8.4H5.1v5.8C8.7 39.3 15.8 44 24 44z" />
              <path fill="#FBBC05" d="M12.6 26.7c-.4-1.2-.6-2.5-.6-3.8s.2-2.6.6-3.8v-5.8H5.1A20 20 0 0 0 3 22.9c0 3.2.8 6.4 2.1 9.6l7.5-5.8z" />
              <path fill="#EA4335" d="M24 10.7c3 0 5.7 1 7.8 3.1l6.3-6.3C34.1 3.8 29.5 2 24 2 15.8 2 8.7 6.7 5.1 13.3l7.5 5.8c1.6-4.8 6.1-8.4 11.4-8.4z" />
            </svg>
            {txt("Войти через Google", "Google orqali kirish", "Continue with Google")}
          </button>
          {googleError && <p role="alert" className="mt-2 text-sm text-red-800">{googleError}</p>}
        </div>}
        {telegramAuthEnabled && <div className="mt-6 grid grid-cols-2 gap-2 rounded-xl bg-[#faf7f7] p-1">
          <button type="button" aria-pressed={authChannel === "telegram"} onClick={() => { setAuthChannel("telegram"); setError(""); setNotice(""); }} className={`rounded-lg px-3 py-2 text-sm font-semibold ${authChannel === "telegram" ? "bg-[#781e38] text-white" : "text-[#806b74]"}`}>Telegram</button>
          <button type="button" aria-pressed={authChannel === "email"} onClick={() => { setAuthChannel("email"); setMode("login"); setError(""); setNotice(""); }} className={`rounded-lg px-3 py-2 text-sm font-semibold ${authChannel === "email" ? "bg-[#781e38] text-white" : "text-[#806b74]"}`}>Email</button>
        </div>}
        {telegramAuthEnabled && authChannel === "telegram" ? <TelegramAuth onAuthenticated={loadPrivateData} /> : <>
        <form onSubmit={handleAuth} className="mt-7 space-y-4">
          <label className="block text-sm">Email<input className={inputClass} type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          {mode !== "forgot" && <label className="block text-sm">{txt("Пароль", "Parol", "Password")}<input className={inputClass} type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} /></label>}
          <button disabled={busy} className="w-full rounded-xl bg-[#781e38] px-5 py-3 font-semibold text-white disabled:opacity-60">{busy ? txt("Подожди…", "Kuting…", "Please wait…") : mode === "signup" ? txt("Зарегистрироваться", "Ro‘yxatdan o‘tish", "Sign up") : mode === "forgot" ? txt("Отправить ссылку", "Havolani yuborish", "Send reset link") : txt("Войти", "Kirish", "Sign in")}</button>
        </form>
        {error && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</p>}
        {notice && <p className="mt-4 rounded-xl bg-green-50 p-3 text-sm text-green-800" role="status">{notice}</p>}
        <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-sm text-[#781e38]">
          {mode !== "login" && <button onClick={() => { setMode("login"); setError(""); setNotice(""); }}>{txt("Войти", "Kirish", "Sign in")}</button>}
          {mode !== "signup" && <button onClick={() => { setMode("signup"); setError(""); setNotice(""); }}>{txt("Создать аккаунт", "Kabinet yaratish", "Create account")}</button>}
          {mode !== "forgot" && <button onClick={() => { setMode("forgot"); setError(""); setNotice(""); }}>{txt("Забыли пароль?", "Parolni unutdingizmi?", "Forgot password?")}</button>}
        </div>
        </>}
        <Link href="/catalog" className="mt-7 inline-block text-sm text-[#806b74]">← {txt("Вернуться в каталог", "Katalogga qaytish", "Back to listings")}</Link>
      </section>
    </main>
  );

  return (
    <main className="min-h-screen bg-[#faf7f7] text-[#25171d]">
      <div className="border-b border-[#eadde1] bg-white"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-end gap-4 px-5 py-3 text-sm"><span role="status" className="rounded-full bg-green-50 px-3 py-1 font-medium text-green-800">● {txt("Вы вошли", "Siz kirdingiz", "Signed in")}</span><span className="text-[#806b74]">{userEmail}</span><button onClick={logout} className="font-medium text-[#781e38]">{txt("Выйти", "Chiqish", "Sign out")}</button></div></div>
      <section className="mx-auto max-w-6xl px-5 py-9">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div><p className="text-xs uppercase tracking-[0.25em] text-[#a34d68]">{txt("Личный кабинет", "Shaxsiy kabinet", "My account")}</p><h1 className="mt-2 text-3xl font-semibold">{profileName || txt("Мой профиль", "Profilim", "My profile")}</h1><button type="button" onClick={() => { setNameInput(profileName); setEditingName(!editingName); }} className="mt-2 text-sm text-[#781e38] underline">{txt("Изменить имя", "Ismni o‘zgartirish", "Edit name")}</button></div>
          <button onClick={() => { if (tab !== "submit") editListing(null); }} className="rounded-xl bg-[#781e38] px-5 py-3 text-sm font-semibold text-white">+ {txt("Подать объявление", "E’lon joylashtirish", "Post a listing")}</button>
        </div>
        {editingName && <form onSubmit={saveProfileName} className="mt-4 flex flex-wrap items-end gap-3 rounded-xl bg-white p-4"><label className="text-sm">{txt("Имя в профиле", "Profildagi ism", "Profile name")}<input className={inputClass} value={nameInput} onChange={event => setNameInput(event.target.value)} required maxLength={60} /></label><button disabled={busy} className="rounded-xl bg-[#781e38] px-4 py-3 text-sm text-white">{txt("Сохранить", "Saqlash", "Save")}</button></form>}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {([ [submissions.length, txt("Все объявления", "Barcha e’lonlar", "All listings")], [submissions.filter(s => s.status === "published").length, txt("Опубликовано", "E’lon qilindi", "Published")], [submissions.filter(s => s.status === "pending").length, txt("На проверке", "Tekshiruvda", "Under review")], [favorites.length, txt("Избранное", "Saralanganlar", "Saved")] ] as const).map(([count, label]) => <div key={label} className="rounded-xl border border-[#eadde1] bg-white p-3 sm:p-4"><div className="text-xl font-semibold">{count}</div><div className="text-sm text-[#806b74]">{label}</div></div>)}
        </div>
        <div className="mt-7 flex flex-wrap gap-2">{([ ["listings", txt("Мои объявления", "E’lonlarim", "My listings")], ["favorites", `${txt("Избранное", "Saralanganlar", "Saved")} (${favorites.length})`] ] as const).map(([id, label]) => <button key={id} onClick={() => setTab(id)} className={`rounded-full border px-4 py-2 text-sm ${tab === id ? "border-[#781e38] bg-[#781e38] text-white" : "border-[#eadde1] bg-white"}`}>{label}</button>)}</div>
        {error && <p className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</p>}{notice && <p className="mt-5 rounded-xl bg-green-50 p-3 text-sm text-green-800" role="status">{notice}</p>}
        {tab === "submit" && <section className="mt-6 rounded-2xl border border-[#eadde1] bg-white p-5 sm:p-7"><button type="button" onClick={() => setTab("listings")} className="mb-3 text-sm text-[#781e38]">← {txt("К моим объявлениям", "E’lonlarimga", "My listings")}</button><h2 className="text-xl font-semibold">{editing ? txt("Редактировать объявление", "E’lonni tahrirlash", "Edit listing") : txt("Новое объявление", "Yangi e’lon", "New listing")}</h2><p className="mt-2 text-sm text-[#806b74]">{txt("Статус объявления появится в разделе «Мои объявления» после проверки.", "Tekshiruvdan keyin e’lon holati «E’lonlarim» bo‘limida ko‘rinadi.", "After review, check the status under My listings.")}</p>
          <form noValidate onSubmit={submitListing} onBlur={(event) => {
            const field = event.target;
            if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement) || !field.name || (field instanceof HTMLInputElement && field.type === "file")) return;
            setTouchedFields((current) => current.includes(field.name) ? current : [...current, field.name]);
          }} className="mt-6 grid gap-4 sm:grid-cols-2">
            <label className="text-sm sm:col-span-2">{txt("Заголовок", "Sarlavha", "Title")} *<input name="title" aria-invalid={Boolean(fieldErrors.title)} aria-describedby={fieldErrors.title ? "listing-error-title" : undefined} className={inputClass} required maxLength={120} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />{fieldMessage("title")}</label>
            <label className="text-sm">{txt("Тип объявления", "E’lon turi", "Listing type")}<select className={inputClass} value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value as ListingDraft["category"] })}>{categories.map((c) => <option key={c} value={c}>{categoryLabels[c]}</option>)}</select></label>
            <label className="text-sm">{txt("Цена, у.е.", "Narxi, sh.b.", "Price, USD")} *<input name="price" aria-invalid={Boolean(fieldErrors.price)} aria-describedby={fieldErrors.price ? "listing-error-price" : undefined} className={inputClass} type="number" min="1" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} />{fieldMessage("price")}</label>
            <label className="text-sm">{txt("Жилой комплекс", "Turar joy majmuasi", "Residential complex")}<input className={inputClass} value={draft.complex} onChange={(e) => setDraft({ ...draft, complex: e.target.value })} /></label>
            <label className="text-sm">{txt("Район", "Tuman", "District")} *
              <select name="district" required aria-invalid={Boolean(fieldErrors.district)} aria-describedby={fieldErrors.district ? "listing-error-district" : undefined} className={inputClass + " min-h-12 appearance-auto touch-manipulation"} value={draft.district} onChange={(e) => setDraft({ ...draft, district: e.target.value })}>
                <option value="">{txt("Выберите район", "Tumanni tanlang", "Select district")}</option>
                {districts.map((item) => <option key={item} value={item}>{districtText(language, item)}</option>)}
              </select>{fieldMessage("district")}
            </label>
            <label className="text-sm">{txt("Комнат", "Xonalar", "Bedrooms")}<input className={inputClass} type="number" min="0" value={draft.rooms} onChange={(e) => setDraft({ ...draft, rooms: e.target.value })} /></label>
            <label className="text-sm">{txt("Площадь, м²", "Maydon, m²", "Area, m²")} *<input name="area" aria-invalid={Boolean(fieldErrors.area)} aria-describedby={fieldErrors.area ? "listing-error-area" : undefined} className={inputClass} type="number" min="0.01" step="0.01" value={draft.area} onChange={(e) => setDraft({ ...draft, area: e.target.value })} />{fieldMessage("area")}</label>
            <label className="text-sm">{txt("Этаж", "Qavat", "Floor")} *<input name="floor" aria-invalid={Boolean(fieldErrors.floor)} aria-describedby={fieldErrors.floor ? "listing-error-floor" : undefined} className={inputClass} type="number" min="0" value={draft.floor} onChange={(e) => setDraft({ ...draft, floor: e.target.value })} />{fieldMessage("floor")}</label>
            <label className="text-sm">{txt("Этажность дома", "Uy qavatlari", "Total floors")} *<input name="totalFloors" aria-invalid={Boolean(fieldErrors.totalFloors)} aria-describedby={fieldErrors.totalFloors ? "listing-error-totalFloors" : undefined} className={inputClass} type="number" min="0" value={draft.totalFloors} onChange={(e) => setDraft({ ...draft, totalFloors: e.target.value })} />{fieldMessage("totalFloors")}</label>
            <label className="text-sm">{txt("Адрес", "Manzil", "Address")}<input className={inputClass} value={draft.address} onChange={(e) => setDraft({ ...draft, address: e.target.value })} /></label>
            <label className="text-sm">{txt("Ориентир", "Mo‘ljal", "Landmark")}<input className={inputClass} value={draft.landmark} onChange={(e) => setDraft({ ...draft, landmark: e.target.value })} /></label>
            <label className="text-sm">{txt("Кадастровый номер (необязательно)", "Kadastr raqami (ixtiyoriy)", "Cadastral number (optional)")}
              <input className={inputClass} maxLength={48} value={draft.cadastral_number ?? ""} onChange={(e) => setDraft({ ...draft, cadastral_number: e.target.value })} />
            </label>
            <PropertyLocationField value={draft.location ?? null} onChange={(location) => setDraft((current) => ({ ...current, location }))} />
            <fieldset className="rounded-xl border border-[#eadde1] p-4 sm:col-span-2"><legend className="px-1 text-sm font-semibold">{txt("Кто размещает объявление?", "E’lonni kim joylashtiryapti?", "Who is posting this listing?")}</legend>
              <div className="flex flex-wrap gap-5 text-sm"><label className="flex items-center gap-2"><input type="radio" name="posterType" checked={posterType === "owner"} onChange={() => setPosterType("owner")} />{txt("Собственник", "Mulk egasi", "Owner")}</label>
                <label className="flex items-center gap-2"><input type="radio" name="posterType" checked={posterType === "realtor"} onChange={() => setPosterType("realtor")} />{txt("Риелтор", "Rieltor", "Agent")}</label></div>
            </fieldset>
            <label className="text-sm">Телефон {posterType === "owner" ? "собственника" : "риелтора"} *<input name="phone" aria-invalid={Boolean(fieldErrors.phone)} aria-describedby={fieldErrors.phone ? "listing-error-phone" : undefined} className={inputClass} type="tel" autoComplete="tel" required value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} />{fieldMessage("phone")}</label>
            <div className="rounded-xl border border-[#eadde1] p-4 sm:col-span-2">
              <label className="flex items-center gap-3 font-semibold"><input type="checkbox" checked={mortgageAvailable} onChange={(e) => { setMortgageAvailable(e.target.checked); if (!e.target.checked) setMortgageAmount(""); }} />{txt("Объект подходит под ипотеку", "Obyekt ipotekaga mos", "Mortgage available for this property")}</label>
              <p className="mt-1 text-xs text-[#806b74]">{txt("Цена объекта и сумма, которую можно оформить в ипотеку, указываются отдельно.", "Obyekt narxi va ipoteka uchun ajratiladigan summa alohida ko‘rsatiladi.", "Enter the property price and eligible mortgage amount separately.")}</p>
              {mortgageAvailable && <label className="mt-3 block text-sm">{txt("Сумма под ипотеку, у.е.", "Ipoteka summasi, sh.b.", "Mortgage amount, USD")}<input className={inputClass} type="number" min="1" max={draft.price || undefined} placeholder={txt("Необязательно", "Ixtiyoriy", "Optional")} value={mortgageAmount} onChange={(e) => setMortgageAmount(e.target.value)} /></label>}
            </div>
            <fieldset className="rounded-xl border border-[#eadde1] p-4 sm:col-span-2"><legend className="px-1 text-sm font-semibold">{txt("Удобства объекта", "Obyekt qulayliklari", "Property features")}</legend>
              <div className="grid gap-3 sm:grid-cols-2">{propertyAmenities.map((item) => <label key={item.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={amenities.includes(item.id)} onChange={() => setAmenities((current) => current.includes(item.id) ? current.filter((value) => value !== item.id) : [...current, item.id])} />{item.label}</label>)}</div>
            </fieldset>
            <label className="text-sm sm:col-span-2">{txt("Описание (от 30 символов)", "Tavsif (kamida 30 belgi)", "Description (at least 30 characters)")} *<textarea name="description" aria-invalid={Boolean(fieldErrors.description)} aria-describedby={fieldErrors.description ? "listing-error-description" : undefined} className={inputClass + " min-h-36"} required maxLength={3000} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />{fieldMessage("description")}</label>
            <label className="text-sm">{txt("Состояние", "Holati", "Condition")}<input className={inputClass} maxLength={120} value={condition} onChange={e => setCondition(e.target.value)} /></label>
            <label className="text-sm">{txt("Планировка", "Reja", "Layout")}<input className={inputClass} maxLength={120} value={layout} onChange={e => setLayout(e.target.value)} /></label>
            {listingHint && <p className="text-sm text-[#806b74] sm:col-span-2">{listingHint}</p>}
            <fieldset disabled={busy} className="rounded-xl border border-[#eadde1] p-4 sm:col-span-2">
              <legend className="px-1 text-sm font-semibold">{txt("Фотографии", "Suratlar", "Photos")} *</legend>
              <label className="block text-sm">{txt("Добавить фото (до 20)", "Surat qo‘shish (20 tagacha)", "Add photos (up to 20)")}<input name="photos" aria-invalid={Boolean(fieldErrors.photos)} aria-describedby={fieldErrors.photos ? "listing-error-photos" : undefined} type="file" multiple accept="image/jpeg,image/png,image/webp" className={inputClass} onChange={e => { selectPhotos(e.currentTarget.files); e.currentTarget.value = ""; }} /></label>
              {fieldMessage("photos")}
              {photos.map((photo, index) => <div key={photo.id} className="mt-3 flex flex-wrap items-center gap-3 text-sm">
                <span className="break-all">{photo.name}{index === 0 && ` · ${txt("Главное фото", "Asosiy surat", "Main photo")}`}</span>
                {index > 0 && <button type="button" className="text-[#781e38] underline" onClick={() => setPhotos(current => [photo, ...current.filter(entry => entry.id !== photo.id)])}>{txt("Сделать главным", "Asosiy qilish", "Set as main")}</button>}
                <button type="button" className="text-[#781e38] underline" onClick={() => setPhotos(current => current.filter(entry => entry.id !== photo.id))}>{txt("Убрать", "Olib tashlash", "Remove")}</button>
              </div>)}
            </fieldset>
            {showFieldErrors && Object.keys(fieldErrors).length > 0 && <p role="alert" className="text-sm font-medium text-red-800 sm:col-span-2">{txt("Проверьте выделенные поля, затем отправьте объявление снова.", "Ajratilgan maydonlarni tekshirib, e’lonni qayta yuboring.", "Check the highlighted fields, then submit the listing again.")}</p>}
            <div className="sm:col-span-2">
              <LivePhotoSetting enabled={livePhotoEnabled} onChange={setLivePhotoEnabled} disabled={busy}
                file={photos[0]?.file} url={previewPath ? listingImages[previewPath] : undefined} />
            </div>
            <div className="flex flex-wrap gap-3 sm:col-span-2">
              <button type="button" disabled={busy} onClick={() => void saveListing("save")} className="rounded-xl border px-5 py-3 font-semibold disabled:opacity-60">{txt("Сохранить черновик", "Qoralamani saqlash", "Save draft")}</button>
              <button disabled={busy} className="rounded-xl bg-[#781e38] px-5 py-3 font-semibold text-white disabled:opacity-60">{busy ? txt("Сохраняю…", "Saqlanmoqda…", "Saving…") : txt("Отправить на проверку", "Tekshiruvga yuborish", "Submit for review")}</button>
              {editing && <button type="button" disabled={busy} onClick={() => editListing(null)}>{txt("Новое объявление", "Yangi e’lon", "New listing")}</button>}
            </div>
          </form>
        </section>}
        {tab === "favorites" && <section className="mt-6">
          <h2 className="text-xl font-semibold">{txt("Избранное", "Saralanganlar", "Saved")}</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" aria-pressed={favoriteView === "properties"} onClick={() => setFavoriteView("properties")} className={"rounded-full px-4 py-2 text-sm " + (favoriteView === "properties" ? "bg-[#781e38] text-white" : "bg-white")}>{txt("Объявления", "E’lonlar", "Listings")} ({favorites.length})</button>
            <button type="button" aria-pressed={favoriteView === "searches"} onClick={() => setFavoriteView("searches")} className={"rounded-full px-4 py-2 text-sm " + (favoriteView === "searches" ? "bg-[#781e38] text-white" : "bg-white")}>{txt("Сохранённые поиски", "Saqlangan qidiruvlar", "Saved searches")} ({savedSearches.length})</button>
          </div>
          {favoriteView === "searches" ? <div className="mt-4 space-y-3">
            {savedSearches.length ? savedSearches.map(query => <article key={query} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-4">
              <Link href={"/catalog?" + query} className="text-[#781e38] underline">{txt("Открыть поиск", "Qidiruvni ochish", "Open search")} · {Array.from(new URLSearchParams(query).entries()).map(([key, value]) => key + ": " + value).join(" · ")}</Link>
              <button disabled={busy} onClick={() => void removeSavedSearch(query)} className="text-sm text-[#a22]">{txt("Удалить", "O‘chirish", "Remove")}</button>
            </article>) : <p className="rounded-xl bg-white p-5 text-[#806b74]">{txt("Настрой фильтры в каталоге и нажми «Сохранить поиск».", "Katalogda filtrlarni sozlang va qidiruvni saqlang.", "Set filters in the catalog and save the search.")}</p>}
            <Link href="/catalog" className="inline-block text-sm text-[#781e38] underline">{txt("Перейти в каталог", "Katalogga o‘tish", "Open catalog")}</Link>
          </div> : <>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <label className="text-sm">{txt("Категория", "Toifa", "Category")}<select className={inputClass} value={favoriteCategory} onChange={e => setFavoriteCategory(e.target.value)}>
                <option value="all">{txt("Все категории", "Barcha toifalar", "All categories")}</option>
                {(["sale", "rent", "newbuild", "houses", "commercial"] as const).map((key, index) => <option key={key} value={key}>{txt(categoryLabels[key], ["Sotuv", "Ijara", "Yangi qurilishlar", "Hovlilar", "Tijorat binolari"][index], ["Sale", "Rent", "New builds", "Houses", "Commercial"][index])}</option>)}
              </select></label>
              <label className="text-sm">{txt("Район", "Tuman", "District")}<select className={inputClass} value={favoriteDistrict} onChange={e => setFavoriteDistrict(e.target.value)}>
                <option value="">{txt("Все районы", "Barcha tumanlar", "All districts")}</option>
                {[...new Set(favorites.flatMap(id => { const district = publishedById.get(id)?.district; return district ? [district] : []; }))].sort().map(district => <option key={district} value={district}>{district}</option>)}
              </select></label>
              <label className="text-sm">{txt("Сортировка", "Saralash", "Sort")}<select className={inputClass} value={favoriteSort} onChange={e => setFavoriteSort(e.target.value)}>
                <option value="default">{txt("По умолчанию", "Standart", "Default")}</option>
                <option value="low">{txt("Цена по возрастанию", "Arzonidan", "Price: low to high")}</option>
                <option value="high">{txt("Цена по убыванию", "Qimmatidan", "Price: high to low")}</option>
              </select></label>
            </div>
            <FavoriteShare items={favoriteProperties.map(p => ({ id: p.id, title: p.title }))} />
            {favoriteProperties.length === 0 ? <p className="mt-4 rounded-2xl bg-white p-6 text-[#806b74]">{favorites.length ? txt("По этим фильтрам ничего не найдено.", "Bu filtrlar bo‘yicha hech narsa topilmadi.", "No matches for these filters.") : txt("Пока пусто. Сохраняй объекты сердечком в каталоге.", "Hozircha bo‘sh. Obyektlarni yurakcha bilan saqlang.", "Tap the heart on a listing to save it here.")}</p> :
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{favoriteProperties.map(p => <article key={p.id} className="overflow-hidden rounded-2xl border border-[#eadde1] bg-white">
                <Link href={"/property/" + p.id}>{p.photos[0] && <LiveListingPhoto src={p.photos[0]} alt={p.title} fit="cover" className="h-48" enabled={p.livePhotoEnabled} />}<div className="p-4"><h3 className="font-semibold">{p.title}</h3><p className="mt-1 text-sm text-[#806b74]">{listingCardFacts(p, language)} · {p.price.toLocaleString(language === "EN" ? "en-US" : "ru-RU")} у.е.</p></div></Link>
                <button onClick={() => void removeFavorite(p.id)} className="m-4 mt-0 text-sm text-[#a22]">{txt("Убрать из избранного", "Saralanganlardan olib tashlash", "Remove from saved")}</button>
              </article>)}</div>}
          </>}
        </section>}

        {tab === "listings" && <section className="mt-6"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold">{txt("Мои объявления", "E’lonlarim", "My listings")}</h2>
          <select aria-label={txt("Статус объявления", "E’lon holati", "Listing status")} value={statusFilter} onChange={e => setStatusFilter(e.target.value as typeof statusFilter)} className="rounded-xl border border-[#eadde1] bg-white px-3 py-2 text-sm">
            <option value="all">{txt("Все статусы", "Barcha holatlar", "All statuses")}</option>
            {(["draft", "pending", "published", "rejected", "archived"] as const).map(status => <option key={status} value={status}>{localizedStatus(status)}</option>)}
          </select></div><div className="mt-4 grid gap-4 md:grid-cols-[2fr_1fr]"><ListingSearchField personal value={listingQuery} onChange={setListingQuery} suggestions={ownSearchSuggestions} /><ListingCategorySelect value={listingCategory} onChange={setListingCategory} /></div>{visibleSubmissions.length === 0 ? <p className="mt-4 rounded-2xl bg-white p-6 text-[#806b74]">{submissions.length ? txt("Нет объявлений по выбранным условиям.", "Bu holatda e’lonlar yo‘q.", "No listings match these filters.") : txt("Здесь появятся твои объявления и черновики.", "Bu yerda e’lonlar va qoralamalar ko‘rinadi.", "Your listings and drafts will appear here.")}</p> : <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{visibleSubmissions.map((item) => <article key={item.id} className="rounded-2xl border border-[#eadde1] bg-white p-5"><div className="flex flex-wrap justify-between gap-3"><h3 className="font-semibold">{item.payload.title || txt("Без названия", "Sarlavhasiz", "Untitled")}</h3><span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold">{localizedStatus(item.status)}</span></div><p className="mt-2 text-sm text-[#806b74]">{new Date(item.created_at).toLocaleDateString(language === "EN" ? "en-US" : language === "UZ" ? "uz-UZ" : "ru-RU")}</p>
          {(item.status === "pending" || item.status === "rejected") && <div role="status" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
            <p className="font-semibold">{item.status === "rejected" ? txt("Причина отказа", "Rad etish sababi", "Reason for rejection") : txt("Причина проверки", "Tekshiruv sababi", "Reason for review")}</p>
            <p className="mt-1">{item.moderation_note || item.review_flag ? formatReviewReason(item.moderation_note || item.review_flag || "") : txt("Причина прежней проверки не сохранена. Откройте объявление и отправьте его повторно.", "Avvalgi tekshiruv sababi saqlanmagan. E’lonni ochib qayta yuboring.", "The previous review reason was not saved. Open the listing and submit it again.")}</p>
          </div>}
          {listingImages[item.photo_paths[0]] && <img src={listingImages[item.photo_paths[0]]} alt="" className="mt-3 h-36 w-full rounded-xl object-cover" />}
          <p className="mt-2 text-sm text-[#806b74]">{listingCardFacts({ district: item.payload.district, rooms: Number(item.payload.rooms), area: Number(item.payload.area), floor: Number(item.payload.floor), totalFloors: Number(item.payload.totalFloors) }, language)}</p>
          {item.payload.price && <p className="mt-2 font-semibold">{Number(item.payload.price).toLocaleString(language === "EN" ? "en-US" : "ru-RU")} у.е.</p>}
          {item.status === "published" && <label className="mt-3 flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" className="h-4 w-4 accent-[#781e38]" checked={coverEnabled(item)} disabled={busy}
              onChange={event => void updatePublishedCover(item, event.target.checked)} />
            {txt("Живая обложка 3D", "Jonli 3D muqova", "Live 3D cover")}
          </label>}
          {(item.status === "draft" || item.status === "rejected" || item.status === "pending") && <div className="mt-3 flex flex-wrap gap-3 text-sm text-[#781e38]">
            <button disabled={busy} onClick={() => editListing(item)}>{item.status === "rejected" ? txt("Исправить и отправить повторно", "Tuzatib qayta yuborish", "Edit and resubmit") : txt("Редактировать", "Tahrirlash", "Edit")}</button>
            <button disabled={busy} onClick={() => void saveListing("archive", item)}>{txt("В архив", "Arxivga", "Archive")}</button>
          </div>}
          {item.published_property_id && <Link className="mt-3 inline-block text-sm text-[#781e38]" href={`/property/${item.published_property_id}`}>{txt("Открыть в каталоге", "Katalogda ko‘rish", "View in listings")}</Link>}
        </article>)}</div>}</section>}
      </section>
    </main>
  );
}
