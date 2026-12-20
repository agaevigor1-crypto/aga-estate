import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("isolated migration protects drafts and atomically claims each delivery", async () => {
  const db = new PGlite();
  try {
    await db.exec("create role anon; create role authenticated; create role service_role bypassrls;");
    const migration = await readFile(new URL("../supabase/migrations/202612180901_instagram_news.sql", import.meta.url), "utf8");
    await db.exec(migration);
    const query = async (sql, params = []) => (await db.query(sql, params)).rows;
    assert.equal((await query("select mode from instagram_news_settings"))[0].mode, "manual");
    const id = "news-0123456789abcdef";
    await query("insert into instagram_news_drafts(id,title,caption,source_name,source_url,published_at) values ($1,'Заголовок','Подпись','Источник','https://example.org/', '2026-12-18T08:00:00Z')", [id]);
    const claim = async (request, automatic) => (await query("select claim_instagram_news($1,$2,$3) as claimed", [id, request, automatic]))[0].claimed;
    assert.equal(await claim("first", true), false);
    await query("update instagram_news_settings set mode='auto', auto_since='2026-12-18T09:00:00Z'");
    assert.equal(await claim("second", true), false);
    await query("update instagram_news_settings set auto_since='2026-12-18T07:00:00Z'");
    assert.equal(await claim("third", true), true);
    assert.equal(await claim("fourth", false), false);
    assert.equal((await query("select request_id from instagram_news_drafts where id=$1", [id]))[0].request_id, "third");
    await db.exec("set role authenticated");
    await assert.rejects(() => query("select * from instagram_news_drafts"));
    await assert.rejects(() => query("select claim_instagram_news('news-0123456789abcdef','x',false)"));
    await db.exec("reset role; set role service_role");
    assert.equal((await query("select count(*)::int as n from instagram_news_drafts"))[0].n, 1);
  } finally { await db.close(); }
});
