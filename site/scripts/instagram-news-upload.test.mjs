import test from "node:test";
import assert from "node:assert/strict";
import { sendInstagramUpload, verifyInstagramTarget } from "../app/lib/instagram-news-upload.mjs";

test("simulates the Upload-Post profile check and carousel without network", async () => {
  const calls = [];
  const fetcher = async (url, options) => {
    calls.push({ url, options });
    if (url.endsWith("/users")) return Response.json({ profiles: [
      { username: "default", social_accounts: { instagram: { handle: "a.g.a_estate", reauth_required: false } } },
    ] });
    return Response.json({ success: true, request_id: "test-request" });
  };
  await verifyInstagramTarget("test-key", fetcher);
  const result = await sendInstagramUpload({ key: "test-key", id: "news-0123456789abcdef",
    requestId: "test-request", photos: ["https://example.org/1", "https://example.org/2"], caption: "Текст", sourceUrl: "https://example.org/article" }, fetcher);
  assert.equal(result.result.request_id, "test-request");
  assert.equal(calls[1].options.headers["Idempotency-Key"], "test-request");
  const body = JSON.parse(calls[1].options.body);
  assert.deepEqual(body.platform, ["instagram"]);
  assert.equal(body.user, "default");
  assert.equal(body.photos.length, 2);
  assert.equal(body.instagram_description, "🔗 Читать новость: ссылка в шапке профиля\n\nТекст\n\nОригинал статьи: https://example.org/article\nЧитать на сайте: https://agaestate.uz/news/news-0123456789abcdef\n🌐 Наш сайт: https://agaestate.uz\n📲 Наш Telegram: https://t.me/orient_luxury_uz");
  assert.equal(body.request_id, "test-request");
});
test("rejects the wrong or disconnected Instagram account", async () => {
  for (const instagram of [{ handle: "other" }, { handle: "a.g.a_estate", reauth_required: true }, ""]) {
    await assert.rejects(() => verifyInstagramTarget("test-key", async () =>
      Response.json({ profiles: [{ username: "default", social_accounts: { instagram } }] })));
  }
});

test("connection check is read-only and rejects an invalid API key", async () => {
  const calls = [];
  await assert.rejects(() => verifyInstagramTarget("invalid-test-key", async (url, options) => {
    calls.push({ url, options });
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }));
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://api.upload-post.com/api/uploadposts/users");
  assert.equal(calls[0].options.method ?? "GET", "GET");
});
