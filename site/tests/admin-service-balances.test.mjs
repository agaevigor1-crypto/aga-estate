import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("private service balances, reconciliation and Gateway observations", async () => {
  const db = new PGlite();
  const query = async (sql) => (await db.query(sql)).rows;
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth;
      create table auth.users(id uuid primary key);
      insert into auth.users values ('00000000-0000-4000-8000-000000000001');
      create function auth.jwt() returns jsonb language sql stable as $$
        select coalesce(nullif(current_setting('test.jwt', true), ''), '{}')::jsonb $$;
      create function auth.uid() returns uuid language sql stable as $$
        select '00000000-0000-4000-8000-000000000001'::uuid $$;
      grant usage on schema auth to authenticated, service_role;
    `);
    const migration = await readFile(new URL("../supabase/migrations/202612181200_admin_service_balances.sql", import.meta.url), "utf8");
    await db.exec(migration);
    const grants = (await query(`select has_function_privilege('anon', 'public.get_admin_service_balances()', 'execute') as anon,
      has_function_privilege('authenticated', 'public.record_telegram_gateway_observation(text,numeric,numeric,boolean)', 'execute') as client`))[0];
    assert.equal(grants.anon, false);
    assert.equal(grants.client, false);
    await db.exec("set role authenticated");
    await assert.rejects(() => query("select public.get_admin_service_balances()"), /Administrator access required/);
    await db.exec(`select set_config('test.jwt', '{"app_metadata":{"aga_moderator":true}}', false)`);
    const report = async () => (await query("select public.get_admin_service_balances() as report"))[0].report;
    let data = await report();
    const gateway = data.accounts.find((a) => a.code === "telegram-gateway");
    assert.ok(gateway);
    assert.equal(gateway.balance, null);
    assert.equal(gateway.unit, "CREDIT");
    assert.equal(gateway.low_threshold, 10);
    await assert.rejects(() => query(`select public.admin_set_service_settings('${gateway.id}', 'USD', 10)`), /Gateway is measured in credits/);
    await assert.rejects(() => query("select * from public.admin_service_entries"), /permission denied/);
    const record = (id, kind, value, date) => query(`select public.admin_record_service_entry('${gateway.id}', '${id}', '${kind}', ${value}, '${date}', '')`);
    await record("00000000-0000-4000-8000-000000000011", "topup", 100, "2020-01-01");
    await record("00000000-0000-4000-8000-000000000012", "expense", 3, "2020-01-02");
    await record("00000000-0000-4000-8000-000000000012", "expense", 3, "2020-01-02");
    assert.equal((await report()).accounts.find((a) => a.id === gateway.id).balance, 97);
    await record("00000000-0000-4000-8000-000000000013", "balance", 80, "2020-01-03");
    await record("00000000-0000-4000-8000-000000000014", "refund", 2, "2020-01-04");
    assert.equal((await report()).accounts.find((a) => a.id === gateway.id).balance, 82);
    await assert.rejects(() => query(`select public.admin_set_service_settings('${gateway.id}', 'EUR', null)`), /Gateway is measured in credits/);
    const other = data.accounts.find((a) => a.code === "supabase");
    await query(`select public.admin_record_service_entry('${other.id}', '00000000-0000-4000-8000-000000000016', 'topup', 1, '2020-01-01', '')`);
    await assert.rejects(() => query(`select public.admin_set_service_settings('${other.id}', 'EUR', null)`), /Currency cannot change/);
    await assert.rejects(() => record("00000000-0000-4000-8000-000000000015", "expense", -1, "2020-01-05"), /Invalid entry/);
    await db.exec("reset role; set role service_role");
    await query(`select public.record_telegram_gateway_observation('${"a".repeat(64)}', 0.01, 99.99, false)`);
    await query(`select public.record_telegram_gateway_observation('${"a".repeat(64)}', 0.01, 99.99, false)`);
    await db.exec("reset role; set role authenticated");
    data = await report();
    assert.equal(data.gateway.latest.remaining_credits, 99.99);
    assert.equal(data.gateway.observations_30d, 1);
    assert.equal(data.gateway.reported_cost_30d, 0.01);
  } finally { await db.close(); }
});
