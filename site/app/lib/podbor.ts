import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

export function podborConfig() {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const token = process.env.TELEGRAM_PODBOR_BOT_TOKEN;
  if (!url || !key || !token) return null;
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const secret = createHash("sha256").update(token + ":podbor").digest("hex");

  async function telegram(method: string, body: Record<string, unknown>) {
    const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
      cache: "no-store", signal: AbortSignal.timeout(10_000),
    });
    return { ok: response.ok, status: response.status };
  }

  const connect = () => telegram("setWebhook", {
    url: "https://www.agaestate.uz/api/podbor/webhook", secret_token: secret, allowed_updates: ["message"],
  });

  /** Объявления за неделю: то, что уже есть на момент подписки, не присылаем. */
  async function recentIds() {
    const since = new Date(Date.now() - 7 * 86_400_000).toISOString();
    const { data, error } = await db.from("properties").select("id")
      .eq("is_published", true).gte("created_at", since).order("created_at", { ascending: false }).limit(1000);
    if (error) throw error;
    return (data ?? []).map(row => row.id as string);
  }

  return { db, secret, telegram, connect, recentIds };
}

export async function podborUser(request: Request, config: NonNullable<ReturnType<typeof podborConfig>>) {
  const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return null;
  const { data, error } = await config.db.auth.getUser(token);
  return error ? null : data.user;
}
