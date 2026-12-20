import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
test("market lifecycle in isolated PostgreSQL", async () => {
  const db = new PGlite();
  const sql = async (q, a = []) => (await db.query(q, a)).rows;
  const u = randomUUID(),
    v = randomUUID(),
    id = randomUUID(),
    order = randomUUID(),
    request = randomUUID();
  const call = async (op, args = {}, actor = u) =>
    (
      await sql("select public.aga_market_rpc($1,$2,$3) r", [
        op,
        actor,
        JSON.stringify(args),
      ])
    )[0].r;
  try {
    await db.exec(`create role anon;create role authenticated;create role service_role;
 create table properties(id uuid primary key default gen_random_uuid(),title text,price numeric,area numeric default 50,rooms int default 2,floor int default 3,total_floors int default 5,district text default 'Юнусабадский',category text default 'apartment',condition text default 'хорошее',deal_type text default 'sale',address text,currency text default 'USD',status text default 'published',is_published boolean default true,created_at timestamptz default now(),published_at timestamptz default now());
 create table property_submissions(owner_id uuid,published_property_id uuid,status text);
 create table property_favorites(property_id uuid);`);
    await db.exec(
      await readFile(
        new URL(
          "../supabase/migrations/202612200101_market.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    await db.exec("set role authenticated");
    await assert.rejects(call("admin"), /permission denied/);
    await assert.rejects(
      sql("select * from aga_market.wallet_ledger"),
      /permission denied/,
    );
    await db.exec("reset role;set role service_role");
    await call("feed");
    await db.exec("reset role");
    await sql(
      "insert into properties(id,title,price) values ($1,'home',50000)",
      [id],
    );
    await sql("insert into property_submissions values($1,$2,'published')", [
      u,
      id,
    ]);
    await sql("update properties set price=40000 where id=$1", [id]);
    await db.exec(
      "insert into properties(title,price) select i::text,50000 from generate_series(1,4)i;insert into properties(title,price) values('1',50000);insert into properties(title,price,status) values('sold',20000,'sold');insert into properties(title,price,district) values('other',30000,'other')",
    );
    await call("refresh");
    assert.equal((await call("feed")).leaders.length, 0);
    await db.exec("insert into properties(title,price) values('5',200000)");
    const { settings } = await call("admin");
    await call("configure", { ...settings, enabled: true });
    const [leader] = (await call("feed")).leaders;
    assert.equal(leader.median, 1000);
    assert.equal(leader.peers, 5);
    assert.equal(leader.drop_pct, 20);
    const info = {
      provider: "payme",
      amount: 10000,
      currency: "UZS",
      order,
      external: "txn",
    };
    await call("order", { ...info, request: order });
    await assert.rejects(
      call("prepare", { ...info, amount: 100 }),
      /amount_mismatch/,
    );
    await call("prepare", info);
    await call("prepare", info);
    await call("settle", info);
    await call("settle", info);
    assert.equal((await call("wallet")).balance.cash, 10000);
    assert.equal((await call("wallet", {}, v)).balance, null);
    await call("code", {
      code: "AGATEST",
      remaining: 3,
      bonus: 500,
      expires_at: "2099-01-01",
    });
    await call("redeem", { code: "AGATEST" });
    await assert.rejects(call("redeem", { code: "AGATEST" }));
    await call("plan", {
      code: "AUTO_BUMP",
      price: 1500,
      days: 2,
      cap: 2,
      hours: 1,
      slots: 1,
      enabled: true,
    });
    const buy = { plan: "AUTO_BUMP", price: 1500, request, ids: [id] };
    await assert.rejects(
      call("buy", { ...buy, ids: [randomUUID()] }),
      /not_owner/,
    );
    await call("buy", buy);
    await call("buy", buy);
    await call("tick");
    await assert.rejects(call("refund", { id: order }), /insufficient/);
    assert.equal((await call("wallet")).balance.cash, 9000);
    assert.equal((await call("wallet")).balance.bonus, 0);
    assert.equal((await call("feed", { paid: true })).ads.length, 1);
    await call(
      "event",
      { visitor: "organic", kind: "impression", property: id },
      null,
    );
    assert.equal(
      (await sql("select impressions from aga_market.listing_promotions"))[0]
        .impressions,
      0,
    );
    for (const visitor of ["a", "a", "b"])
      await call(
        "event",
        {
          visitor,
          plan: "AUTO_BUMP",
          paid: true,
          kind: "impression",
          property: id,
        },
        null,
      );
    assert.equal((await call("feed", { paid: true })).ads.length, 0);
    const more = { ...info, provider: "click", order: randomUUID() };
    await call("order", { ...more, request: more.order });
    await call("prepare", more);
    await call("settle", more);
    await call("refund", { id: more.order });
    await call("cancel", more);
    assert.equal((await call("wallet")).balance.cash, 9000);
    const reconcile = await readFile(
      new URL("../supabase/market_reconcile.sql", import.meta.url),
      "utf8",
    );
    await db.exec(
      reconcile.slice(
        reconcile.indexOf("create temporary"),
        reconcile.indexOf("\\copy"),
      ),
    );
    const audit = reconcile.slice(
      reconcile.indexOf("with actual"),
      reconcile.indexOf("rollback;"),
    );
    assert.equal((await sql(audit)).length, 2);
    await db.exec(
      "insert into provider_rows select t.provider,t.order_id,t.external_id,o.amount,o.currency,o.state from aga_market.payment_transactions t join aga_market.payment_orders o on o.id=t.order_id",
    );
    assert.equal((await sql(audit)).length, 0);
    await db.exec(
      await readFile(
        new URL(
          "../supabase/rollback/202612200101_market.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
  } catch (e) {
    console.error(e.message, e.where, e.position);
    throw Error(e.message);
  } finally {
    await db.close();
  }
});
