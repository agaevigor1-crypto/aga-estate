// Первый черновик бота канала без ПК (AGA-46). Только тестовый бот и тестовый канал:
// токен старого бота сюда не ставить, иначе он перестанет получать сообщения.
import { cleanListing } from "./clean.mjs";

export default {
  async fetch(request, env) {
    if (!env.WEBHOOK_SECRET || request.headers.get("x-telegram-bot-api-secret-token") !== env.WEBHOOK_SECRET) {
      return new Response(null, { status: 401 });
    }
    const message = (await request.json().catch(() => null))?.message;
    // Только владелец и только в личном чате. Без заданного OWNER_ID не отвечаем никому.
    if (!env.OWNER_ID || message?.chat?.type !== "private" || String(message.from?.id) !== String(env.OWNER_ID)) return Response.json({ ok: true });

    const call = (method, body) => fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
    });
    const reply = text => call("sendMessage", { chat_id: message.chat.id, text });

    // Альбомы приходят по одному фото, их сборка ещё не сделана.
    if (message.text?.startsWith("/")) await reply("Перешлите объявление: одно фото с текстом.");
    else if (message.media_group_id) await reply("Альбомы пока не умею. Пришлите одно фото с текстом.");
    else if (!message.photo || !message.caption) await reply("Без фото и текста не публикую.");
    else {
      const result = await call("sendPhoto", {
        chat_id: env.TEST_CHANNEL_ID, photo: message.photo.at(-1).file_id,
        caption: cleanListing(message.caption),
      });
      await reply(result.ok ? "Опубликовано в тестовый канал." : "Не получилось опубликовать.");
    }
    return Response.json({ ok: true });
  },
};
