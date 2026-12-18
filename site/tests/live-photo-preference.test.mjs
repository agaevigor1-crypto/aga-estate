import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("cover preferences survive publication without changing other features", async () => {
  const db = new PGlite();
  const query = async sql => (await db.query(sql)).rows;
  try {
    await db.exec(`
      create role anon; create role authenticated;
      create table public.properties(id integer primary key, features jsonb);
      create table public.property_submissions(
        id integer primary key, status text, published_property_id integer references public.properties(id), payload jsonb
      );
      insert into public.properties values
        (1, '{"layout":"studio"}'), (2, null), (3, '{"live_photo_enabled":false}');
    `);
    const migration = await readFile(new URL("../supabase/migrations/202612181300_live_photo_preference.sql", import.meta.url), "utf8");
    await db.exec(migration);
    await db.exec(`
      insert into public.property_submissions values
        (1, 'pending', null, '{"live_photo_enabled":false}'),
        (2, 'published', 2, '{"live_photo_enabled":true}'),
        (3, 'published', 3, '{}');
    `);
    const features = async id => (await query(`select features from public.properties where id = ${id}`))[0].features;
    assert.deepEqual(await features(1), { layout: "studio" });
    assert.deepEqual(await features(2), { live_photo_enabled: true });
    assert.deepEqual(await features(3), { live_photo_enabled: false });
    await db.exec("update public.property_submissions set status = 'published', published_property_id = 1 where id = 1");
    assert.deepEqual(await features(1), { layout: "studio", live_photo_enabled: false });
    await db.exec(`update public.properties set features = features || '{"live_photo_enabled":true}' where id = 1;
      update public.property_submissions set payload = payload || '{"title":"Updated"}' where id = 1;`);
    assert.deepEqual(await features(1), { layout: "studio", live_photo_enabled: true });
    await db.exec(`update public.property_submissions set payload = payload || '{"live_photo_enabled":true}' where id = 1;
      update public.property_submissions set payload = payload || '{"live_photo_enabled":false}' where id = 1;`);
    assert.deepEqual(await features(1), { layout: "studio", live_photo_enabled: false });
    const privileges = (await query("select has_function_privilege('authenticated', 'public.sync_submission_live_photo()', 'execute') as allowed"))[0];
    assert.equal(privileges.allowed, false);
  } finally {
    await db.close();
  }
});

test("only the owner can change a published cover, with revision protection", async () => {
  const db = new PGlite();
  const query = async sql => (await db.query(sql)).rows;
  const owner = "00000000-0000-4000-8000-000000000001";
  const listing = "00000000-0000-4000-8000-000000000002";
  const property = "00000000-0000-4000-8000-000000000003";
  try {
    await db.exec(`
      create role anon; create role authenticated;
      create schema auth;
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
      grant usage on schema auth to authenticated;
      create table public.properties(id uuid primary key, features jsonb, is_published boolean);
      create table public.property_submissions(
        id uuid primary key, owner_id uuid, status text, published_property_id uuid references public.properties(id),
        payload jsonb, revision integer, updated_at timestamptz
      );
      insert into public.properties values ('${property}', '{"layout":"studio"}', true);
      insert into public.property_submissions values ('${listing}', '${owner}', 'published', '${property}', '{}', 1, now());
    `);
    await db.exec(await readFile(new URL("../supabase/migrations/202612181300_live_photo_preference.sql", import.meta.url), "utf8"));
    await db.exec("set role authenticated");
    const update = (revision, enabled) => query(`select to_jsonb(public.set_own_listing_live_photo('${listing}', ${revision}, ${enabled})) as item`);
    await assert.rejects(() => update(1, false), /Недопустимое действие/);
    await db.exec(`select set_config('test.uid', '${property}', false)`);
    await assert.rejects(() => update(1, false), /недоступно или изменилось/);
    await db.exec(`select set_config('test.uid', '${owner}', false)`);
    const item = (await update(1, false))[0].item;
    assert.equal(item.revision, 2);
    assert.equal(item.payload.live_photo_enabled, false);
    await assert.rejects(() => update(1, true), /недоступно или изменилось/);
    await update(2, true);
    await db.exec("reset role");
    assert.deepEqual((await query("select features from public.properties"))[0].features, { layout: "studio", live_photo_enabled: true });
    await db.exec("update public.properties set is_published = false; set role authenticated");
    await assert.rejects(() => update(3, false), /Объявление недоступно/);
    const grants = (await query("select has_function_privilege('anon', 'public.set_own_listing_live_photo(uuid,integer,boolean)', 'execute') as allowed"))[0];
    assert.equal(grants.allowed, false);
  } finally {
    await db.close();
  }
});
