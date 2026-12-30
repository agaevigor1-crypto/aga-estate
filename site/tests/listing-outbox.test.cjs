const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const { unzipSync, strFromU8 } = require("fflate");
for (const ext of [".ts", ".tsx"]) require.extensions[ext] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://db.test";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";
const { channelCaption, folderName, listingMark, photoName, safeName, tashkentDate, withoutContacts } = require("../app/lib/listing-outbox.ts");
const { listingFiles, writeFolder } = require("../app/lib/listing-folder.ts");
const { GET, POST } = require("../app/api/admin/listing/route.ts");

const id = "8ed77964-87d7-407b-906d-7bbbbd057f6b";
const owner = "+998 90 123-45-67";
const listing = { id, propertyType: "newbuild", dealType: "sale", district: "Яшнабадский", address: "улица Джаркурганская", landmark: "Масложиркомбинат",
  complex: "ЖК Bashkent", rooms: 3, area: 75.39, floor: 6, totalFloors: 16, price: 90000, currency: "USD", condition: "С ремонтом",
  description: `Звоните ${owner}`, sotkaPrice: "", sellerName: "Тест", ownerPhone: owner };

test("caption follows the channel format and hides the owner", () => {
  const text = channelCaption({ ...listing, landmark: `Масложиркомбинат ${owner} @seller https://t.me/x` });
  for (const part of ["🏠 A.G.A. ESTATE/ETAGI", "✅ Яшнабадский район", "✅ ЖК Bashkent", "✅ Ориентир: Масложиркомбинат\n", "✅ Количество комнат: 3", "✅ Этаж: 6",
    "✅ Этажность: 16", "✅ Общая площадь: 75,39 кв.м.", "✅ Состояние: с ремонтом", "💸 Цена: 90 000 у.е.", "📐 Цена за м²: 1 194 $", "Телефон: +998887519999", "#3ком #Яшнабадский #продажа #новостройки", "▫️S8ED779"]) assert.ok(text.includes(part), part);
  assert.ok(!/123-?45|@seller|t\.me|Тест/.test(text));
  assert.ok(channelCaption({ ...listing, landmark: "я".repeat(3000), address: "ю".repeat(3000), complex: "э".repeat(900) }).length <= 1024);
});

test("houses use price per sotka, commercial needs no rooms", () => {
  const house = channelCaption({ ...listing, propertyType: "houses", complex: "", rooms: 0, sotkaPrice: "15 000 у.е." });
  assert.ok(house.includes("Цена за сотку: 15 000") && !house.includes("за м²") && !house.includes("комнат"));
});

test("contacts are removed, prices and house numbers stay", () => {
  assert.equal(withoutContacts("дом 47, 90 123 45 67, рядом школа 212"), "дом 47, , рядом школа 212");
  assert.equal(withoutContacts("школа 212"), "школа 212");
});

test("marks: channel code first", () => {
  assert.equal(listingMark({ id, description: "текст\n▫️А179" }), "A179");
  assert.equal(listingMark({ id, description: "" }), "S8ED779");
});

test("folder and photo names", () => {
  assert.equal(folderName(listing), "Яшнаб ЖК Bashkent · Масложиркомбинат 3-6-16 Тест 90 000$");
  assert.equal(folderName({ ...listing, complex: "", landmark: 'База "Юг" 1/2?', rooms: 0, sellerName: "" }), "Яшнаб База Юг 1 2 6-16 90 000$");
  assert.ok(folderName({ ...listing, landmark: "очень длинный ориентир ".repeat(20) }).endsWith("3-6-16 Тест 90 000$"));
  assert.equal(safeName("a/b:c. "), "a b c");
  // 20:30 UTC 29-го — уже 30-е в Ташкенте.
  assert.deepEqual(tashkentDate(new Date("2026-12-29T20:30:00Z")), { folder: "30,12,2026", dotted: "30.12.2026" });
  assert.equal(photoName(listing, "30.12.2026", 0, "jpg"), "30.12.2026 ЖК Bashkent — 01.jpg");
});

const row = { id, title: "3-комнатная", category: "newbuild", deal_type: "sale", district: "Яшнабадский", address: null, landmark: "Масложиркомбинат", residential_complex: "Bashkent",
  rooms: 3, area: 75.39, floor: 6, total_floors: 16, price: 90000, currency: "USD", condition: null, description: "Торг", seller_name: "Тест", seller_phone: "+998887519999",
  is_published: true, created_at: "2026-12-30T00:00:00Z", features: { source_seller_phone: owner }, property_images: [{ storage_path: "b.jpg", sort_order: 1 }, { storage_path: "a.jpg", sort_order: 0 }] };
const users = { admin: { id: "1", app_metadata: { aga_moderator: true } }, user: { id: "2", app_metadata: {}, user_metadata: { aga_moderator: true } }, text: { id: "3", app_metadata: { aga_moderator: "true" } } };

