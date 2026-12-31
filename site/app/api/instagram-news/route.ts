import { cardUrl, newsDb, prepareNewsDrafts, publishNews, readNewsSettings, reconcileNews, requireNewsAdmin } from "../../lib/instagram-news";

export const dynamic = "force-dynamic";
const idPattern = /^news-[a-f0-9]{16}$/;
const reply = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

async function authorized(request: Request) {
  try { return await requireNewsAdmin(request); } catch { return false; }
}

export async function GET(request: Request) {
  if (!await authorized(request)) return reply({ error: "Нет доступа." }, 403);
  try {
    const settings = await readNewsSettings();
    const { data, error } = await newsDb().from("instagram_news_drafts")
      .select("*").order("published_at", { ascending: false }).limit(50);
    if (error) throw new Error("Не удалось загрузить черновики.");
    const drafts = (data ?? []).map(draft => {
      let previews: string[] = [];
      try { previews = [cardUrl(draft.id, 1), cardUrl(draft.id, 2)]; } catch { /* Secret not configured. */ }
      return { ...draft, previews };
    });
    return reply({ settings, drafts, live: process.env.INSTAGRAM_NEWS_LIVE === "true",
      aiEnabled: process.env.INSTAGRAM_NEWS_AI_ENABLED === "true",
      configured: Boolean(process.env.UPLOAD_POST_API_KEY && (process.env.INSTAGRAM_NEWS_CRON_SECRET?.length ?? 0) >= 32) });
  } catch (error) {
    return reply({ error: error instanceof Error ? error.message : "Раздел пока недоступен." }, 503);
  }
}

export async function POST(request: Request) {
  if (!await authorized(request)) return reply({ error: "Нет доступа." }, 403);
  try {
    const body = await request.json() as { action?: string; id?: string; confirm?: string };
    if (body.action === "prepare") return reply({ prepared: await prepareNewsDrafts() });
    if (!body.id || !idPattern.test(body.id)) return reply({ error: "Неверный ID." }, 400);
    if (body.action === "publish") {
      if (body.confirm !== "publish") return reply({ error: "Подтвердите публикацию." }, 400);
      const started = await publishNews(body.id, false);
      return started ? reply({ started: true }) : reply({ error: "Черновик уже обрабатывается." }, 409);
    }
    if (body.action === "check") {
      await reconcileNews(body.id);
      return reply({ ok: true });
    }
    if (body.action === "reset" && body.confirm === "checked-instagram") {
      const { data, error } = await newsDb().from("instagram_news_drafts")
        .update({ status: "draft", request_id: null, post_url: null, updated_at: new Date().toISOString() })
        .eq("id", body.id).eq("status", "uncertain").is("post_url", null).select("id").maybeSingle();
      if (error || !data) return reply({ error: "Запись уже изменилась." }, 409);
      return reply({ ok: true });
    }
    return reply({ error: "Неизвестное действие." }, 400);
  } catch (error) {
    return reply({ error: error instanceof Error ? error.message : "Действие не выполнено." }, 503);
  }
}

export async function PATCH(request: Request) {
  if (!await authorized(request)) return reply({ error: "Нет доступа." }, 403);
  try {
    const body = await request.json() as { action?: string; mode?: string; id?: string; title?: string; caption?: string; updated_at?: string };
    const db = newsDb();
    if (body.action === "mode" && (body.mode === "manual" || body.mode === "auto")) {
      if (body.mode === "auto" && (process.env.INSTAGRAM_NEWS_LIVE !== "true" || !process.env.UPLOAD_POST_API_KEY ||
          (process.env.INSTAGRAM_NEWS_CRON_SECRET?.length ?? 0) < 32)) {
        return reply({ error: "Для автопубликации настройте ключ, секрет и разрешение отправки." }, 409);
      }
      const current = await readNewsSettings();
      if (current.mode === body.mode) return reply({ ok: true });
      const { data, error } = await db.from("instagram_news_settings")
        .update({ mode: body.mode, auto_since: body.mode === "auto" ? new Date().toISOString() : null })
        .eq("singleton", true).eq("mode", current.mode).select("mode").maybeSingle();
      if (error || !data) return reply({ error: "Режим уже изменился. Обновите страницу." }, 409);
      return reply({ ok: true });
    }
    if (body.action === "edit" && body.id && idPattern.test(body.id) && body.updated_at &&
        typeof body.title === "string" && body.title.trim().length > 0 && body.title.trim().length <= 220 &&
        typeof body.caption === "string" && body.caption.trim().length > 0 && body.caption.trim().length <= 2200) {
      const { data, error } = await db.from("instagram_news_drafts")
        .update({ title: body.title.trim(), caption: body.caption.trim(), updated_at: new Date().toISOString() })
        .eq("id", body.id).eq("status", "draft").eq("updated_at", body.updated_at).select("id").maybeSingle();
      if (error || !data) return reply({ error: "Черновик уже изменился. Обновите страницу." }, 409);
      return reply({ ok: true });
    }
    return reply({ error: "Проверьте поля формы." }, 400);
  } catch {
    return reply({ error: "Не удалось сохранить изменения." }, 503);
  }
}
