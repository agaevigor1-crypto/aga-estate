const http = require("node:http");
const { spawn } = require("node:child_process");
const assert = require("node:assert/strict");
const path = require("node:path");
const site = process.env.AGA_TEST_SITE || path.resolve(__dirname, "..");
const { createClient } = require(path.join(site, "node_modules", "@supabase", "supabase-js"));
const id = "11111111-1111-4111-8111-111111111111";
const property = {
  id, title: "TEST PRICE PROPERTY", category: "apartment", deal_type: "sale",
  district: "Чиланзарский район", address: "", landmark: "", residential_complex: "",
  rooms: 2, area: 46, floor: 4, total_floors: 5, price: 90000, currency: "USD",
  condition: "", description: "", seller_phone: "", created_at: "2026-12-16T00:00:00Z",
  published_at: "2026-12-16T00:00:00Z", features: {}, property_images: [], is_published: true,
};
let denyUpdate = false;
const server = http.createServer(async (req, res) => {
  res.setHeader("content-type", "application/json");
  if (req.method === "PATCH") {
    let body = "";
    for await (const chunk of req) body += chunk;
    if (denyUpdate) return res.end("[]");
    Object.assign(property, JSON.parse(body));
    return res.end(JSON.stringify([property]));
  }
  if (req.url.startsWith("/rest/v1/properties")) return res.end(JSON.stringify([property]));
  res.end("[]");
});
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function main() {
  await new Promise((resolve, reject) => server.once("error", reject).listen(54321, "127.0.0.1", resolve));
  const env = { ...process.env, NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321", NEXT_PUBLIC_SUPABASE_ANON_KEY: "test-anon-key" };
  const child = spawn(process.execPath, [path.join(site, "node_modules", "next", "dist", "bin", "next"), "start", "-H", "127.0.0.1", "-p", "3107"], { cwd: site, env, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
  let output = "";
  child.stdout.on("data", b => output += b);
  child.stderr.on("data", b => output += b);
  try {
    for (let i = 0; i < 100; i++) {
      try { await fetch("http://127.0.0.1:3107/robots.txt"); break; }
      catch { if (i === 99) throw Error("Next did not start: " + output); await sleep(250); }
    }
    const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    for (const [price, formatted] of [[90000, /90[\s\u00a0\u202f]*000/], [73000, /73[\s\u00a0\u202f]*000/]]) {
      const { data, error } = await db.from("properties").update({ price }).eq("id", id).select("id,price,currency,is_published").maybeSingle();
      assert.equal(error, null);
      assert.equal(data.price, price);
      for (const route of ["/", "/catalog", "/property/" + id]) {
        const response = await fetch("http://127.0.0.1:3107" + route, { headers: { "cache-control": "no-cache" } });
        assert.equal(response.status, 200, route);
        const html = await response.text();
        assert.match(html, formatted, route + " did not show " + price);
        process.stdout.write(route + " shows " + price + "\n");
      }
    }
    denyUpdate = true;
    const denied = await db.from("properties").update({ price: 1 }).eq("id", id).select("id,price,currency,is_published").maybeSingle();
    assert.ok(denied.error || !denied.data, "A zero-row update must not be treated as saved");
    process.stdout.write("Zero-row update detected\n");
  } finally {
    child.kill();
    server.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
