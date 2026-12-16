"use client";

import Link from "next/link";
import FavoriteShare from "./FavoriteShare";
import FavoriteCompare from "./FavoriteCompare";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { supabase } from "../lib/supabase";
import { getListingFieldErrors, getListingTextHint } from "../lib/user-listing-check";
import { compressPhoto } from "../lib/property-photo";
import type { PublicProperty } from "../lib/public-properties";
import { categoryLabels } from "../lib/public-properties";
import type { User } from "@supabase/supabase-js";
import { propertyAmenities, type PropertyAmenityId } from "../lib/property-amenities";
import { useSiteLanguage } from "../components/SiteLanguage";
import { siteText } from "../lib/site-language";
import { editListingPhoto, type PhotoEditAction } from "./photo-tools";

type AuthMode = "login" | "signup" | "forgot";
type AuthChannel = "telegram" | "email";
type ListingDraft = {
  title: string; category: "sale" | "rent" | "newbuild" | "houses"; district: string; complex: string;
  rooms: string; area: string; floor: string; totalFloors: string; price: string; phone: string;
  address: string; landmark: string; description: string;
};
type SavedFields = Partial<ListingDraft> & {
  poster_type?: "owner" | "realtor"; amenities?: PropertyAmenityId[];
  mortgage_available?: boolean; mortgage_amount?: string; condition?: string; layout?: string;
};
type UserSubmission = {
  id: string; status: "draft" | "pending" | "published" | "rejected" | "archived";
  payload: SavedFields; created_at: string; moderation_note: string | null;
  published_property_id: string | null; photo_paths: string[]; revision: number;
};
const statusLabels = { draft: "Черновик", pending: "Проверяется", published: "Опубликовано", rejected: "Отклонено", archived: "Архив" };
type ListingFilter = "all" | UserSubmission["status"];
const bucket = "property-submission-photos";
type ListingPhoto = { id: string; file?: File; path?: string; name: string; previewUrl?: string };
const allowedImages = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;

const emptyDraft: ListingDraft = { title: "", category: "sale", district: "", complex: "", rooms: "", area: "", floor: "", totalFloors: "", price: "", phone: "", address: "", landmark: "", description: "" };
const inputClass = "mt-1 w-full rounded-xl border border-[#e5d9de] bg-white px-4 py-3 text-sm outline-none focus:border-[#781e38]";
const categories: ListingDraft["category"][] = ["sale", "rent", "newbuild", "houses"];
const telegramAuthEnabled = process.env.NEXT_PUBLIC_TELEGRAM_AUTH_ENABLED === "true";

function accountRedirectUrl(path: string, query?: Record<string, string>) {
  const origin = window.location.origin;
  const url = new URL(path, origin);
  for (const [key, value] of Object.entries(query ?? {})) url.searchParams.set(key, value);
  return url.toString();
}

