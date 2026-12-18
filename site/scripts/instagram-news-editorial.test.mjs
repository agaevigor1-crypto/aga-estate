import test from "node:test";
import assert from "node:assert/strict";
import { editWithOpenAI } from "../app/lib/instagram-news-editorial.mjs";

const draft = { id: "news-0123456789abcdef", title: "В Ташкенте построят 12 домов",
  caption: "В Ташкенте построят 12 домов", source_name: "Источник", source_url: "https://example.org/",
  published_at: "2026-12-18T08:00:00Z" };
function reply(headline, summary = "") {
  return Response.json({ status: "completed", output: [{ type: "message", content: [
    { type: "output_text", text: JSON.stringify({ headline, summary }) },
  ] }] });
}
test("edits with a mocked API and preserves source attribution", async () => {
  const result = await editWithOpenAI(draft, { apiKey: "test", fetcher: async (url, options) => {
    assert.equal(url, "https://api.openai.com/v1/responses");
    const request = JSON.parse(options.body);
    assert.equal(request.store, false);
    assert.equal(request.text.format.strict, true);
    return reply("В Ташкенте планируют построить 12 домов");
  } });
  assert.equal(result.editorial_method, "ai");
  assert.match(result.caption, /Источник: Источник/);
});
test("rejects new numbers and incomplete responses", async () => {
  await assert.rejects(() => editWithOpenAI(draft, { apiKey: "test", fetcher: async () => reply("Построят 15 домов") }));
  await assert.rejects(() => editWithOpenAI(draft, { apiKey: "test", fetcher: async () => Response.json({ status: "incomplete" }) }));
});
