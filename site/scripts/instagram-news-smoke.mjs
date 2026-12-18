// Run after "npm run build". Every backend request is served locally.
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { createServer } from "node:http";
import { spawn } from "node:child_process";

const secret = "local-test-secret-0123456789-abcdefghijklmnopqrstuvwxyz";
const id = "news-0123456789abcdef";
const draft = { id, title: "Рынок недвижимости Ташкента", caption: "Рынок недвижимости Ташкента\n\nИсточник: UzDaily",
  source_name: "UzDaily", source_url: "https://uzdaily.uz/", published_at: "2026-12-18T08:00:00Z",
  updated_at: "2026-12-18T08:00:00Z", status: "draft", editorial_method: "template" };
let requests = 0;
const mock = createServer((req, res) => {
  requests++;
  const path = new URL(req.url, "http://localhost").pathname;
  res.setHeader("Content-Type", "application/json");
  if (req.method === "GET" && path === "/auth/v1/user") {
    return res.end(JSON.stringify({ id: "test-user", app_metadata: { aga_moderator: req.headers.authorization === "Bearer moderator" } }));
  }
  if (req.method === "GET" && path === "/rest/v1/instagram_news_settings") {
    return res.end(JSON.stringify({ mode: "manual", auto_since: null }));
  }
  if (req.method === "GET" && path === "/rest/v1/instagram_news_drafts") {
    return res.end(JSON.stringify(req.headers.accept?.includes("vnd.pgrst.object") ? draft : [draft]));
  }
  res.statusCode = 500;
  res.end(JSON.stringify({ error: "Unexpected mock request" }));
});
await new Promise(resolve => mock.listen(0, "127.0.0.1", resolve));
const mockPort = mock.address().port;
const portFinder = createServer();
await new Promise(resolve => portFinder.listen(0, "127.0.0.1", resolve));
const port = portFinder.address().port;
await new Promise(resolve => portFinder.close(resolve));
const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)], {
  cwd: process.cwd(), env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:" + mockPort,
    SUPABASE_URL: "http://127.0.0.1:" + mockPort,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "test-anon", SUPABASE_SERVICE_ROLE_KEY: "test-service",
    INSTAGRAM_NEWS_CRON_SECRET: secret, INSTAGRAM_NEWS_LIVE: "false",
    INSTAGRAM_NEWS_AI_ENABLED: "false", UPLOAD_POST_API_KEY: "", OPENAI_API_KEY: "" },
  stdio: ["ignore", "pipe", "pipe"],
});
let logs = "";
child.stdout.on("data", chunk => { logs += chunk; });
child.stderr.on("data", chunk => { logs += chunk; });
const base = "http://127.0.0.1:" + port;
try {
  let ready = false;
  for (let attempt = 0; attempt < 100; attempt++) {
    if (child.exitCode !== null) throw new Error("Next stopped: " + logs);
    try {
      const response = await fetch(base + "/api/instagram-news/cron", { method: "POST" });
      if (response.status === 401) { ready = true; break; }
    } catch { /* Server is starting. */ }
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  assert.ok(ready, "Next did not start: " + logs);
  assert.equal((await fetch(base + "/api/instagram-news")).status, 403);
  const admin = await fetch(base + "/api/instagram-news", { headers: { Authorization: "Bearer moderator" } });
  assert.equal(admin.status, 200, await admin.clone().text());
  const data = await admin.json();
  assert.equal(data.settings.mode, "manual");
  assert.equal(data.drafts[0].id, id);
  const sig = createHmac("sha256", secret).update("instagram-card:" + id + ":1").digest("hex");
  const card = await fetch(base + "/api/instagram-news/card?id=" + id + "&slide=1&sig=" + sig);
  if (card.status !== 200) throw new Error("Card response " + card.status + ": " + await card.text());
  const png = Buffer.from(await card.arrayBuffer());
  assert.equal(png.subarray(1, 4).toString(), "PNG");
  assert.equal(png.readUInt32BE(16), 1080);
  assert.equal(png.readUInt32BE(20), 1350);
  const secondSig = createHmac("sha256", secret).update("instagram-card:" + id + ":2").digest("hex");
  const second = await fetch(base + "/api/instagram-news/card?id=" + id + "&slide=2&sig=" + secondSig);
  assert.equal(second.status, 200);
  assert.equal(Buffer.from(await second.arrayBuffer()).subarray(1, 4).toString(), "PNG");
  assert.equal((await fetch(base + "/api/instagram-news/card?id=" + id + "&slide=2&sig=" + sig)).status, 404);
  const publish = await fetch(base + "/api/instagram-news", { method: "POST",
    headers: { Authorization: "Bearer moderator", "Content-Type": "application/json" },
    body: JSON.stringify({ action: "publish", id, confirm: "publish" }) });
  assert.equal(publish.status, 503);
  assert.ok(requests > 0);
  console.log("Local HTTP smoke test passed; publishing was disabled.");
} catch (error) {
  console.error(logs);
  throw error;
} finally {
  child.kill();
  await new Promise(resolve => mock.close(resolve));
}