function PasswordEye({ visible, onToggle }: { visible: boolean; onToggle: () => void }) {
  return <button type="button" onClick={onToggle} aria-label={visible ? "Скрыть пароль" : "Показать пароль"} aria-pressed={visible}
    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-2 text-[#806b74] hover:bg-[#faf7f7] focus-visible:outline-2 focus-visible:outline-[#781e38]">
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {visible ? <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></> : <><path d="M3 3l18 18"/><path d="M10.6 5.2A10.8 10.8 0 0 1 12 5c6.5 0 10 7 10 7a15 15 0 0 1-3 3.7M6.2 6.2C3.5 8 2 12 2 12s3.5 7 10 7c1.5 0 2.8-.4 4-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></>}
    </svg>
  </button>;
}
const districts = [
  "Алмазарский район", "Бектемирский район", "Мирабадский район", "Мирзо-Улугбекский район",
  "Сергелийский район", "Учтепинский район", "Чиланзарский район", "Шайхантахурский район",
  "Юнусабадский район", "Яккасарайский район", "Яшнабадский район", "Янгихаётский район",
];

export default function AccountClient({ properties, messageDestination }: { properties: PublicProperty[]; messageDestination?: string }) {
  const { language } = useSiteLanguage();
  const txt = (ru: string, uz: string, en: string) => siteText(language, ru, uz, en);
  const localizedStatus = (status: UserSubmission["status"]) => status === "draft"
    ? txt("Черновик", "Qoralama", "Draft")
    : status === "pending" ? txt("Проверяется", "Tekshirilmoqda", "Under review")
      : status === "published" ? txt("Опубликовано", "E’lon qilindi", "Published")
        : status === "rejected" ? txt("Отклонено", "Rad etildi", "Rejected")
          : txt("Архив", "Arxiv", "Archived");
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [mode, setMode] = useState<AuthMode>("login");
  const [authChannel, setAuthChannel] = useState<AuthChannel>("telegram");
  const [phone, setPhone] = useState("");
  const [telegramCode, setTelegramCode] = useState("");
  const [telegramCodeSent, setTelegramCodeSent] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [confirmationPending, setConfirmationPending] = useState(false);
  const [emailConfirmedReturn, setEmailConfirmedReturn] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [touchedFields, setTouchedFields] = useState<string[]>([]);
  const [showFieldErrors, setShowFieldErrors] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [tab, setTab] = useState<"submit" | "favorites" | "listings">("submit");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [submissions, setSubmissions] = useState<UserSubmission[]>([]);
  const [listingFilter, setListingFilter] = useState<ListingFilter>("all");
  const [draft, setDraft] = useState<ListingDraft>(emptyDraft);
  const draftId = useRef<string | null>(null);
  const [editing, setEditing] = useState<UserSubmission | null>(null);
  const [photos, setPhotos] = useState<ListingPhoto[]>([]);
  const [photoBusyId, setPhotoBusyId] = useState<string | null>(null);
  const [maskPhotoId, setMaskPhotoId] = useState<string | null>(null);
  const [photoToolMessage, setPhotoToolMessage] = useState("");
  const photoUrls = useRef(new Set<string>());
  const photoLoadVersion = useRef(0);
  const [condition, setCondition] = useState("");
  const [layout, setLayout] = useState("");
  const loadVersion = useRef(0);
  const ownerRef = useRef<string | null>(null);
  const [mortgageAvailable, setMortgageAvailable] = useState(false);
  const [mortgageAmount, setMortgageAmount] = useState("");
  const [posterType, setPosterType] = useState<"owner" | "realtor">("owner");
  const [amenities, setAmenities] = useState<PropertyAmenityId[]>([]);
  const publishedById = useMemo(() => new Map(properties.map((property) => [property.id, property])), [properties]);

  const loadPrivateData = useCallback(async (knownUser?: User | null) => {
    const version = ++loadVersion.current;
    const user = knownUser === undefined ? (await supabase.auth.getUser()).data.user : knownUser;
    if (loadVersion.current !== version) return;
    if (ownerRef.current !== (user?.id ?? null)) {
      ownerRef.current = user?.id ?? null;
      draftId.current = null;
      setTouchedFields([]); setShowFieldErrors(false);
      setFavorites([]); setSubmissions([]); setDraft(emptyDraft);
      setEditing(null); setPhotos([]); setCondition(""); setLayout("");
      setMortgageAvailable(false); setMortgageAmount(""); setPosterType("owner"); setAmenities([]);
    }
    setUserEmail(user?.email || user?.phone || null);
    setCheckingAuth(false);
    if (!user) { setFavorites([]); setSubmissions([]); return; }
    const [favoriteResult, submissionResult] = await Promise.all([
      supabase.from("property_favorites").select("property_id").eq("user_id", user.id),
      supabase.from("property_submissions").select("id,status,payload,created_at,moderation_note,published_property_id,photo_paths,revision").eq("owner_id", user.id).order("created_at", { ascending: false }),
    ]);
    if (loadVersion.current !== version) return;
    if (favoriteResult.error || submissionResult.error) {
      setError("Не удалось загрузить кабинет. Нужно подключить структуру пользовательских данных в Supabase.");
      return;
    }
    setFavorites((favoriteResult.data ?? []).map((item) => item.property_id as string));
    setSubmissions((submissionResult.data ?? []) as UserSubmission[]);
  }, []);

  useEffect(() => () => {
    photoLoadVersion.current++;
    for (const url of photoUrls.current) URL.revokeObjectURL(url);
    photoUrls.current.clear();
  }, []);

  useEffect(() => {
    const confirmationReturn = new URLSearchParams(window.location.search).get("email_confirmed") === "1";
    if (confirmationReturn) {
      setMode("login");
      setConfirmationPending(false);
      setEmailConfirmedReturn(true);
      const cleanUrl = new URL(window.location.href);
      cleanUrl.searchParams.delete("email_confirmed");
      window.history.replaceState({}, "", cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
      void (async () => {
        const { data: { session } } = await supabase.auth.getSession();
        if (session) await supabase.auth.signOut();
        await loadPrivateData(null);
      })();
    }
    const initialLoad = confirmationReturn ? undefined : window.setTimeout(() => void loadPrivateData(), 0);
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") setRecoveryMode(true);
      if (confirmationReturn) return;
      window.setTimeout(() => void loadPrivateData(session?.user ?? null), 0);
    });
    const nextTab = new URLSearchParams(window.location.search).get("next");
    if (nextTab === "favorites") setTab("favorites");
    else if (nextTab === "submit") setTab("submit");
    return () => { if (initialLoad) window.clearTimeout(initialLoad); ++loadVersion.current; subscription.unsubscribe(); };
  }, [loadPrivateData]);

  useEffect(() => {
    if (messageDestination && userEmail && !recoveryMode) window.location.replace(messageDestination);
  }, [messageDestination, userEmail, recoveryMode]);

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      if (mode === "signup") {
        if (password.length < 8) throw new Error("Пароль должен содержать не менее 8 символов.");
        const confirmationQuery: Record<string, string> = { email_confirmed: "1" };
        if (messageDestination) {
          const params = new URL(messageDestination, window.location.origin).searchParams;
          if (params.get("object")) confirmationQuery.messageFor = params.get("object")!;
          else if (params.get("thread")) confirmationQuery.messageThread = params.get("thread")!;
          else confirmationQuery.next = "messages";
        }
        const { data, error: authError } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: accountRedirectUrl("/account", confirmationQuery) } });
        if (authError) throw authError;
        if (data.session) {
          setNotice("Аккаунт создан. Добро пожаловать в A.G.A. Estate.");
        } else {
          setConfirmationPending(true);
          setEmailConfirmedReturn(false);
        }
      } else if (mode === "forgot") {
        const { error: authError } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: accountRedirectUrl("/account") });
        if (authError) throw authError;
        setNotice("Если аккаунт существует, письмо для восстановления уже отправлено.");
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (authError) throw authError;
        setEmailConfirmedReturn(false);
        setNotice("Вход выполнен."); await loadPrivateData();
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Не удалось выполнить запрос."); }
    finally { setBusy(false); }
  }

  function normalizePhone(value: string) {
    const digits = value.replace(/\D/g, "");
    if (digits.length === 9) return "+998" + digits;
    if (digits.length === 12 && digits.startsWith("998")) return "+" + digits;
    if (value.trim().startsWith("+") && digits.length >= 10 && digits.length <= 15) return "+" + digits;
    throw new Error("Введи номер в международном формате, например +998 90 123 45 67.");
  }

  async function requestTelegramCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const normalizedPhone = normalizePhone(phone);
      const { error: authError } = await supabase.auth.signInWithOtp({
        phone: normalizedPhone,
        options: { shouldCreateUser: mode === "signup" },
      });
      if (authError) throw authError;
      setPhone(normalizedPhone);
      setTelegramCodeSent(true);
      setNotice(`Код отправлен в Telegram на ${normalizedPhone}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось отправить код.");
    } finally { setBusy(false); }
  }

  async function verifyTelegramCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const normalizedPhone = normalizePhone(phone);
      const { data, error: authError } = await supabase.auth.verifyOtp({
        phone: normalizedPhone,
        token: telegramCode.trim(),
        type: "sms",
      });
      if (authError) throw authError;
      setTelegramCodeSent(false); setTelegramCode("");
      setEmailConfirmedReturn(false);
      setNotice("Номер подтверждён. Ты вошёл в личный кабинет.");
      await loadPrivateData(data.user);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Код не подошёл. Проверь его и попробуй ещё раз.");
    } finally { setBusy(false); }
  }

  function editListing(item: UserSubmission | null) {
    setShowFieldErrors(false);
    setTouchedFields([]);
    draftId.current = null;
    setEditing(item);
    setDraft({ ...emptyDraft, ...item?.payload });
    setCondition(item?.payload.condition ?? "");
    setLayout(item?.payload.layout ?? "");
    setMortgageAvailable(Boolean(item?.payload.mortgage_available));
    setMortgageAmount(item?.payload.mortgage_amount ?? "");
    setPosterType(item?.payload.poster_type ?? "owner");
    setAmenities(item?.payload.amenities ?? []);
    const version = ++photoLoadVersion.current;
    const storedPhotos = (item?.photo_paths ?? []).map((path, index) => ({ id: path, path, name: "Фото " + (index + 1) }));
    setPhotos(storedPhotos);
    if (storedPhotos.length) {
      void supabase.storage.from(bucket).createSignedUrls(storedPhotos.map(photo => photo.path!), 3600).then(({ data }) => {
        if (version !== photoLoadVersion.current) return;
        const urls = data ?? [];
        setPhotos(current => current.map((photo, index) => ({ ...photo, previewUrl: urls[index]?.signedUrl ?? photo.previewUrl })));
      });
    }
    setMaskPhotoId(null); setPhotoToolMessage("");
    setTab("submit"); setNotice(""); setError("");
  }

  function selectPhotos(files: FileList | null) {
    if (!files?.length) return;
    const selected = Array.from(files);
    if (selected.some(file => !(file.type in allowedImages) || file.size > 25 * 1024 * 1024)) {
      setError("Выберите JPEG, PNG или WebP размером до 25 МБ."); return;
    }
    if (selected.length + photos.length > 20) { setError("Можно загрузить не более 20 фотографий."); return; }
    const additions = selected.map(file => {
      const previewUrl = URL.createObjectURL(file);
      photoUrls.current.add(previewUrl);
      return { id: crypto.randomUUID(), file, name: file.name, previewUrl };
    });
    setPhotos(current => [...current, ...additions]);
    setPhotoToolMessage(""); setError("");
  }

  async function applyPhotoEdit(photoId: string, action: PhotoEditAction, point?: { x: number; y: number }) {
    const photo = photos.find(entry => entry.id === photoId);
    if (!photo || (!photo.file && !photo.previewUrl) || photoBusyId) return;
    setPhotoBusyId(photoId); setPhotoToolMessage(""); setMaskPhotoId(null);
    try {
      const edited = await editListingPhoto(photo.file ?? photo.previewUrl!, action, point);
      const previewUrl = URL.createObjectURL(edited);
      photoUrls.current.add(previewUrl);
      setPhotos(current => current.map(entry => entry.id === photoId ? { ...entry, file: edited, previewUrl, name: edited.name } : entry));
      setPhotoToolMessage("Изменение применено к фото. Проверь результат перед отправкой.");
    } catch {
      setPhotoToolMessage("Не удалось обработать фото. Попробуй выбрать исходный файл ещё раз.");
    } finally { setPhotoBusyId(null); }
  }

  async function saveListing(action: "save" | "submit" | "archive", target = editing) {
    if (busy) return;
    setBusy(true); setError(""); setNotice("");
    let userId: string | undefined;
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || (!user.email_confirmed_at && !user.phone_confirmed_at)) { setError("Войдите и подтвердите почту или номер телефона."); return; }
      userId = user.id;
      const id = target?.id ?? (draftId.current ??= crypto.randomUUID());
      const payload = { ...draft, phone: draft.phone.trim(), district: draft.district.trim(),
        poster_type: posterType, amenities, condition, layout,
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
          const { error: uploadError } = await supabase.storage.from(bucket).upload(path, file, { upsert: Boolean(entry.path) });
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
        if (item.status === "rejected") setError(item.moderation_note ?? "Исправьте объявление и отправьте его повторно.");
        else setNotice(action === "submit" ? "Объявление отправлено на проверку." : "Черновик сохранён.");
        if (item.status === "pending") setTab("listings");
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
    setUserEmail(null); setFavorites([]); setSubmissions([]); setDraft(emptyDraft); setEditing(null); setPhotos([]);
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
        <h1 className="mt-5 text-3xl font-semibold">{confirmationPending ? "Подтверди email" : telegramAuthEnabled && authChannel === "telegram" ? mode === "signup" ? "Создать кабинет" : "Вход в кабинет" : mode === "signup" ? "Создать кабинет" : mode === "forgot" ? "Восстановить пароль" : "Вход в кабинет"}</h1>
        <p className="mt-2 text-sm text-[#806b74]">Избранные объекты и объявления на модерации — в одном месте.</p>
        {!confirmationPending && telegramAuthEnabled && <div className="mt-6 grid grid-cols-2 gap-2 rounded-xl bg-[#faf7f7] p-1">
          <button type="button" onClick={() => { setAuthChannel("telegram"); setMode("login"); setError(""); setNotice(""); setTelegramCodeSent(false); }} className={`rounded-lg px-3 py-2 text-sm font-semibold ${authChannel === "telegram" ? "bg-[#781e38] text-white" : "text-[#806b74]"}`}>Код в Telegram</button>
          <button type="button" onClick={() => { setAuthChannel("email"); setMode("login"); setError(""); setNotice(""); setTelegramCodeSent(false); }} className={`rounded-lg px-3 py-2 text-sm font-semibold ${authChannel === "email" ? "bg-[#781e38] text-white" : "text-[#806b74]"}`}>Email</button>
        </div>}
        {emailConfirmedReturn && <div className="mt-6 rounded-2xl border-2 border-[#781e38] bg-[#fff7f9] p-5" role="status">
          <p className="text-lg font-bold text-[#781e38]">Почта подтверждена!</p>
          <p className="mt-2 text-sm leading-6 text-[#4f3440]"><strong>Остался последний шаг: войди в кабинет с тем же email и паролем.</strong> После входа сможешь подать объявление и следить за модерацией.</p>
        </div>}
        {confirmationPending ? <div className="mt-6 rounded-2xl border border-[#eadde1] bg-[#fff7f9] p-5" role="status">
          <h2 className="text-lg font-bold text-[#781e38]">Проверь почту</h2>
          <p className="mt-2 text-sm leading-6">Мы отправили письмо на <strong>{email}</strong>. Открой письмо и подтверди адрес по ссылке.</p>
          <p className="mt-2 text-sm leading-6"><strong>После подтверждения откроется эта страница. Затем отдельно войди в кабинет</strong> — используй тот же email и пароль.</p>
          <button type="button" onClick={() => { setConfirmationPending(false); setMode("login"); setPassword(""); setError(""); }} className="mt-4 w-full rounded-xl bg-[#781e38] px-5 py-3 font-bold text-white">Понятно — перейти ко входу</button>
        </div> : telegramAuthEnabled && authChannel === "telegram" ? telegramCodeSent ? <form onSubmit={verifyTelegramCode} className="mt-7 space-y-4">
          <p className="rounded-xl bg-[#fff7f9] p-4 text-sm leading-6">Введи код из Telegram, отправленный на <strong>{phone}</strong>.</p>
          <label className="block text-sm">Код подтверждения<input className={inputClass} type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{4,8}" minLength={4} maxLength={8} required value={telegramCode} onChange={(event) => setTelegramCode(event.target.value.replace(/\D/g, ""))} /></label>
          <button disabled={busy} className="w-full rounded-xl bg-[#781e38] px-5 py-3 font-semibold text-white disabled:opacity-60">{busy ? "Проверяю…" : "Подтвердить и войти"}</button>
          <button type="button" disabled={busy} onClick={() => { setTelegramCodeSent(false); setTelegramCode(""); setError(""); setNotice(""); }} className="w-full py-2 text-sm text-[#781e38]">Изменить номер</button>
        </form> : <form onSubmit={requestTelegramCode} className="mt-7 space-y-4">
          <label className="block text-sm">Номер телефона<input className={inputClass} type="tel" autoComplete="tel" inputMode="tel" placeholder="+998 90 123 45 67" required value={phone} onChange={(event) => setPhone(event.target.value)} /></label>
          <p className="text-xs leading-5 text-[#806b74]">Код придёт в Telegram. Если кабинета ещё нет, сначала выбери создание аккаунта.</p>
          <button disabled={busy} className="w-full rounded-xl bg-[#781e38] px-5 py-3 font-semibold text-white disabled:opacity-60">{busy ? "Отправляю код…" : "Получить код в Telegram"}</button>
        </form> : <form onSubmit={handleAuth} className="mt-7 space-y-4">
          <label className="block text-sm">Email<input className={inputClass} type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          {mode !== "forgot" && <label className="block text-sm">Пароль<span className="relative block"><input className={inputClass + " pr-12"} type={showPassword ? "text" : "password"} autoComplete={mode === "signup" ? "new-password" : "current-password"} minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} /><PasswordEye visible={showPassword} onToggle={() => setShowPassword((value) => !value)} /></span></label>}
          <button disabled={busy} className={`w-full rounded-xl bg-[#781e38] px-5 py-3 text-white disabled:opacity-60 ${emailConfirmedReturn ? "text-base font-extrabold ring-4 ring-[#f4dce4]" : "font-semibold"}`}>{busy ? "Подожди…" : mode === "signup" ? "Зарегистрироваться" : mode === "forgot" ? "Отправить ссылку" : emailConfirmedReturn ? "Войти в кабинет" : "Войти"}</button>
        </form>}
        {error && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</p>}
        {notice && <p className="mt-4 rounded-xl bg-green-50 p-3 text-sm text-green-800" role="status">{notice}</p>}
        {!confirmationPending && <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-sm text-[#781e38]">
          {mode !== "login" && <button onClick={() => { setMode("login"); setError(""); setNotice(""); }}>Войти</button>}
          {mode !== "signup" && <button onClick={() => { setMode("signup"); setError(""); setNotice(""); setTelegramCodeSent(false); }}>Создать аккаунт</button>}
          {authChannel === "email" && mode !== "forgot" && <button onClick={() => { setMode("forgot"); setError(""); setNotice(""); }}>Забыли пароль?</button>}
        </div>}
        <Link href="/catalog" className="mt-7 inline-block text-sm text-[#806b74]">← Вернуться в каталог</Link>
      </section>
    </main>
  );

  return (
    <main className="min-h-screen bg-[#faf7f7] text-[#25171d]">
      <div className="border-b border-[#eadde1] bg-white"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-end gap-4 px-5 py-3 text-sm"><span className="text-[#806b74]">{userEmail} </span><Link href="/messages" className="font-medium text-[#781e38]">{txt("Сообщения", "Xabarlar", "Messages")}</Link><button onClick={logout} className="font-medium text-[#781e38]">{txt("Выйти", "Chiqish", "Sign out")}</button></div></div>
      <section className="mx-auto max-w-6xl px-5 py-9">
        <Link href="/account/alerts" className="mb-3 inline-flex rounded-full border border-[#eadde1] bg-white px-4 py-2 text-sm font-semibold text-[#781e38]">
          {txt("Уведомления", "Bildirishnomalar", "Notifications")}
        </Link>
        <p className="text-xs uppercase tracking-[0.25em] text-[#a34d68]">{txt("Личный кабинет", "Shaxsiy kabinet", "My account")}</p><h1 className="mt-2 text-3xl font-semibold">{txt("Привет!", "Salom!", "Hello!")}</h1>
        <div className="mt-7 flex flex-wrap gap-2">{([ ["submit", txt("Подать объявление", "E’lon joylashtirish", "Post a listing")], ["favorites", `${txt("Избранное", "Saralanganlar", "Saved") } (${favorites.length})`], ["listings", `${txt("Мои объявления", "E’lonlarim", "My listings")} (${submissions.length})`] ] as const).map(([id, label]) => <button key={id} onClick={() => { if (id === "submit" && editing?.status === "pending") editListing(null); else setTab(id); }} className={`rounded-full border px-4 py-2 text-sm ${tab === id ? "border-[#781e38] bg-[#781e38] text-white" : "border-[#eadde1] bg-white"}`}>{label}</button>)}</div>
        {error && <p className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</p>}{notice && <p className="mt-5 rounded-xl bg-green-50 p-3 text-sm text-green-800" role="status">{notice}</p>}
        {tab === "submit" && <section id="submit" className="mt-6 rounded-2xl border border-[#eadde1] bg-white p-5 sm:p-7"><h2 className="text-xl font-semibold">{editing ? txt("Редактировать объявление", "E’lonni tahrirlash", "Edit listing") : txt("Новое объявление", "Yangi e’lon", "New listing")}</h2><p className="mt-2 text-sm text-[#806b74]">{txt("Сначала объявление увидит модератор. После одобрения оно появится в каталоге.", "Avval e’lon moderatorga yuboriladi. Tasdiqlangach, katalogda ko‘rinadi.", "A moderator reviews the listing before it appears in the catalog.")}</p>
          <form noValidate onSubmit={submitListing} onBlur={(event) => {
            const field = event.target;
            if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement) || !field.name || (field instanceof HTMLInputElement && field.type === "file")) return;
            setTouchedFields((current) => current.includes(field.name) ? current : [...current, field.name]);
          }} className="mt-6 grid gap-4 sm:grid-cols-2">
            <label className="text-sm sm:col-span-2">{txt("Заголовок", "Sarlavha", "Title")} *<input name="title" aria-invalid={Boolean(fieldErrors.title)} aria-describedby={fieldErrors.title ? "listing-error-title" : undefined} className={inputClass} required maxLength={120} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />{fieldMessage("title")}</label>
            <label className="text-sm">{txt("Тип объявления", "E’lon turi", "Listing type")}<select className={inputClass} value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value as ListingDraft["category"] })}>{categories.map((c) => <option key={c} value={c}>{categoryLabels[c]}</option>)}</select></label>
            <label className="text-sm">{txt("Цена, у.е.", "Narxi, sh.b.", "Price, USD")} *<input name="price" aria-invalid={Boolean(fieldErrors.price)} aria-describedby={fieldErrors.price ? "listing-error-price" : undefined} className={inputClass} type="number" min="1" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} />{fieldMessage("price")}</label>
            <label className="text-sm">{txt("Жилой комплекс", "Turar joy majmuasi", "Residential complex")}<input className={inputClass} value={draft.complex} onChange={(e) => setDraft({ ...draft, complex: e.target.value })} /></label>
            <label className="text-sm">{txt("Район", "Tuman", "District")} *<input name="district" aria-invalid={Boolean(fieldErrors.district)} aria-describedby={fieldErrors.district ? "listing-error-district" : undefined} className={inputClass} value={draft.district} onChange={(e) => setDraft({ ...draft, district: e.target.value })} />{fieldMessage("district")}</label>
            <label className="text-sm">{txt("Комнат", "Xonalar", "Bedrooms")}<input className={inputClass} type="number" min="0" value={draft.rooms} onChange={(e) => setDraft({ ...draft, rooms: e.target.value })} /></label>
            <label className="text-sm">{txt("Площадь, м²", "Maydon, m²", "Area, m²")} *<input name="area" aria-invalid={Boolean(fieldErrors.area)} aria-describedby={fieldErrors.area ? "listing-error-area" : undefined} className={inputClass} type="number" min="0.01" step="0.01" value={draft.area} onChange={(e) => setDraft({ ...draft, area: e.target.value })} />{fieldMessage("area")}</label>
            <label className="text-sm">{txt("Этаж", "Qavat", "Floor")} *<input name="floor" aria-invalid={Boolean(fieldErrors.floor)} aria-describedby={fieldErrors.floor ? "listing-error-floor" : undefined} className={inputClass} type="number" min="0" value={draft.floor} onChange={(e) => setDraft({ ...draft, floor: e.target.value })} />{fieldMessage("floor")}</label>
            <label className="text-sm">{txt("Этажность дома", "Uy qavatlari", "Total floors")} *<input name="totalFloors" aria-invalid={Boolean(fieldErrors.totalFloors)} aria-describedby={fieldErrors.totalFloors ? "listing-error-totalFloors" : undefined} className={inputClass} type="number" min="0" value={draft.totalFloors} onChange={(e) => setDraft({ ...draft, totalFloors: e.target.value })} />{fieldMessage("totalFloors")}</label>
            <label className="text-sm">{txt("Адрес", "Manzil", "Address")}<input className={inputClass} value={draft.address} onChange={(e) => setDraft({ ...draft, address: e.target.value })} /></label>
            <label className="text-sm">{txt("Ориентир", "Mo‘ljal", "Landmark")}<input className={inputClass} value={draft.landmark} onChange={(e) => setDraft({ ...draft, landmark: e.target.value })} /></label>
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
              {photos.length > 0 && <p className="mt-3 text-xs text-[#806b74]">{photos.length} из 20 фото. Первая миниатюра — главное фото. Кнопка «Скрыть номер / лого» попросит коснуться нужного места, чтобы закрыть его размытием.</p>}
              {photoToolMessage && <p className="mt-2 text-sm text-[#806b74]" role="status">{photoToolMessage}</p>}
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {photos.map((photo, index) => <article key={photo.id} className="overflow-hidden rounded-xl border border-[#eadde1] bg-white">
                  <div className="relative aspect-[4/3] bg-[#f5f0f2]">
                    {photo.previewUrl ? <img src={photo.previewUrl} alt={`${index === 0 ? "Главное фото" : `Фото ${index + 1}`} объявления: ${photo.name}`} className="h-full w-full select-none object-contain" draggable={false} onClick={maskPhotoId === photo.id ? event => { const rect = event.currentTarget.getBoundingClientRect(); void applyPhotoEdit(photo.id, "mask", { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height }); } : undefined} /> : <div className="flex h-full items-center justify-center text-xs text-[#806b74]">Загружаю превью…</div>}
                    <span className="absolute left-2 top-2 rounded-full bg-[#781e38] px-2 py-1 text-[10px] font-semibold text-white">{index === 0 ? "Главное" : `Фото ${index + 1}`}</span>
                    {photoBusyId === photo.id && <span className="absolute inset-x-0 bottom-0 bg-black/70 p-1 text-center text-xs text-white">Обрабатываю…</span>}
                  </div>
                  <div className="space-y-2 p-2">
                    <p className="truncate text-xs" title={photo.name}>{photo.name}</p>
                    <div className="flex flex-wrap gap-1.5 text-[11px]">
                      {index > 0 && <button type="button" className="rounded-lg border px-2 py-1" onClick={() => setPhotos(current => [photo, ...current.filter(entry => entry.id !== photo.id)])}>Сделать главным</button>}
                      <button type="button" disabled={!photo.previewUrl || Boolean(photoBusyId)} className="rounded-lg border px-2 py-1 disabled:opacity-50" onClick={() => void applyPhotoEdit(photo.id, "brighten")}>Осветлить</button>
                      <button type="button" disabled={!photo.previewUrl || Boolean(photoBusyId)} className="rounded-lg border px-2 py-1 disabled:opacity-50" onClick={() => void applyPhotoEdit(photo.id, "crop")}>Обрезать края</button>
                      <button type="button" disabled={!photo.previewUrl || Boolean(photoBusyId)} className="rounded-lg border px-2 py-1 disabled:opacity-50" onClick={() => void applyPhotoEdit(photo.id, "watermark")}>Лого A.G.A.</button>
                      <button type="button" disabled={!photo.previewUrl || Boolean(photoBusyId)} className={`rounded-lg border px-2 py-1 disabled:opacity-50 ${maskPhotoId === photo.id ? "border-[#781e38] bg-[#781e38] text-white" : ""}`} onClick={() => { setMaskPhotoId(maskPhotoId === photo.id ? null : photo.id); setPhotoToolMessage(maskPhotoId === photo.id ? "" : "Нажми на номер или логотип прямо на фото — эта область будет размыта."); }}>Скрыть номер / лого</button>
                      <button type="button" disabled={Boolean(photoBusyId)} className="rounded-lg border border-red-200 px-2 py-1 text-red-700 disabled:opacity-50" onClick={() => setPhotos(current => current.filter(entry => entry.id !== photo.id))}>Убрать</button>
                    </div>
                  </div>
                </article>)}
              </div>
            </fieldset>
            {showFieldErrors && Object.keys(fieldErrors).length > 0 && <p role="alert" className="text-sm font-medium text-red-800 sm:col-span-2">{txt("Проверьте выделенные поля, затем отправьте объявление снова.", "Ajratilgan maydonlarni tekshirib, e’lonni qayta yuboring.", "Check the highlighted fields, then submit the listing again.")}</p>}
            <div className="flex flex-wrap gap-3 sm:col-span-2">
              <button type="button" disabled={busy} onClick={() => void saveListing("save")} className="rounded-xl border px-5 py-3 font-semibold disabled:opacity-60">{txt("Сохранить черновик", "Qoralamani saqlash", "Save draft")}</button>
              <button disabled={busy} className="rounded-xl bg-[#781e38] px-5 py-3 font-semibold text-white disabled:opacity-60">{busy ? txt("Сохраняю…", "Saqlanmoqda…", "Saving…") : txt("Отправить на проверку", "Tekshiruvga yuborish", "Submit for review")}</button>
              {editing && <button type="button" disabled={busy} onClick={() => editListing(null)}>{txt("Новое объявление", "Yangi e’lon", "New listing")}</button>}
            </div>
          </form>
        </section>}
        {tab === "favorites" && <section className="mt-6"><h2 className="text-xl font-semibold">{txt("Избранные объекты", "Saralangan obyektlar", "Saved properties")}</h2><FavoriteCompare items={favorites.flatMap(id => { const p = publishedById.get(id); return p ? [p] : []; })} /><FavoriteShare items={favorites.flatMap((id) => {
          const item = publishedById.get(id);
          return item ? [{ id: item.id, title: item.title }] : [];
        })} />{favorites.filter((id) => publishedById.has(id)).length === 0 ? <p className="mt-4 rounded-2xl bg-white p-6 text-[#806b74]">{txt("Пока пусто. Сохраняй понравившиеся объекты сердечком в каталоге.", "Hozircha bo‘sh. Katalogda yoqqan obyektlarni yurakcha bilan saqlang.", "Nothing saved yet. Tap the heart on any listing to save it here.")}</p> : <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{favorites.map((id) => publishedById.get(id)).filter((p): p is PublicProperty => Boolean(p)).map((p) => <article key={p.id} className="overflow-hidden rounded-2xl border border-[#eadde1] bg-white"><Link href={`/property/${p.id}`}><img src={p.photos[0] ?? ""} alt={p.title} className="h-48 w-full object-cover"/><div className="p-4"><h3 className="font-semibold">{p.title}</h3><p className="mt-1 text-sm text-[#806b74]">{p.area} м² · {p.price.toLocaleString(language === "EN" ? "en-US" : "ru-RU")} у.е.</p></div></Link><button onClick={() => void removeFavorite(p.id)} className="m-4 mt-0 text-sm text-[#a22]">{txt("Убрать из избранного", "Saralanganlardan olib tashlash", "Remove from saved")}</button></article>)}</div>}</section>}
        {tab === "listings" && <section className="mt-6"><h2 className="text-xl font-semibold">{txt("Мои объявления", "E’lonlarim", "My listings")}</h2>{submissions.length === 0 ? <p className="mt-4 rounded-2xl bg-white p-6 text-[#806b74]">{txt("Ты ещё не отправлял объявления.", "Siz hali e’lon yubormadingiz.", "You have not submitted any listings yet.")}</p> : <div className="mt-4 space-y-3">{submissions.map((item) => <article key={item.id} className="rounded-2xl border border-[#eadde1] bg-white p-5"><div className="flex flex-wrap justify-between gap-3"><h3 className="font-semibold">{item.payload.title || txt("Без названия", "Sarlavhasiz", "Untitled")}</h3><span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold">{localizedStatus(item.status)}</span></div><p className="mt-2 text-sm text-[#806b74]">{new Date(item.created_at).toLocaleDateString(language === "EN" ? "en-US" : language === "UZ" ? "uz-UZ" : "ru-RU")}{item.moderation_note ? ` · ${item.moderation_note}` : ""}</p>
          {(item.status === "draft" || item.status === "rejected") && <div className="mt-3 flex flex-wrap gap-3 text-sm text-[#781e38]">
            <button disabled={busy} onClick={() => editListing(item)}>{item.status === "rejected" ? txt("Исправить и отправить повторно", "Tuzatib qayta yuborish", "Edit and resubmit") : txt("Редактировать", "Tahrirlash", "Edit")}</button>
            <button disabled={busy} onClick={() => void saveListing("archive", item)}>{txt("В архив", "Arxivga", "Archive")}</button>
          </div>}
          {item.published_property_id && <Link className="mt-3 inline-block text-sm text-[#781e38]" href={`/property/${item.published_property_id}`}>{txt("Открыть в каталоге", "Katalogda ko‘rish", "View in listings")}</Link>}
        </article>)}</div>}</section>}
      </section>
    </main>
  );
}
