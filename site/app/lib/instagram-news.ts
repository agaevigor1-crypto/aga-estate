import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { getPropertyNews } from "./property-news-feed";
import { commentLine, commentLinksEnabled, newsCaption, isAutoEligible, prepareNews, uploadOutcome, type PreparedNews } from "./instagram-news-content.mjs";
import { editWithOpenAI } from "./instagram-news-editorial.mjs";
import { sendInstagramUpload, startCommentLinks, verifyInstagramTarget } from "./instagram-news-upload.mjs";

export type NewsMode = "manual" | "auto";
export type NewsDraft = PreparedNews & {
  status: "draft" | "processing" | "published" | "uncertain";
  request_id: string | null; post_url: string | null; updated_at: string; created_at: string;
};

export function newsDb() {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Настройки базы не заполнены.");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function requireNewsAdmin(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return false;
  const { data, error } = await newsDb().auth.getUser(token);
  return !error && data.user?.app_metadata?.aga_moderator === true;
}

export function cronAuthorized(request: Request) {
  const secret = process.env.INSTAGRAM_NEWS_CRON_SECRET;
  const supplied = request.headers.get("authorization") ?? "";
  if (!secret || secret.length < 32) return false;
  const expected = "Bearer " + secret;
  const actualBytes = Buffer.from(supplied);
  const expectedBytes = Buffer.from(expected);
  return actualBytes.length === expectedBytes.length && timingSafeEqual(actualBytes, expectedBytes);
}

export function cardSignature(id: string, slide: number) {
  const secret = process.env.INSTAGRAM_NEWS_CRON_SECRET;
  if (!secret || secret.length < 32) throw new Error("Не настроен секрет карточек.");
  return createHmac("sha256", secret).update("instagram-card:" + id + ":" + slide).digest("hex");
}

export function validCardSignature(id: string, slide: number, signature: string) {
  if (!/^[a-f0-9]{64}$/.test(signature)) return false;
  try { return timingSafeEqual(Buffer.from(signature), Buffer.from(cardSignature(id, slide))); }
  catch { return false; }
}

export function cardUrl(id: string, slide: number) {
  const base = new URL(process.env.NEXT_PUBLIC_NEWS_SITE_URL ?? "https://www.agaestate.uz");
  if (base.protocol !== "https:") throw new Error("Адрес сайта должен использовать HTTPS.");
  const url = new URL("/api/instagram-news/card", base);
  url.searchParams.set("id", id);
  url.searchParams.set("slide", String(slide));
  url.searchParams.set("sig", cardSignature(id, slide));
  return url.href;
}

export async function readNewsSettings() {
  const { data, error } = await newsDb().from("instagram_news_settings").select("mode,auto_since").eq("singleton", true).single();
  if (error || !data) throw new Error("Настройки Instagram ещё не подключены.");
  return data as { mode: NewsMode; auto_since: string | null };
}

export async function readNewsDraft(id: string): Promise<NewsDraft | null> {
  const { data, error } = await newsDb().from("instagram_news_drafts").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error("Не удалось прочитать черновик.");
  return data as NewsDraft | null;
}

export async function prepareNewsDrafts() {
  const stories = await getPropertyNews();
  let drafts = stories.map(story => prepareNews(story)).filter((item): item is PreparedNews => item !== null);
  if (!drafts.length) return 0;
  const db = newsDb();
  const { data: existing, error: readError } = await db.from("instagram_news_drafts").select("id").in("id", drafts.map(draft => draft.id));
  if (readError) throw new Error("Не удалось проверить существующие черновики.");
  const known = new Set((existing ?? []).map(item => item.id));
  drafts = drafts.filter(draft => !known.has(draft.id));
  if (!drafts.length) return 0;
  const aiEnabled = process.env.INSTAGRAM_NEWS_AI_ENABLED === "true";
  let prepared;
  if (aiEnabled) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error("Не настроен ключ OpenAI.");
    const results = await Promise.allSettled(drafts.slice(0, 3).map(draft =>
      editWithOpenAI(draft, { apiKey, model: process.env.OPENAI_NEWS_MODEL })));
    prepared = results.flatMap(result => result.status === "fulfilled" ? [result.value] : []);
    if (!prepared.length) throw new Error("Редакторская обработка недоступна.");
  } else {
    prepared = drafts.map(draft => ({ ...draft, editorial_method: "template" }));
  }
  const { error } = await db.from("instagram_news_drafts").upsert(prepared.map(draft => ({ ...draft, caption: newsCaption(draft.id, draft.caption, draft.source_url) })), { onConflict: "id", ignoreDuplicates: true, defaultToNull: false });
  if (error) throw new Error("Не удалось сохранить черновики.");
  return prepared.length;
}

const uploadBase = "https://api.upload-post.com";
function uploadKey() {
  const key = process.env.UPLOAD_POST_API_KEY;
  if (!key) throw new Error("Не настроен ключ Upload-Post.");
  return key;
}

async function updateDelivery(id: string, requestId: string, status: NewsDraft["status"], url: string | null = null) {
  const { error } = await newsDb().from("instagram_news_drafts")
    .update({ status, post_url: url, updated_at: new Date().toISOString() })
    .eq("id", id).eq("request_id", requestId).in("status", ["processing", "uncertain"]);
  if (error) throw new Error("Не удалось сохранить результат отправки.");
  if (!commentLinksEnabled || status !== "published" || !url) return;
  const draft = await readNewsDraft(id);
  if (!draft?.caption.includes(commentLine)) return;
  const started = await startCommentLinks({ key: uploadKey(), id, title: draft.title, postUrl: url }).catch(() => false);
  if (!started) console.error("Instagram comment links were not started", id);
}

