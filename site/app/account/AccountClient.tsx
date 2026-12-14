"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { supabase } from "../lib/supabase";
import { getListingFieldErrors, getListingTextHint } from "../lib/user-listing-check";
import { compressPhoto } from "../lib/property-photo";
import type { PublicProperty } from "../lib/public-properties";
import { categoryLabels } from "../lib/public-properties";
import type { User } from "@supabase/supabase-js";
import { propertyAmenities, type PropertyAmenityId } from "../lib/property-amenities";

type AuthMode = "login" | "signup" | "forgot";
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
const bucket = "property-submission-photos";
type ListingPhoto = { id: string; file?: File; path?: string; name: string };
const allowedImages = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;

const emptyDraft: ListingDraft = { title: "", category: "sale", district: "", complex: "", rooms: "", area: "", floor: "", totalFloors: "", price: "", phone: "", address: "", landmark: "", description: "" };
const inputClass = "mt-1 w-full rounded-xl border border-[#e5d9de] bg-white px-4 py-3 text-sm outline-none focus:border-[#781e38]";
const categories: ListingDraft["category"][] = ["sale", "rent", "newbuild", "houses"];

export default function AccountClient({ properties, messageDestination }: {
  properties: PublicProperty[];
  messageDestination?: string;
}) {
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [touchedFields, setTouchedFields] = useState<string[]>([]);
  const [showFieldErrors, setShowFieldErrors] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [tab, setTab] = useState<"submit" | "favorites" | "listings">("submit");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [submissions, setSubmissions] = useState<UserSubmission[]>([]);
  const [draft, setDraft] = useState<ListingDraft>(emptyDraft);
  const draftId = useRef<string | null>(null);
  const [editing, setEditing] = useState<UserSubmission | null>(null);
  const [photos, setPhotos] = useState<ListingPhoto[]>([]);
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
    setUserEmail(user?.email ?? null);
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

  useEffect(() => {
    void loadPrivateData();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") setRecoveryMode(true);
      window.setTimeout(() => void loadPrivateData(session?.user ?? null), 0);
    });
    if (new URLSearchParams(window.location.search).get("next") === "favorites") setTab("favorites");
    return () => { ++loadVersion.current; subscription.unsubscribe(); };
  }, [loadPrivateData]);

  useEffect(() => {
    if (messageDestination && userEmail && !recoveryMode) window.location.replace(messageDestination);
  }, [messageDestination, userEmail, recoveryMode]);

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      if (mode === "signup") {
        if (password.length < 8) throw new Error("Пароль должен содержать не менее 8 символов.");
        const returnTo = messageDestination ? window.location.pathname + window.location.search : "/account";
        const { data, error: authError } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: window.location.origin + returnTo } });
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

  async function saveListing(action: "save" | "submit" | "archive", target = editing) {
    if (busy) return;
    setBusy(true); setError(""); setNotice("");
    let userId: string | undefined;
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user?.email_confirmed_at) { setError("Войдите и подтвердите email."); return; }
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

  if (checkingAuth) return <main className="flex min-h-screen items-center justify-center bg-[#28171e] text-white">Загружаю кабинет…</main>;

  if (recoveryMode) return <main className="min-h-screen bg-[#28171e] px-5 py-12 text-[#25171d]"><section className="mx-auto max-w-md rounded-3xl bg-white p-7 shadow-xl sm:p-9">
    <Link href="/" className="text-xs font-semibold tracking-[0.3em] text-[#781e38]">A.G.A. ESTATE</Link><h1 className="mt-5 text-3xl font-semibold">Новый пароль</h1>
    <form onSubmit={saveNewPassword} className="mt-7 space-y-4"><label className="block text-sm">Пароль<input className={inputClass} type="password" autoComplete="new-password" minLength={8} required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} /></label>
      <label className="block text-sm">Повтори пароль<input className={inputClass} type="password" autoComplete="new-password" minLength={8} required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} /></label>
      <button disabled={busy} className="w-full rounded-xl bg-[#781e38] px-5 py-3 font-semibold text-white disabled:opacity-60">{busy ? "Сохраняю…" : "Сохранить пароль"}</button></form>
    {error && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</p>}{notice && <p className="mt-4 rounded-xl bg-green-50 p-3 text-sm text-green-800" role="status">{notice}</p>}
  </section></main>;

  if (!userEmail) return (
    <main className="min-h-screen bg-[#28171e] px-5 py-12 text-[#25171d]">
      <section className="mx-auto max-w-md rounded-3xl bg-white p-7 shadow-xl sm:p-9">
        <Link href="/" className="text-xs font-semibold tracking-[0.3em] text-[#781e38]">A.G.A. ESTATE</Link>
        <h1 className="mt-5 text-3xl font-semibold">{mode === "signup" ? "Создать кабинет" : mode === "forgot" ? "Восстановить пароль" : "Вход в кабинет"}</h1>
        <p className="mt-2 text-sm text-[#806b74]">Избранные объекты и объявления на модерации — в одном месте.</p>
        <form onSubmit={handleAuth} className="mt-7 space-y-4">
          <label className="block text-sm">Email<input className={inputClass} type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          {mode !== "forgot" && <label className="block text-sm">Пароль<input className={inputClass} type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} /></label>}
          <button disabled={busy} className="w-full rounded-xl bg-[#781e38] px-5 py-3 font-semibold text-white disabled:opacity-60">{busy ? "Подожди…" : mode === "signup" ? "Зарегистрироваться" : mode === "forgot" ? "Отправить ссылку" : "Войти"}</button>
        </form>
        {error && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</p>}
        {notice && <p className="mt-4 rounded-xl bg-green-50 p-3 text-sm text-green-800" role="status">{notice}</p>}
        <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-sm text-[#781e38]">
          {mode !== "login" && <button onClick={() => { setMode("login"); setError(""); setNotice(""); }}>Войти</button>}
          {mode !== "signup" && <button onClick={() => { setMode("signup"); setError(""); setNotice(""); }}>Создать аккаунт</button>}
          {mode !== "forgot" && <button onClick={() => { setMode("forgot"); setError(""); setNotice(""); }}>Забыли пароль?</button>}
        </div>
        <Link href="/catalog" className="mt-7 inline-block text-sm text-[#806b74]">← Вернуться в каталог</Link>
      </section>
    </main>
  );

  return (
    <main className="min-h-screen bg-[#faf7f7] text-[#25171d]">
      <div className="border-b border-[#eadde1] bg-white"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-end gap-4 px-5 py-3 text-sm"><span className="text-[#806b74]">{userEmail} </span><Link href="/messages" className="font-medium text-[#781e38]">Сообщения</Link><button onClick={logout} className="font-medium text-[#781e38]">Выйти</button></div></div>
      <section className="mx-auto max-w-6xl px-5 py-9">
        <p className="text-xs uppercase tracking-[0.25em] text-[#a34d68]">Личный кабинет</p><h1 className="mt-2 text-3xl font-semibold">Привет!</h1>
        <div className="mt-7 flex flex-wrap gap-2">{([ ["submit", "Подать объявление"], ["favorites", `Избранное (${favorites.length})`], ["listings", `Мои объявления (${submissions.length})`] ] as const).map(([id, label]) => <button key={id} onClick={() => { if (id === "submit" && editing?.status === "pending") editListing(null); else setTab(id); }} className={`rounded-full border px-4 py-2 text-sm ${tab === id ? "border-[#781e38] bg-[#781e38] text-white" : "border-[#eadde1] bg-white"}`}>{label}</button>)}</div>
        {error && <p className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</p>}{notice && <p className="mt-5 rounded-xl bg-green-50 p-3 text-sm text-green-800" role="status">{notice}</p>}
        {tab === "submit" && <section className="mt-6 rounded-2xl border border-[#eadde1] bg-white p-5 sm:p-7"><h2 className="text-xl font-semibold">{editing ? "Редактировать объявление" : "Новое объявление"}</h2><p className="mt-2 text-sm text-[#806b74]">Сначала объявление увидит модератор. После одобрения оно появится в каталоге.</p>
          <form noValidate onSubmit={submitListing} onBlur={(event) => {
            const field = event.target;
            if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) || !field.name || field.type === "file") return;
            setTouchedFields((current) => current.includes(field.name) ? current : [...current, field.name]);
          }} className="mt-6 grid gap-4 sm:grid-cols-2">
            <label className="text-sm sm:col-span-2">Заголовок *<input name="title" aria-invalid={Boolean(fieldErrors.title)} aria-describedby={fieldErrors.title ? "listing-error-title" : undefined} className={inputClass} required maxLength={120} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />{fieldMessage("title")}</label>
            <label className="text-sm">Тип объявления<select className={inputClass} value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value as ListingDraft["category"] })}>{categories.map((c) => <option key={c} value={c}>{categoryLabels[c]}</option>)}</select></label>
            <label className="text-sm">Цена, у.е. *<input name="price" aria-invalid={Boolean(fieldErrors.price)} aria-describedby={fieldErrors.price ? "listing-error-price" : undefined} className={inputClass} type="number" min="1" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} />{fieldMessage("price")}</label>
            <label className="text-sm">ЖК<input className={inputClass} value={draft.complex} onChange={(e) => setDraft({ ...draft, complex: e.target.value })} /></label>
            <label className="text-sm">Район *<input name="district" aria-invalid={Boolean(fieldErrors.district)} aria-describedby={fieldErrors.district ? "listing-error-district" : undefined} className={inputClass} value={draft.district} onChange={(e) => setDraft({ ...draft, district: e.target.value })} />{fieldMessage("district")}</label>
            <label className="text-sm">Комнат<input className={inputClass} type="number" min="0" value={draft.rooms} onChange={(e) => setDraft({ ...draft, rooms: e.target.value })} /></label>
            <label className="text-sm">Площадь, м² *<input name="area" aria-invalid={Boolean(fieldErrors.area)} aria-describedby={fieldErrors.area ? "listing-error-area" : undefined} className={inputClass} type="number" min="0.01" step="0.01" value={draft.area} onChange={(e) => setDraft({ ...draft, area: e.target.value })} />{fieldMessage("area")}</label>
            <label className="text-sm">Этаж *<input name="floor" aria-invalid={Boolean(fieldErrors.floor)} aria-describedby={fieldErrors.floor ? "listing-error-floor" : undefined} className={inputClass} type="number" min="0" value={draft.floor} onChange={(e) => setDraft({ ...draft, floor: e.target.value })} />{fieldMessage("floor")}</label>
            <label className="text-sm">Этажность дома *<input name="totalFloors" aria-invalid={Boolean(fieldErrors.totalFloors)} aria-describedby={fieldErrors.totalFloors ? "listing-error-totalFloors" : undefined} className={inputClass} type="number" min="0" value={draft.totalFloors} onChange={(e) => setDraft({ ...draft, totalFloors: e.target.value })} />{fieldMessage("totalFloors")}</label>
            <label className="text-sm">Адрес<input className={inputClass} value={draft.address} onChange={(e) => setDraft({ ...draft, address: e.target.value })} /></label>
            <label className="text-sm">Ориентир<input className={inputClass} value={draft.landmark} onChange={(e) => setDraft({ ...draft, landmark: e.target.value })} /></label>
            <fieldset className="rounded-xl border border-[#eadde1] p-4 sm:col-span-2"><legend className="px-1 text-sm font-semibold">Кто размещает объявление?</legend>
              <div className="flex flex-wrap gap-5 text-sm"><label className="flex items-center gap-2"><input type="radio" name="posterType" checked={posterType === "owner"} onChange={() => setPosterType("owner")} />Собственник</label>
                <label className="flex items-center gap-2"><input type="radio" name="posterType" checked={posterType === "realtor"} onChange={() => setPosterType("realtor")} />Риелтор</label></div>
            </fieldset>
            <label className="text-sm">Телефон {posterType === "owner" ? "собственника" : "риелтора"} *<input name="phone" aria-invalid={Boolean(fieldErrors.phone)} aria-describedby={fieldErrors.phone ? "listing-error-phone" : undefined} className={inputClass} type="tel" autoComplete="tel" required value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} />{fieldMessage("phone")}</label>
            <div className="rounded-xl border border-[#eadde1] p-4 sm:col-span-2">
              <label className="flex items-center gap-3 font-semibold"><input type="checkbox" checked={mortgageAvailable} onChange={(e) => { setMortgageAvailable(e.target.checked); if (!e.target.checked) setMortgageAmount(""); }} />Объект подходит под ипотеку</label>
              <p className="mt-1 text-xs text-[#806b74]">Цена объекта и сумма, которую можно оформить в ипотеку, указываются отдельно.</p>
              {mortgageAvailable && <label className="mt-3 block text-sm">Сумма под ипотеку, у.е.<input className={inputClass} type="number" min="1" max={draft.price || undefined} placeholder="Необязательно" value={mortgageAmount} onChange={(e) => setMortgageAmount(e.target.value)} /></label>}
            </div>
            <fieldset className="rounded-xl border border-[#eadde1] p-4 sm:col-span-2"><legend className="px-1 text-sm font-semibold">Удобства объекта</legend>
              <div className="grid gap-3 sm:grid-cols-2">{propertyAmenities.map((item) => <label key={item.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={amenities.includes(item.id)} onChange={() => setAmenities((current) => current.includes(item.id) ? current.filter((value) => value !== item.id) : [...current, item.id])} />{item.label}</label>)}</div>
            </fieldset>
            <label className="text-sm sm:col-span-2">Описание (от 30 символов) *<textarea name="description" aria-invalid={Boolean(fieldErrors.description)} aria-describedby={fieldErrors.description ? "listing-error-description" : undefined} className={inputClass + " min-h-36"} required maxLength={3000} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />{fieldMessage("description")}</label>
            <label className="text-sm">Состояние<input className={inputClass} maxLength={120} value={condition} onChange={e => setCondition(e.target.value)} /></label>
            <label className="text-sm">Планировка<input className={inputClass} maxLength={120} value={layout} onChange={e => setLayout(e.target.value)} /></label>
            {listingHint && <p className="text-sm text-[#806b74] sm:col-span-2">{listingHint}</p>}
            <fieldset disabled={busy} className="rounded-xl border border-[#eadde1] p-4 sm:col-span-2">
              <legend className="px-1 text-sm font-semibold">Фотографии *</legend>
              <label className="block text-sm">Добавить фото (до 20)<input name="photos" aria-invalid={Boolean(fieldErrors.photos)} aria-describedby={fieldErrors.photos ? "listing-error-photos" : undefined} type="file" multiple accept="image/jpeg,image/png,image/webp" className={inputClass} onChange={e => { selectPhotos(e.currentTarget.files); e.currentTarget.value = ""; }} /></label>
              {fieldMessage("photos")}
              {photos.map((photo, index) => <div key={photo.id} className="mt-3 flex flex-wrap items-center gap-3 text-sm">
                <span className="break-all">{photo.name}{index === 0 && " · Главное фото"}</span>
                {index > 0 && <button type="button" className="text-[#781e38] underline" onClick={() => setPhotos(current => [photo, ...current.filter(entry => entry.id !== photo.id)])}>Сделать главным</button>}
                <button type="button" className="text-[#781e38] underline" onClick={() => setPhotos(current => current.filter(entry => entry.id !== photo.id))}>Убрать</button>
              </div>)}
            </fieldset>
            {showFieldErrors && Object.keys(fieldErrors).length > 0 && <p role="alert" className="text-sm font-medium text-red-800 sm:col-span-2">Проверьте выделенные поля, затем отправьте объявление снова.</p>}
            <div className="flex flex-wrap gap-3 sm:col-span-2">
              <button type="button" disabled={busy} onClick={() => void saveListing("save")} className="rounded-xl border px-5 py-3 font-semibold disabled:opacity-60">Сохранить черновик</button>
              <button disabled={busy} className="rounded-xl bg-[#781e38] px-5 py-3 font-semibold text-white disabled:opacity-60">{busy ? "Сохраняю…" : "Отправить на проверку"}</button>
              {editing && <button type="button" disabled={busy} onClick={() => editListing(null)}>Новое объявление</button>}
            </div>
          </form>
        </section>}
        {tab === "favorites" && <section className="mt-6"><h2 className="text-xl font-semibold">Избранные объекты</h2>{favorites.filter((id) => publishedById.has(id)).length === 0 ? <p className="mt-4 rounded-2xl bg-white p-6 text-[#806b74]">Пока пусто. Сохраняй понравившиеся объекты сердечком в каталоге.</p> : <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{favorites.map((id) => publishedById.get(id)).filter((p): p is PublicProperty => Boolean(p)).map((p) => <article key={p.id} className="overflow-hidden rounded-2xl border border-[#eadde1] bg-white"><Link href={`/property/${p.id}`}><img src={p.photos[0] ?? ""} alt={p.title} className="h-48 w-full object-cover"/><div className="p-4"><h3 className="font-semibold">{p.title}</h3><p className="mt-1 text-sm text-[#806b74]">{p.area} м² · {p.price.toLocaleString("ru-RU")} у.е.</p></div></Link><button onClick={() => void removeFavorite(p.id)} className="m-4 mt-0 text-sm text-[#a22]">Убрать из избранного</button></article>)}</div>}</section>}
        {tab === "listings" && <section className="mt-6"><h2 className="text-xl font-semibold">Мои объявления</h2>{submissions.length === 0 ? <p className="mt-4 rounded-2xl bg-white p-6 text-[#806b74]">Ты ещё не отправлял объявления.</p> : <div className="mt-4 space-y-3">{submissions.map((item) => <article key={item.id} className="rounded-2xl border border-[#eadde1] bg-white p-5"><div className="flex flex-wrap justify-between gap-3"><h3 className="font-semibold">{item.payload.title || "Без названия"}</h3><span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold">{statusLabels[item.status]}</span></div><p className="mt-2 text-sm text-[#806b74]">{new Date(item.created_at).toLocaleDateString("ru-RU")}{item.moderation_note ? ` · ${item.moderation_note}` : ""}</p>
          {(item.status === "draft" || item.status === "rejected") && <div className="mt-3 flex flex-wrap gap-3 text-sm text-[#781e38]">
            <button disabled={busy} onClick={() => editListing(item)}>{item.status === "rejected" ? "Исправить и отправить повторно" : "Редактировать"}</button>
            <button disabled={busy} onClick={() => void saveListing("archive", item)}>В архив</button>
          </div>}
          {item.published_property_id && <Link className="mt-3 inline-block text-sm text-[#781e38]" href={`/property/${item.published_property_id}`}>Открыть в каталоге</Link>}
        </article>)}</div>}</section>}
      </section>
    </main>
  );
}
