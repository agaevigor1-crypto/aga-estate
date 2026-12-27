import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { parseChannelPage, parseCount, subscriberGrowth, summarize } from "../app/lib/channel-stats.ts";
import { siteUpdates } from "../app/lib/site-updates.ts";

const post = (id, at, views, text) => `<div class="tgme_widget_message_wrap js-widget_message_wrap"><div class="tgme_widget_message" data-post="orient_luxury_uz/${id}">
<div class="tgme_widget_message_text js-message_text" dir="auto"><div class="tgme_widget_message_text js-message_text" dir="auto"><b>🏠</b> A.G.A. ESTATE<br/><br/>${text}</div></div>
<div class="tgme_widget_message_footer"><span class="tgme_widget_message_views">${views}</span><time datetime="${at}" class="time">22:41</time></div></div></div>`;
const head = '<div class="tgme_channel_info_counter"><span class="counter_value">130</span> <span class="counter_type">subscribers</span></div>';

test("counts", () => {
  assert.equal(parseCount("1.2K"), 1200);
  assert.equal(parseCount("7"), 7);
  assert.equal(parseCount("x"), 0);
});

test("channel page and summary", () => {
  const first = parseChannelPage(head + post(20, "2026-12-26T13:10:00+00:00", "3", "2 комнаты &amp; кухня<br/>#Дархан") + post(10, "2026-12-25T20:00:00+00:00", "9", "Дом"));
  assert.equal(first.subscribers, 130);
  assert.equal(first.posts[0].title, "2 комнаты & кухня");
  // Страницы перекрываются: пост 10 приходит дважды и считается один раз.
  const stats = summarize([first, parseChannelPage(head + post(10, "2026-12-25T20:00:00+00:00", "9", "Дом"))], new Date("2026-12-26T14:00:00Z"));
  assert.deepEqual([stats.counted, stats.week, stats.averageViews, stats.top[0].id], [2, 2, 6, 10]);
  // 20:00 UTC — это уже 26-е число в Ташкенте.
  assert.equal(stats.today, 2);
  assert.equal(stats.since, "2026-12-25T20:00:00+00:00");
});

test("subscriber growth shows how many days it covers", () => {
  const rows = subscriberGrowth([{ date: "2026-12-30", subscribers: 140 }, { date: "2026-12-27", subscribers: 131 }, { date: "2026-12-26", subscribers: 130 }]);
  assert.deepEqual(rows.map((row) => [row.change, row.days]), [[9, 3], [1, 1], [0, 0]]);
});

test("short shouting lines are not used as a title", () => {
  const [found] = parseChannelPage(post(5, "2026-12-26T13:10:00+00:00", "1", "Срочно<br/>Дом на Чиланзаре 5 соток")).posts;
  assert.equal(found.title, "Дом на Чиланзаре 5 соток");
});

test("site updates name the author and a failed build", () => {
  const pull = (number, ref, merged_at, sha) => ({ number, title: "x", html_url: "u", merged_at, merge_commit_sha: sha, head: { ref }, user: { login: "me" } });
  const rows = siteUpdates([pull(1, "claude/a", "2026-12-26", "s1"), pull(2, "codex/b", "2026-12-26", "s2"), pull(3, "x", null, null), pull(4, "x", "2026-12-26", "s4")], { s1: true, s2: false });
  assert.deepEqual(rows.map((row) => [row.author, row.kind]), [["Claude", "crash"], ["Codex (GPT)", "update"], ["me", "update"]]);
});

test("journal: moderators only, no duplicates, daily snapshot is refreshed", async () => {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create schema auth;
    create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('test.jwt', true), ''), '{}')::jsonb $$;
    grant usage on schema auth to anon, authenticated; grant execute on function auth.jwt() to anon, authenticated;`);
  await db.exec(await readFile(new URL("../supabase/migrations/202612260001_system_journal.sql", import.meta.url), "utf8"));
  const log = (key, kind, title) => db.query("select public.log_system_event(event_key => $1, source => 'bot', kind => $2, title => $3)", [key, kind, title]);
  const count = async () => (await db.query("select title from public.system_journal order by id")).rows.map((row) => row.title);
  await db.exec("set role anon");
  await assert.rejects(log("key-1", "crash", "a"));
  await assert.rejects(count());
  await db.exec("set role authenticated");
  await assert.rejects(log("key-1", "crash", "a"), /Moderator/);
  assert.deepEqual(await count(), []);
  await db.exec(`set test.jwt = '{"app_metadata":{"aga_moderator":true}}'`);
  await log("key-1", "crash", "a");
  await log("key-1", "crash", "changed");
  await log("day-1", "snapshot", "130");
  await log("day-1", "snapshot", "131");
  assert.deepEqual(await count(), ["a", "131"]);
  await assert.rejects(db.query("delete from public.system_journal"));
  await db.close();
});
