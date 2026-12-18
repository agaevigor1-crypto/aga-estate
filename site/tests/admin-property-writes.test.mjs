import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("moderator can save a card and photos after the 42501 fix, other users cannot", async () => {
  const db = new PGlite();
  const rows = async sql => (await db.query(sql)).rows;
  const claim = async value => db.exec(`select set_config('test.jwt', '${JSON.stringify(value)}', false)`);
  const denied = async sql => assert.rejects(() => db.exec(sql), error => error.code === "42501");
  try {
    await db.exec(`
      create role anon; create role authenticated;
      create schema auth; create schema storage;
      create function auth.jwt() returns jsonb language sql stable as
        $$ select coalesce(nullif(current_setting('test.jwt', true), ''), '{}')::jsonb $$;
      grant usage on schema auth, storage, public to anon, authenticated;
      create table public.properties(id integer primary key, title text, is_published boolean);
      create table public.property_images(property_id integer references public.properties(id), storage_path text primary key, sort_order integer);
      create table storage.objects(bucket_id text, name text primary key);
      alter table public.properties enable row level security;
      alter table public.property_images enable row level security;
      alter table storage.objects enable row level security;
      grant select, insert, update, delete on public.properties, public.property_images, storage.objects to authenticated;
      grant select, insert on public.properties, public.property_images, storage.objects to anon;
      create policy public_properties on public.properties for select to anon, authenticated using (is_published);
      set role authenticated;
    `);
    await claim({ app_metadata: { aga_moderator: true } });
    await denied("insert into public.properties values (1, 'Test', true)");
    await db.exec("reset role");
    const migration = await readFile(new URL("../supabase/migrations/202612181400_admin_property_writes.sql", import.meta.url), "utf8");
    await db.exec(migration);
    await db.exec(migration);
    await db.exec("set role authenticated");
    await claim({ app_metadata: { aga_moderator: true } });
    await db.exec(`
      insert into public.properties values (1, 'Test', false);
      insert into storage.objects values ('property-photos', '1/photo.jpg');
      insert into public.property_images values (1, '1/photo.jpg', 0);
      update public.properties set title = 'Updated' where id = 1;
      update public.property_images set sort_order = 1 where property_id = 1;
    `);
    assert.deepEqual(await rows("select title, is_published from public.properties"), [{ title: "Updated", is_published: false }]);
    assert.deepEqual(await rows("select storage_path, sort_order from public.property_images"), [{ storage_path: "1/photo.jpg", sort_order: 1 }]);
    await denied("insert into storage.objects values ('other-bucket', 'x')");
    await claim({ user_metadata: { aga_moderator: true }, app_metadata: {} });
    await denied("insert into public.properties values (2, 'Unauthorized', true)");
    await denied("insert into public.property_images values (1, 'bad.jpg', 0)");
    await denied("insert into storage.objects values ('property-photos', 'bad.jpg')");
    await db.exec("update public.properties set title = 'Unauthorized' where id = 1");
    await claim({ app_metadata: { aga_moderator: "true" } });
    await denied("insert into public.properties values (3, 'Unauthorized', true)");
    await db.exec("reset role; set role anon");
    await denied("insert into public.properties values (4, 'Unauthorized', true)");
    await db.exec("reset role; set role authenticated");
    await claim({ app_metadata: { aga_moderator: true } });
    assert.equal((await rows("select title from public.properties where id = 1"))[0].title, "Updated");
    await db.exec(`
      delete from public.property_images where property_id = 1;
      delete from storage.objects where name = '1/photo.jpg';
      delete from public.properties where id = 1;
    `);
    assert.equal((await rows("select count(*)::int as count from public.properties"))[0].count, 0);
    assert.equal((await rows("select count(*)::int as count from storage.objects"))[0].count, 0);
  } finally {
    await db.close();
  }
});
