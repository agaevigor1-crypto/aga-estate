import { startCode } from "../../../lib/podbor-core.mjs";
import { podborConfig } from "../../../lib/podbor";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const config = podborConfig();
  if (!config) return new Response(null, { status: 503 });
  if (request.headers.get("x-telegram-bot-api-secret-token") !== config.secret) return new Response(null, { status: 401 });
  const update = await request.json().catch(() => null);
  const message = update?.message;
  if (message?.chat?.type !== "private") return Response.json({ ok: true });
  const chatId = message.chat.id as number;
  const reply = (text: string) => config.telegram("sendMessage", { chat_id: chatId, text });

  if (/^\/stop\b/.test(message.text ?? "")) {
    const { error } = await config.db.from("telegram_alerts").delete().eq("chat_id", chatId);
    if (error) return new Response(null, { status: 500 });
    await reply("Подборки отключены. Включить снова можно в кабинете на agaestate.uz.");
    return Response.json({ ok: true });
  }
  const code = startCode(message.text);
  if (code) {
    const { data, error } = await config.db.from("telegram_alerts")
      .update({ chat_id: chatId, sent: await config.recentIds() }).eq("link_code", code).is("chat_id", null).select("user_id");
    if (error) return new Response(null, { status: 500 });
    if (data?.length) {
      await reply("Готово. Буду присылать новые объекты по вашим сохранённым поискам. Отключить: /stop");
      return Response.json({ ok: true });
    }
  }
  await reply("Чтобы получать подбор, откройте кабинет: https://www.agaestate.uz/account → «Сохранённые поиски» → «Получать в Telegram».");
  return Response.json({ ok: true });
}
