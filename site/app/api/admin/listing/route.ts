import { createClient } from "@supabase/supabase-js";
import { mapProperty, type DbProperty } from "../../../lib/public-properties";
import { AGENCY_PHONE, channelCaption, withoutContacts, type OutboxListing } from "../../../lib/listing-outbox";
import { pricePerSotka } from "../../../lib/sotka";
import { telegramChannel } from "../../../lib/social-links";

export const maxDuration = 60;

const siteUrl = "https://www.agaestate.uz";
const channel = "@" + telegramChannel.split("/").pop();
const ALBUM = 10; // Больше Telegram в один альбом не берёт.
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });
const digits = (value: unknown) => typeof value === "string" ? value.replace(/\D/g, "") : "";
const botToken = () => (process.env.TELEGRAM_CHANNEL_BOT_TOKEN ?? process.env.TELEGRAM_BOT_TOKEN ?? "").trim();

/** Право проверяет Supabase по токену, а не кнопка на странице. Все запросы идут от имени вошедшего. */
async function moderator(request: Request) {
  const auth = request.headers.get("authorization") ?? "";
  if (!/^Bearer \S+$/.test(auth) || auth.length > 8192) return null;
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await db.auth.getUser(auth.slice(7));
  return !error && data.user?.app_metadata?.aga_moderator === true ? db : null;
}
type Db = NonNullable<Awaited<ReturnType<typeof moderator>>>;

async function load(db: Db, id: unknown) {
  if (typeof id !== "string" || !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id)) return null;
  const { data: row, error } = await db.from("properties")
    .select("id,title,category,deal_type,district,address,landmark,residential_complex,rooms,area,floor,total_floors,price,currency,condition,description,seller_name,seller_phone,is_published,created_at,features,property_images(storage_path,sort_order)")
    .eq("id", id).maybeSingle();
  if (error || !row) return null;
  const { data: submission } = await db.from("property_submissions").select("payload").eq("published_property_id", id).maybeSingle();
  const property = mapProperty(row as unknown as DbProperty);
  const agency = digits(AGENCY_PHONE);
  // Номер собственника: из Word, из карточки или из анкеты гостя. Номер агентства им не считается.
  const ownerPhone = [row.features?.source_seller_phone, row.seller_phone, submission?.payload?.phone]
    .find((phone) => digits(phone) && digits(phone) !== agency) ?? "";
  const listing: OutboxListing = {
    id: property.id, propertyType: property.propertyType, dealType: property.dealType, district: property.district,
    address: property.address, landmark: property.landmark, complex: property.complex, rooms: property.rooms, area: property.area,
    floor: property.floor, totalFloors: property.totalFloors, price: property.price, currency: property.currency,
    condition: property.renovation, description: property.description, sotkaPrice: pricePerSotka(property),
    sellerName: row.seller_name ?? "", ownerPhone,
  };
  const photos = property.photos.map((photo) => new URL(photo, siteUrl).href);
  return { listing, photos, published: row.is_published === true };
}

/** Последняя отправка из журнала. undefined: журнал не ответил. */
async function lastPost(db: Db, id: string) {
  const { data, error } = await db.from("system_journal").select("happened_at,details")
    .like("event_key", `channel-post:${id}:%`).order("happened_at", { ascending: false }).limit(1);
  if (error) return undefined;
  const row = data?.[0];
  return row ? { at: row.happened_at as string, link: String(row.details?.link ?? "") } : null;
}

export async function GET(request: Request) {
  const db = await moderator(request);
  if (!db) return reply({ error: "Доступно только администратору." }, 403);
  const item = await load(db, new URL(request.url).searchParams.get("id"));
  if (!item) return reply({ error: "Объявление не найдено." }, 404);
  return reply({ ...item, caption: channelCaption(item.listing), channelReady: Boolean(botToken()), posted: await lastPost(db, item.listing.id) ?? null });
}

async function album(photos: string[], caption: string) {
  const files = await Promise.all(photos.slice(0, ALBUM).map(async (photo) => {
    const response = await fetch(photo, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
    if (!response.ok) throw new Error("photo");
    return response.blob();
  }));
  const form = new FormData();
  form.set("chat_id", channel);
  if (files.length === 1) {
    form.set("caption", caption);
    form.set("photo", files[0], "photo0.jpg");
    return { method: "sendPhoto", form };
  }
  form.set("media", JSON.stringify(files.map((_, index) => ({ type: "photo", media: `attach://photo${index}`, ...(index ? {} : { caption }) }))));
  files.forEach((file, index) => form.set(`photo${index}`, file, `photo${index}.jpg`));
  return { method: "sendMediaGroup", form };
}

export async function POST(request: Request) {
  const db = await moderator(request);
  if (!db) return reply({ error: "Доступно только администратору." }, 403);
  const body = await request.json().catch(() => null) as { id?: unknown; again?: unknown } | null;
  const item = await load(db, body?.id);
  if (!item) return reply({ error: "Объявление не найдено." }, 404);
  if (!item.published) return reply({ error: "Сначала опубликуйте объявление на сайте." }, 409);
  if (!item.photos.length) return reply({ error: "Без фотографий в канал не отправляем." }, 409);
  if (!item.listing.price || !withoutContacts(item.listing.district)) return reply({ error: "Заполните цену и район." }, 409);
  const token = botToken();
  if (!token) return reply({ error: "Канал ещё не подключён к сайту: нужен ключ бота в настройках Vercel." }, 503);

  const posted = await lastPost(db, item.listing.id);
  if (posted === undefined) return reply({ error: "Журнал не ответил, поэтому не видно, был ли уже такой пост. Попробуйте ещё раз." }, 503);
  if (posted && body?.again !== true) return reply({ error: "Это объявление уже отправляли в канал.", posted }, 409);

  let upload: Awaited<ReturnType<typeof album>>;
  try { upload = await album(item.photos, channelCaption(item.listing)); }
  catch { return reply({ error: "Не удалось загрузить фотографии. В канал ничего не ушло." }, 502); }

  let result: { ok?: boolean; result?: { message_id?: number } | { message_id?: number }[] };
  try {
    // Адрес с ключом бота в журнал и в ответ не попадает.
    const response = await fetch(`https://api.telegram.org/bot${token}/${upload.method}`, {
      method: "POST", body: upload.form, cache: "no-store", signal: AbortSignal.timeout(35_000),
    });
    result = await response.json();
  } catch {
    return reply({ error: "Telegram не подтвердил отправку. Проверьте канал, прежде чем нажимать ещё раз." }, 504);
  }
  if (!result.ok) return reply({ error: "Telegram отказал. Проверьте, что бот — администратор канала с правом публикации." }, 502);
  const first = Array.isArray(result.result) ? result.result[0] : result.result;
  const link = first?.message_id ? `${telegramChannel}/${first.message_id}` : telegramChannel;
  const { error } = await db.rpc("log_system_event", {
    event_key: `channel-post:${item.listing.id}:${first?.message_id ?? Date.now()}`, source: "channel", kind: "update",
    title: "С сайта в канал: " + [item.listing.district, item.listing.complex].filter(Boolean).join(", "), details: { link, property: item.listing.id },
  });
  return reply({ link, sent: Math.min(item.photos.length, ALBUM), skipped: Math.max(0, item.photos.length - ALBUM), logged: !error });
}