/** Upload-Post starts at most two comment monitors a day, so only that many posts may promise a private link. */
async function offerCommentLink(draft: NewsDraft) {
  if (!commentLinksEnabled || draft.caption.includes(commentLine)) return;
  const db = newsDb();
  const { count, error } = await db.from("instagram_news_drafts").select("id", { count: "exact", head: true })
    .in("status", ["processing", "published", "uncertain"]).like("caption", "%" + commentLine + "%")
    .gte("updated_at", new Date(Date.now() - 24 * 3600000).toISOString());
  if (error || (count ?? 2) >= 2) return;
  await db.from("instagram_news_drafts").update({ caption: newsCaption(draft.id, commentLine + "\n" + draft.caption, draft.source_url) })
    .eq("id", draft.id).eq("status", "draft").eq("updated_at", draft.updated_at);
}

export async function reconcileNews(id: string) {
  const draft = await readNewsDraft(id);
  if (!draft || !["processing", "uncertain"].includes(draft.status) || !draft.request_id) return;
  const response = await fetch(uploadBase + "/api/uploadposts/status?request_id=" + encodeURIComponent(draft.request_id), {
    headers: { Authorization: "Apikey " + uploadKey() }, cache: "no-store", signal: AbortSignal.timeout(15000),
  });
  if (response.status === 404) {
    if (draft.status === "processing" && Date.now() - Date.parse(draft.updated_at) > 3600000) await updateDelivery(id, draft.request_id, "uncertain");
    return;
  }
  if (!response.ok) throw new Error("Не удалось проверить статус Upload-Post.");
  const outcome = uploadOutcome(await response.json());
  if (outcome.status !== "processing") await updateDelivery(id, draft.request_id, outcome.status, outcome.url);
}

export async function publishNews(id: string, automatic: boolean) {
  if (process.env.INSTAGRAM_NEWS_LIVE !== "true") throw new Error("Отправка выключена в настройках сервера.");
  const draft = await readNewsDraft(id);
  if (!draft || draft.status !== "draft") throw new Error("Черновик недоступен для отправки.");
  if (automatic) {
    const settings = await readNewsSettings();
    if (!isAutoEligible(draft, settings.mode, settings.auto_since)) return false;
  }
  const photos = [cardUrl(id, 1), cardUrl(id, 2)];
  const key = uploadKey();
  await verifyInstagramTarget(key);
  await offerCommentLink(draft);
  const requestId = randomUUID();
  const { data: claimed, error } = await newsDb().rpc("claim_instagram_news", {
    p_id: id, p_request_id: requestId, p_automatic: automatic,
  });
  if (error || !claimed) return false;
  const claimedDraft = await readNewsDraft(id);
  if (!claimedDraft || claimedDraft.request_id !== requestId) return false;
  // A timeout can occur after acceptance. Keep the request ID for reconciliation.
  try {
    const response = await sendInstagramUpload({ key, id, requestId, photos, caption: claimedDraft.caption, sourceUrl: claimedDraft.source_url });
    const result = response.result;
    if (response.ok && result.results && !result.request_id) {
      const outcome = uploadOutcome({ ...result, status: "completed" });
      await updateDelivery(id, requestId, outcome.status === "processing" ? "uncertain" : outcome.status, outcome.url);
    } else if (response.ok && result.request_id && result.request_id !== requestId) {
      // The service normally echoes the supplied ID. Preserve its actual ID if it differs.
      await newsDb().from("instagram_news_drafts").update({ request_id: result.request_id })
        .eq("id", id).eq("request_id", requestId).eq("status", "processing");
    } else if (!response.ok && response.status >= 400 && response.status < 500 && response.status !== 429) {
      await updateDelivery(id, requestId, "uncertain");
    }
  } catch {
    // Never retry an unconfirmed external request automatically.
  }
  return true;
}

export async function runInstagramNews() {
  const prepared = await prepareNewsDrafts();
  const db = newsDb();
  const { data: pending, error: pendingError } = await db.from("instagram_news_drafts")
    .select("id").eq("status", "processing").order("updated_at").limit(5);
  if (pendingError) throw new Error("Не удалось получить очередь отправок.");
  await Promise.allSettled((pending ?? []).map(item => reconcileNews(item.id)));
  const settings = await readNewsSettings();
  let started = 0;
  let connectionVerified = false;
  if (settings.mode === "auto" && settings.auto_since && process.env.INSTAGRAM_NEWS_LIVE === "true") {
    await verifyInstagramTarget(uploadKey());
    connectionVerified = true;
    const { data: ready, error } = await db.from("instagram_news_drafts").select("id")
      .eq("status", "draft").gte("published_at", settings.auto_since)
      .gte("published_at", new Date(Date.now() - 48 * 3600000).toISOString()).order("published_at").limit(2);
    if (error) throw new Error("Не удалось получить очередь черновиков.");
    const results = await Promise.allSettled((ready ?? []).map(item => publishNews(item.id, true)));
    started = results.filter(result => result.status === "fulfilled" && result.value).length;
    if (results.some(result => result.status === "rejected")) throw new Error("Не удалось начать часть отправок.");
  }
  return { prepared, started, connectionVerified };
}
