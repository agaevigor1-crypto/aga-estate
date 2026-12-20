import test from "node:test";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { payme, click } from "../app/market/payments.ts";
import { arrange } from "../app/market/layout-feed.ts";
test("Payme credentials, tiyin conversion and invalid fraction", async () => {
  const key = randomUUID(),
    order = randomUUID();
  let count = 0;
  const run = (amount, auth = key) =>
    payme(
      new Request("https://example.invalid", {
        method: "POST",
        headers: {
          authorization:
            "Basic " + Buffer.from("Paycom:" + auth).toString("base64"),
        },
        body: JSON.stringify({
          id: 1,
          method: "CheckPerformTransaction",
          params: { amount, account: { order_id: order } },
        }),
      }),
      key,
      async (op, data) => {
        count++;
        assert.equal(op, "check");
        assert.deepEqual(data, {
          provider: "payme",
          order,
          amount: 10000,
          currency: "UZS",
        });
        return { state: "pending" };
      },
    );
  assert.equal((await run(1000000, "bad")).error.code, -32504);
  assert.equal((await run(1000001)).error.code, -31001);
  assert.equal((await run(1000000)).result.allow, true);
  assert.equal(count, 1);
});
test("Click signed prepare, tampered amount and complete", async () => {
  const key = randomUUID(),
    order = randomUUID(),
    p = {
      service_id: "123",
      click_trans_id: "234",
      merchant_trans_id: order,
      amount: "1000.00",
      action: "0",
      sign_time: "2026-12-20 15:30:00",
      error: "0",
    };
  const sign = () =>
    createHash("md5")
      .update(
        "234123" +
          key +
          order +
          (p.merchant_prepare_id || "") +
          p.amount +
          p.action +
          p.sign_time,
      )
      .digest("hex");
  let ops = [];
  const run = (x) =>
    click(x, "123", key, async (op) => {
      ops.push(op);
      return {
        prepare_id: 18,
        external_id: "234",
        state: op === "settle" ? "paid" : "prepared",
      };
    });
  p.sign_string = sign();
  assert.equal((await run({ ...p, amount: "2000" })).error, -1);
  assert.equal((await run(p)).merchant_prepare_id, 18);
  p.merchant_prepare_id = "18";
  p.action = "1";
  p.sign_string = sign();
  assert.equal((await run(p)).merchant_confirm_id, 18);
  assert.deepEqual(ops, ["prepare", "lookup", "settle"]);
});
test("filters, stale scores, competing slots and duplicate IDs", () => {
  const items = ["a", "b", "c", "b"].map((id) => ({ id, price: 20 }));
  const feed = {
    top: 5,
    every: 2,
    leaders: [
      { property_id: "a", price: 20 },
      { property_id: "b", price: 25 },
    ],
    ads: ["a", "b", "d", "b"].map((property_id) => ({
      property_id,
      plan: "TOP",
    })),
  };
  const r = arrange(items, feed);
  assert.deepEqual(
    r.rows.map((x) => x.id),
    ["b", "c"],
  );
  assert.deepEqual([...r.ads.keys()], ["b"]);
  assert.equal(r.leaders.length, 1);
});
