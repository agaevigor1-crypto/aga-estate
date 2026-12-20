const test = require("node:test"),
  assert = require("node:assert/strict");
const fs = require("node:fs"),
  ts = require("typescript"),
  path = require("node:path");
const { PGlite } = require("@electric-sql/pglite");
const previous = require.extensions[".ts"];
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
  entries,
  locationData,
  locationText,
  resolveLocation,
} = require("../app/lib/location.ts");
const { readFilters, matchesFilters } = require("../app/catalog/filters.ts");
require.extensions[".ts"] = previous;
const dir = path.join(__dirname, "../supabase/migrations");
const version = "202612190101";
const migration = path.join(dir, version + "_smart_location.sql");
const sql = fs.readFileSync(migration, "utf8");
const data = Object.fromEntries(
  entries.map((e) => [e.label, locationData(e.label)]),
);
if (process.argv.includes("--generate"))
  fs.writeFileSync(
    migration,
    sql.split("$places$")[0] +
      "$places$" +
      JSON.stringify(data, null, 2) +
      "$places$" +
      sql.split("$places$")[2],
  );
test("directory and migration agree", () => {
  assert.equal(
    fs.readdirSync(dir).filter((f) => f.startsWith(version + "_")).length,
    1,
  );
  assert.equal(Object.keys(data).length, entries.length);
  assert.deepEqual(
    JSON.parse(fs.readFileSync(migration, "utf8").split("$places$")[1]),
    data,
  );
  for (const e of entries)
    for (const lang of ["RU", "UZ", "EN"])
      assert.ok(locationText(e.label, lang).includes(" · "));
});
test("URL filters and legacy names", () => {
  const rows = [
    "Неизвестно",
    "Юнусабадский район",
    "Нурафшон",
    "Чирчик",
    "Ташкент",
    "Юнусабадский 2",
  ].map((district, i) => ({
    district,
    price: 100 + i,
    currency: "USD",
    dealType: "sale",
  }));
  const search = (q) =>
    rows
      .filter((r) => matchesFilters(r, readFilters(new URLSearchParams(q))))
      .map((r) => r.district);
  assert.equal(search("").length, 6);
  assert.equal(resolveLocation("Юнусабадский 2"), undefined);
  for (const q of ["Ташкент", "Toshkent", "Tashkent"]) {
    assert.deepEqual(search("region=tashkent-city&q=" + q), [
      "Юнусабадский район",
    ]);
    assert.deepEqual(search("region=tashkent-region&q=" + q), [
      "Нурафшон",
      "Чирчик",
    ]);
  }
  assert.deepEqual(search("q=Ташкентская область"), ["Нурафшон", "Чирчик"]);
  assert.deepEqual(search("district=Юнусабадский"), ["Юнусабадский район"]);
  assert.deepEqual(
    search(
      "region=tashkent-region&city=nurafshon&category=sale&minPrice=102&maxPrice=102",
    ),
    ["Нурафшон"],
  );
  assert.deepEqual(search("region=tashkent-city&city=nurafshon"), []);
  assert.deepEqual(search("city=nurafshon&category=rent"), []);
  assert.deepEqual(search("q=Nurafshon&maxPrice=100"), []);
});
test("isolated PostgreSQL validates submissions and edits", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "create table properties(id serial,district text,features jsonb);create table property_submissions(payload jsonb);insert into properties(district) values ('unknown')",
    );
    await db.exec(fs.readFileSync(migration, "utf8"));
    for (const [first, second] of [
      ["Юнусабадский", "Мирабадский"],
      ["Нурафшон", "Чирчик"],
    ]) {
      const {
        rows: [{ id }],
      } = await db.query(
        "insert into properties(district) values ($1) returning id",
        [first],
      );
      await db.query("insert into property_submissions values ($1)", [
        JSON.stringify({ district: first, smart_location: data[first] }),
      ]);
      const result = await db.query(
        "update properties set district=$1,features=$2 where id=$3 returning features",
        [second, JSON.stringify({ smart_location: data[second] }), id],
      );
      assert.deepEqual(result.rows[0].features.smart_location, data[second]);
      await assert.rejects(
        db.query("insert into property_submissions values ($1)", [
          JSON.stringify({ district: first, smart_location: data[second] }),
        ]),
        /Invalid location/,
      );
    }
    assert.equal(
      (
        await db.query(
          "select features from properties where district='unknown'",
        )
      ).rows[0].features,
      null,
    );
  } finally {
    await db.close();
  }
});
test("linked published pins contain only coordinates and respect removal", async () => {
  const db = new PGlite();
  try {
    const prefix = "202612200202_";
    const files = fs.readdirSync(dir).filter((f) => f.startsWith(prefix));
    assert.equal(files.length, 1);
    await db.exec(
      "create table properties(id serial,district text,features jsonb);create table property_submissions(payload jsonb,status text,published_property_id int)",
    );
    await db.exec(sql);
    await db.exec(fs.readFileSync(path.join(dir, files[0]), "utf8"));
    await db.exec("insert into properties(district) values('Нурафшон')");
    const create = (lat, status = "published") =>
      db.query("insert into property_submissions values ($1,$2,1)", [
        JSON.stringify({
          district: "Нурафшон",
          location: { lat, lng: 69, other: "private" },
          cadastral_number: "00:00:00",
        }),
        status,
      ]);
    const read = async () =>
      (await db.query("select features from properties")).rows[0].features;
    await create(91);
    await create(41, "pending");
    assert.equal((await read()).location, undefined);
    await create(41);
    assert.deepEqual(await read(), {
      smart_location: data["Нурафшон"],
      location: { lat: 41, lng: 69 },
    });
    await db.exec(
      "update properties set features=features||'{\"location\":null}'::jsonb",
    );
    await create(40);
    assert.equal((await read()).location, null);
  } finally {
    await db.close();
  }
});
