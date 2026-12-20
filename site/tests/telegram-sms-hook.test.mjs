import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";

const secretBytes = Buffer.from("test-hook-secret-for-local-tests");
const secret = "v1,whsec_" + secretBytes.toString("base64");
const values = {
  TELEGRAM_SMS_HOOK_SECRET: secret, TELEGRAM_GATEWAY_TOKEN: "local-test-token",
  SUPABASE_URL: "https://example.test", SUPABASE_ANON_KEY: "local-anon-key",
  SUPABASE_SERVICE_ROLE_KEY: "local-service-key",
};
let handler;
globalThis.Deno = { env: { get: key => values[key] }, serve: fn => { handler = fn; } };
await import("../supabase/functions/telegram-sms-hook/index.ts");

test("Telegram option stays hidden until Auth and both secrets are configured", async () => {
  const originalFetch = globalThis.fetch;
  const status = () => handler(new Request("https://example.test/hook"));
  try {
    globalThis.fetch = async () => Response.json({ external: { phone: false } });
    assert.deepEqual(await (await status()).json(), { ready: false });
    globalThis.fetch = async () => Response.json({ external: { phone: true } });
    assert.deepEqual(await (await status()).json(), { ready: true });
    delete values.TELEGRAM_GATEWAY_TOKEN;
    assert.deepEqual(await (await status()).json(), { ready: false });
    values.TELEGRAM_GATEWAY_TOKEN = "local-test-token";
    globalThis.fetch = async () => { throw new Error("unavailable"); };
    assert.deepEqual(await (await status()).json(), { ready: false });
  } finally {
    globalThis.fetch = originalFetch;
    values.TELEGRAM_GATEWAY_TOKEN = "local-test-token";
  }
});

function request(phone, otp = "123456", options = {}) {
  const body = JSON.stringify({ user: { phone }, sms: { otp } });
  const id = "test-hook-id";
  const timestamp = String(options.timestamp ?? Math.floor(Date.now() / 1000));
  const signature = createHmac("sha256", secretBytes).update(id + "." + timestamp + "." + body).digest("base64");
  return new Request("https://example.test/hook", { method: "POST", body, headers: {
    "webhook-id": id, "webhook-timestamp": timestamp,
    "webhook-signature": "v1," + (options.invalid ? "x".repeat(signature.length) : signature),
  } });
}

test("signed hook validates and normalizes E.164 before calling Gateway", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({url, options});
    return url.endsWith("/rpc/reserve_telegram_otp_send") ? Response.json(true) : Response.json({ok:true});
  };
  try {
    for (const phone of ["+998901234567", "998901234567"]) {
      assert.equal((await handler(request(phone))).status, 200);
      assert.deepEqual(JSON.parse(calls.at(-1).options.body), {phone_number:"+998901234567",code:"123456",ttl:300});
      assert.equal(calls.at(-1).url, "https://gatewayapi.telegram.org/sendVerificationMessage");
    }
    assert.equal((await handler(request("+998 90 123 4567"))).status, 400);
    assert.equal((await handler(request("+998901234567", "abc"))).status, 400);
    assert.equal((await handler(request("+998901234567", "123456", {invalid:true}))).status, 401);
    assert.equal((await handler(request("+998901234567", "123456", {timestamp:1}))).status, 401);
    assert.equal(calls.length, 4);
    assert.equal(calls[0].options.body, calls[2].options.body);
    assert.match(JSON.parse(calls[0].options.body).p_phone_hash, /^[0-9a-f]{64}$/);
    globalThis.fetch = async url => url.endsWith("/rpc/reserve_telegram_otp_send")
      ? Response.json(true) : Response.json({ok:false}, {status:500});
    assert.equal((await handler(request("+998901234567"))).status, 502);
    delete values.TELEGRAM_GATEWAY_TOKEN;
    assert.equal((await handler(request("+998901234567"))).status, 503);
  } finally {
    globalThis.fetch = originalFetch;
    values.TELEGRAM_GATEWAY_TOKEN = "local-test-token";
  }
});

test("limits each normalized number and fails closed when the counter is unavailable", async () => {
  const originalFetch = globalThis.fetch;
  const counts = new Map();
  let sends = 0;
  globalThis.fetch = async (url, options) => {
    if (url.endsWith("/rpc/reserve_telegram_otp_send")) {
      const hash = JSON.parse(options.body).p_phone_hash;
      const count = counts.get(hash) ?? 0;
      if (count >= 5) return Response.json(false);
      counts.set(hash, count + 1);
      return Response.json(true);
    }
    sends++;
    return Response.json({ok:true});
  };
  try {
    const results = await Promise.all(Array.from({length: 8}, (_, i) =>
      handler(request(i % 2 ? "998901234567" : "+998901234567"))));
    assert.equal(results.filter(r => r.status === 200).length, 5);
    assert.equal(results.filter(r => r.status === 429).length, 3);
    assert.equal(sends, 5);
    assert.equal((await handler(request("+998901234568"))).status, 200);
    globalThis.fetch = async () => Response.json({error:"unavailable"}, {status:500});
    assert.equal((await handler(request("+998901234569"))).status, 503);
    assert.equal(sends, 6);
  } finally { globalThis.fetch = originalFetch; }
});
