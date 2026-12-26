import { matchesFilters, readFilters } from "../../../catalog/filters";
import { readSavedSearches } from "../../../catalog/saved-searches";
import { alertText, PER_RUN, usableSearches } from "../../../lib/podbor-core.mjs";
import { podborConfig } from "../../../lib/podbor";
import { getPublishedProperties } from "../../../lib/public-properties";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Вызывается по расписанию из GitHub. Повторный вызов безопасен: строка подписчика
// берётся не чаще раза в 10 минут, а отправленные объекты запоминаются.
export async function GET() {
  const config = podborConfig();
  if (!config) return Response.json({ error: "not_configured" }, { status: 503 });
  await config.connect();
  const cutoff = new Date(Date.now() - 10 * 60_000).toISOString();
  const { data: subscribers, error } = await config.db.from("telegram_alerts")
    .select("user_id").not("chat_id", "is", null).lt("checked_at", cutoff).order("checked_at").limit(100);
  if (error) return Response.json({ error: "not_configured" }, { status: 503 });
  if (!subscribers.length) return Response.json({ sent: 0 });

  const ids = await config.recentIds();
  const properties = await getPublishedProperties(undefined, ids.slice(0, 200));
  let total = 0;
  for (const { user_id } of subscribers) {
    const { data: row } = await config.db.from("telegram_alerts")
      .update({ checked_at: new Date().toISOString() }).eq("user_id", user_id).lt("checked_at", cutoff)
      .select("chat_id,sent").maybeSingle();
    if (!row?.chat_id) continue;
    const { data: account } = await config.db.auth.admin.getUserById(user_id);
    const filters = usableSearches(readSavedSearches(account.user?.user_metadata?.saved_searches))
      .map(query => readFilters(new URLSearchParams(query)));
    const sent = new Set<string>(row.sent ?? []);
    const fresh = properties.filter(item => !sent.has(item.id) && filters.some(filter => matchesFilters(item, filter)));
    for (const property of fresh.slice(0, PER_RUN)) {
      const result = await config.telegram("sendMessage", { chat_id: row.chat_id, text: alertText(property) });
      if (result.status === 403) { await config.db.from("telegram_alerts").delete().eq("user_id", user_id); break; }
      if (!result.ok) break;
      sent.add(property.id);
      total += 1;
    }
    await config.db.from("telegram_alerts").update({ sent: ids.filter(id => sent.has(id)) }).eq("user_id", user_id);
  }
  return Response.json({ sent: total });
}