// Подменяем сеть: Supabase, хранилище фото и Telegram.
function network(options = {}) {
  const seen = { db: [], telegram: [], journal: options.journal ?? [] };
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
    const token = new Headers(init.headers).get("authorization")?.replace("Bearer ", "");
    if (url.pathname === "/auth/v1/user") return users[token] ? Response.json(users[token]) : Response.json({ message: "bad" }, { status: 401 });
    if (url.pathname.startsWith("/storage/")) return new Response("photo", { headers: { "content-type": "image/jpeg" } });
    if (url.host === "api.telegram.org") {
      seen.telegram.push({ path: url.pathname, form: init.body });
      if (options.telegram === "timeout") throw new Error("timeout");
      return Response.json(options.telegram ?? { ok: true, result: [{ message_id: 4200 }] });
    }
    seen.db.push(url.pathname);
    if (url.pathname.endsWith("/properties")) return Response.json([{ ...row, ...options.row }]);
    if (url.pathname.endsWith("/property_submissions")) return Response.json([]);
    if (url.pathname.endsWith("/system_journal")) return options.journalDown ? Response.json({ message: "x" }, { status: 500 }) : Response.json(seen.journal);
    if (url.pathname.endsWith("/log_system_event")) { seen.logged = JSON.parse(init.body); return new Response(null, { status: 204 }); }
    throw new Error("unexpected " + url);
  };
  return seen;
}
const request = (token, body) => new Request("https://site.test/api/admin/listing?id=" + id, { headers: token ? { authorization: "Bearer " + token } : {}, ...(body ? { method: "POST", body: JSON.stringify(body) } : {}) });

test("guest and ordinary user are refused by the server before any data is read", async () => {
  process.env.TELEGRAM_CHANNEL_BOT_TOKEN = "1:t";
  for (const token of [undefined, "forged", "user", "text"]) {
    const seen = network();
    for (const response of [await GET(request(token)), await POST(request(token, { id }))]) {
      assert.equal(response.status, 403, String(token));
      assert.ok(!(await response.text()).includes("123"));
    }
    assert.deepEqual([seen.db, seen.telegram], [[], []]);
  }
});

test("moderator gets the owner's phone for the folder, not in the caption", async () => {
  network();
  const data = await (await GET(request("admin"))).json();
  assert.equal(data.listing.ownerPhone, owner);
  assert.ok(!data.caption.includes("123") && data.caption.includes("+998887519999"));
  assert.ok(data.photos[0].endsWith("/a.jpg"));
});

test("moderator publishes once; a repeat needs confirmation", async () => {
  let seen = network();
  const sent = await POST(request("admin", { id }));
  assert.equal(sent.status, 200);
  assert.equal((await sent.json()).link, "https://t.me/orient_luxury_uz/4200");
  assert.equal(seen.telegram[0].path, "/bot1:t/sendMediaGroup");
  const media = JSON.parse(seen.telegram[0].form.get("media"));
  assert.equal(media.length, 2);
  assert.ok(media[0].caption && !media[1].caption && !JSON.stringify(media).includes("123"));
  assert.equal(seen.telegram[0].form.get("chat_id"), "@orient_luxury_uz");
  assert.ok(seen.logged.event_key.startsWith("channel-post:" + id));

  const journal = [{ happened_at: "2026-12-30T00:00:00Z", details: { link: "x" } }];
  seen = network({ journal });
  assert.equal((await POST(request("admin", { id }))).status, 409);
  assert.equal(seen.telegram.length, 0);
  assert.equal((await POST(request("admin", { id, again: true }))).status, 200);
});

test("nothing is sent for drafts, listings without photos, a silent journal or a missing key", async () => {
  for (const [options, status] of [[{ row: { is_published: false } }, 409], [{ row: { property_images: [] } }, 409], [{ journalDown: true }, 503]]) {
    const seen = network(options);
    assert.equal((await POST(request("admin", { id }))).status, status);
    assert.equal(seen.telegram.length, 0);
  }
  delete process.env.TELEGRAM_CHANNEL_BOT_TOKEN;
  network();
  assert.equal((await POST(request("admin", { id }))).status, 503);
});

test("Telegram failures are reported without the bot key", async () => {
  process.env.TELEGRAM_CHANNEL_BOT_TOKEN = "1:t";
  for (const [telegram, status] of [["timeout", 504], [{ ok: false }, 502]]) {
    network({ telegram });
    const response = await POST(request("admin", { id }));
    assert.equal(response.status, status);
    assert.ok(!(await response.text()).includes("1:t"));
  }
});

function memoryFolder(name) {
  const dirs = new Map(), files = new Map();
  return { name, dirs, files,
    async getDirectoryHandle(key, options) { if (!dirs.has(key)) { if (!options?.create) throw new DOMException("", "NotFoundError"); dirs.set(key, memoryFolder(key)); } return dirs.get(key); },
    async getFileHandle(key) { return { async createWritable() { return { async write(bytes) { files.set(key, bytes); }, async close() {} }; } }; } };
}

test("folder: dated subfolder, Word with the owner's phone, photos, no overwrite", async () => {
  network();
  const pack = await listingFiles(listing, ["https://db.test/storage/a", "https://db.test/storage/b"], owner, new Date("2026-12-30T10:00:00Z"));
  const root = memoryFolder("Игорь объекты");
  const name = "Яшнаб ЖК Bashkent · Масложиркомбинат 3-6-16 Тест 90 000$";
  assert.equal(await writeFolder(root, pack), `Игорь объекты / 30,12,2026 / ${name}`);
  assert.equal(await writeFolder(root, pack), `Игорь объекты / 30,12,2026 / ${name} (2)`);
  const files = root.dirs.get("30,12,2026").dirs.get(name).files;
  assert.deepEqual([...files.keys()], [`${name}.docx`, "30.12.2026 ЖК Bashkent — 01.jpg", "30.12.2026 ЖК Bashkent — 02.jpg"]);
  const word = strFromU8(unzipSync(files.get(`${name}.docx`))["word/document.xml"]);
  assert.ok(word.includes(`Собственник: Тест, ${owner}`) && word.includes("Телефон: +998887519999"));
});
