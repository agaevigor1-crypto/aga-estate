import { randomUUID } from "node:crypto";
import { PODBOR_BOT } from "../../../lib/podbor-core.mjs";
import { podborConfig, podborUser } from "../../../lib/podbor";

export const dynamic = "force-dynamic";

async function context(request: Request) {
  const config = podborConfig();
  if (!config) return { error: Response.json({ error: "not_configured" }, { status: 503 }) };
  const user = await podborUser(request, config);
  if (!user) return { error: Response.json({ error: "unauthorized" }, { status: 401 }) };
  return { config, user };
}

export async function GET(request: Request) {
  const { config, user, error } = await context(request);
  if (error) return error;
  const { data, error: dbError } = await config.db.from("telegram_alerts").select("chat_id").eq("user_id", user.id).maybeSingle();
  if (dbError) return Response.json({ error: "not_configured" }, { status: 503 });
  return Response.json({ connected: Boolean(data?.chat_id) });
}

export async function POST(request: Request) {
  const { config, user, error } = await context(request);
  if (error) return error;
  const code = randomUUID().replaceAll("-", "");
  const { error: dbError } = await config.db.from("telegram_alerts")
    .upsert({ user_id: user.id, link_code: code, chat_id: null }, { onConflict: "user_id" });
  if (dbError || !(await config.connect()).ok) return Response.json({ error: "not_configured" }, { status: 503 });
  return Response.json({ url: `https://t.me/${PODBOR_BOT}?start=${code}` });
}

export async function DELETE(request: Request) {
  const { config, user, error } = await context(request);
  if (error) return error;
  const { error: dbError } = await config.db.from("telegram_alerts").delete().eq("user_id", user.id);
  if (dbError) return Response.json({ error: "failed" }, { status: 500 });
  return Response.json({ connected: false });
}
