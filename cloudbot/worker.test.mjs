import test from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.mjs";

const env = { WEBHOOK_SECRET: "s", OWNER_ID: "1", BOT_TOKEN: "t", TEST_CHANNEL_ID: "-100" };
const photo = [{ file_id: "small" }, { file_id: "big" }];
const base = { chat: { id: 1, type: "private" }, from: { id: 1 } };

async function send(message, { secret = "s", settings = env, ok = true } = {}) {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ method: url.split("/").pop(), body: JSON.parse(init.body) });
    return { ok };
  };
  const response = await worker.fetch(new Request("https://x/", {
    method: "POST", headers: { "x-telegram-bot-api-secret-token": secret }, body: JSON.stringify({ message }),
  }), settings);
  return { status: response.status, calls };
}
const published = calls => calls.filter(call => call.method === "sendPhoto");

test("без верного секрета ничего не делает", async () => {
  const { status, calls } = await send({ ...base, photo, caption: "x" }, { secret: "bad" });
  assert.equal(status, 401);
  assert.equal(calls.length, 0);
});

test("чужие, группы и пустой OWNER_ID не публикуют", async () => {
  for (const [message, settings] of [
    [{ ...base, from: { id: 2 }, photo, caption: "x" }, env],
    [{ ...base, chat: { id: -5, type: "group" }, photo, caption: "x" }, env],
    [{ chat: { id: 1, type: "private" }, photo, caption: "x" }, { ...env, OWNER_ID: undefined }],
  ]) assert.equal((await send(message, { settings })).calls.length, 0);
});

test("без фото, без текста, альбом и команда не публикуются", async () => {
  for (const extra of [{ caption: "x" }, { photo }, { photo, caption: "x", media_group_id: "7" }, { text: "/start" }, { video: {}, caption: "x" }]) {
    const { calls } = await send({ ...base, ...extra });
    assert.equal(published(calls).length, 0);
    assert.equal(calls[0].method, "sendMessage");
  }
});

test("фото с текстом уходит в тестовый канал с нашим номером", async () => {
  const { calls } = await send({ ...base, photo, caption: "Дом\n+998901234567" });
  const [post] = published(calls);
  assert.deepEqual(post.body, { chat_id: "-100", photo: "big", caption: "Дом\n\n📞 +998887519999" });
});

test("если Telegram отказал, бот честно сообщает", async () => {
  const { calls } = await send({ ...base, photo, caption: "Дом" }, { ok: false });
  assert.equal(calls.at(-1).body.text, "Не получилось опубликовать.");
});
