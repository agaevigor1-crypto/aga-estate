import test from "node:test";
import assert from "node:assert/strict";
import { commentLine, newsCaption, profileLine } from "../app/lib/instagram-news-content.mjs";
import { startCommentLinks } from "../app/lib/instagram-news-upload.mjs";
import { cleanSummary, readPageSummary } from "../app/lib/property-news-summary.mjs";

const id = "news-0123456789abcdef";
test("the first line leads to the working link and never doubles", () => {
  const plain = newsCaption(id, "Новость", "https://example.org/a");
  assert.ok(plain.startsWith(profileLine) && plain.includes("https://agaestate.uz/news/" + id));
  assert.equal(newsCaption(id, plain, "https://example.org/a"), plain);
  const byComment = newsCaption(id, commentLine + "\n" + plain, "https://example.org/a");
  assert.ok(byComment.startsWith(commentLine) && !byComment.includes(profileLine));
  assert.equal(newsCaption(id, byComment, "https://example.org/a"), byComment);
});
test("captions saved with the old link are updated", () => {
  const old = "Новость\n\nПодробнее: https://agaestate.uz/news#" + id;
  assert.ok(!newsCaption(id, old, "https://example.org/a").includes("news#"));
});
test("a comment gets the button to the same story", async () => {
  let call;
  const ok = await startCommentLinks({ key: "k", id, title: "Заголовок", postUrl: "https://www.instagram.com/p/x/" },
    async (url, options) => { call = { url, body: JSON.parse(options.body) }; return Response.json({ success: true }); });
  assert.equal(ok, true);
  assert.equal(call.body.buttons[0].url, "https://agaestate.uz/news/" + id);
  assert.ok(call.body.buttons.every(({ title }) => title.length <= 20) && call.body.trigger_keywords.includes("новость"));
  assert.equal(await startCommentLinks({ key: "k", id, title: "x", postUrl: "y" }, async () => Response.json({ success: false }, { status: 429 })), false);
});
test("announcements stay short and never repeat the headline", () => {
  assert.equal(cleanSummary("Рынок квартир растёт", "Рынок квартир растёт"), "");
  const long = "Первое предложение новости достаточно длинное, чтобы его можно было оставить целиком. " + "слово ".repeat(80);
  assert.equal(cleanSummary(long, "Другое"), "Первое предложение новости достаточно длинное, чтобы его можно было оставить целиком.");
  assert.ok(cleanSummary("слово ".repeat(80), "Другое").length <= 281);
  const text = "Предприятию нанесли ущерб почти на миллиард сумов из-за поддельных документов.";
  assert.equal(readPageSummary(`<meta content='${text}' property="og:description">`, "Навои"), text);
  assert.equal(readPageSummary("<meta name=\"description\" content=\"\">", "Навои"), "");
});
