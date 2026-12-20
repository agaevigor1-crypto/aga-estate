const { test } = require("node:test");
const assert = require("node:assert/strict");
const ts = require("typescript");
const fs = require("node:fs");
const prev = require.extensions[".ts"];
require.extensions[".ts"] = (mod, file) =>
  mod._compile(
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
    file,
  );
const {
  identity,
  reviewed,
  cleanFeatures,
  sameNumber,
} = require("../app/lib/cadastre.ts");
const { POST } = require("../app/api/cadastre/route.ts");
const {
  readPropertyLocation,
  isWithinBounds,
} = require("../app/lib/property-location.ts");
require.extensions[".ts"] = prev;
const row = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  address: "Тест 12",
  district: "Нурафшон",
  area: 52,
  category: "apartment",
  floor: 2,
  rooms: 2,
  total_floors: 4,
  features: { layout: "test" },
};
test("manual check matches only a complete equal number and resets on edit", () => {
  assert.ok(sameNumber("00: 11:22", "00:11:22"));
  for (const bad of [null, "", "00:11", "00:11:23", "abc", "00:11:22:"])
    assert.ok(!sameNumber(bad, "00:11:22"));
  const features = {
    ...row.features,
    cadastre_review: { source: "registry", identity: identity(row) },
  };
  assert.ok(reviewed({ ...row, features }));
  for (const change of [
    { address: "other" },
    { district: "Чирчик" },
    { area: 51 },
    { id: "different" },
    { features: { ...features, location: { lat: 41, lng: 69 } } },
  ])
    assert.ok(!reviewed({ ...row, features, ...change }));
  assert.deepEqual(
    cleanFeatures({ ...features, cadastral_number: "never public" }),
    row.features,
  );
});
test("property map point validation", () => {
  for (const p of [
    null,
    { lat: NaN, lng: 69 },
    { lat: 41, lng: 181 },
    { lat: "41", lng: 69 },
  ])
    assert.equal(readPropertyLocation(p), null);
  const bounds = { north: 42, south: 40, west: 68, east: 70 };
  assert.ok(isWithinBounds({ lat: 41, lng: 69 }, bounds));
  assert.ok(!isWithinBounds({ lat: 43, lng: 69 }, bounds));
});
test("moderation route uses user token, validates protected submission and never publishes number", async () => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://test.invalid";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "placeholder";
  const orig = global.fetch;
  let moderator = false,
    change,
    submitted = "00:11:22";
  global.fetch = async (input, options) => {
    const r = new Request(input, options);
    const path = new URL(r.url).pathname;
    assert.equal(r.headers.get("authorization"), "Bearer fake");
    if (path.endsWith("/user"))
      return Response.json({
        id: row.id,
        app_metadata: { aga_moderator: moderator },
      });
    if (path.endsWith("/property_submissions"))
      return Response.json([
        {
          payload: {
            cadastral_number: submitted,
            location: { lat: 41, lng: 69 },
          },
        },
      ]);
    if (r.method === "PATCH") {
      change = await r.json();
      return Response.json({ id: row.id });
    }
    return Response.json(row);
  };
  const run = (extra = {}) =>
    POST(
      new Request("https://test.invalid", {
        method: "POST",
        headers: { Authorization: "Bearer fake" },
        body: JSON.stringify({
          id: row.id,
          address: row.address,
          expected: identity(row),
          source: "registry",
          confirmed: true,
          number: "00:11:22",
          official: "00:11:22",
          ...extra,
        }),
      }),
    ).then((r) => r.status);
  try {
    assert.equal(await run(), 403);
    moderator = true;
    assert.equal(await run({ official: "00:11:21" }), 400);
    assert.equal(await run({ expected: "stale" }), 409);
    submitted = "00:11:23";
    assert.equal(await run(), 409);
    assert.equal(change, undefined);
    submitted = "00:11:22";
    assert.equal(await run(), 204);
    assert.ok(reviewed({ ...row, features: change.features }));
    assert.ok(!JSON.stringify(change).includes(submitted));
    assert.equal(await run({ remove: true }), 204);
    assert.deepEqual(change.features, row.features);
  } finally {
    global.fetch = orig;
  }
});
