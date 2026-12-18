const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
require.extensions[".ts"] = (module, filename) => {
  const source = fs.readFileSync(filename, "utf8");
  module._compile(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, filename);
};
const { gatewayObservation } = require("../supabase/functions/telegram-sms-hook/observation.ts");

test("Gateway observations retain only billing fields", () => {
  assert.deepEqual(gatewayObservation({ request_id: "request", request_cost: 0.01, remaining_balance: 99.99,
    phone_number: "+123456789", code: "1234", is_refunded: false }),
  { requestId: "request", cost: 0.01, remaining: 99.99, refunded: false });
  assert.deepEqual(gatewayObservation({ request_id: "free", request_cost: 0 }),
    { requestId: "free", cost: 0, remaining: null, refunded: false });
  assert.equal(gatewayObservation({ request_id: "x", request_cost: -1, remaining_balance: Infinity }), null);
  assert.equal(gatewayObservation({ request_cost: 1 }), null);
});

test("signed Telegram hook records billing without exposing credentials or blocking sign-in", async () => {
  const { createHmac, randomBytes } = require("node:crypto");
  const secretBytes = randomBytes(32);
  const secret = "v1,whsec_" + secretBytes.toString("base64");
  const env = {
    TELEGRAM_SMS_HOOK_SECRET: secret, TELEGRAM_GATEWAY_TOKEN: "test-token",
    SUPABASE_URL: "https://test.invalid", SUPABASE_SERVICE_ROLE_KEY: "test-service-key",
  };
  const old = { Deno: global.Deno, EdgeRuntime: global.EdgeRuntime, fetch: global.fetch };
  const pending = [], writes = [];
  let handler, failObservation = false;
  try {
    global.Deno = { env: { get: (key) => env[key] }, serve: (fn) => { handler = fn; } };
    global.EdgeRuntime = { waitUntil: (promise) => pending.push(promise) };
    global.fetch = async (url, options) => {
      if (url.endsWith("reserve_telegram_otp_send")) return Response.json(true);
      if (url.endsWith("sendVerificationMessage")) return Response.json({ ok: true, result: {
        request_id: "request-1", request_cost: 0.01, remaining_balance: 99.99,
        phone_number: "+998901234567", code: "123456",
      } });
      if (url.endsWith("record_telegram_gateway_observation")) {
        writes.push(JSON.parse(options.body));
        return new Response("{}", { status: failObservation ? 500 : 200 });
      }
      throw new Error("Unexpected network request");
    };
    require("../supabase/functions/telegram-sms-hook/index.ts");
    const invoke = async () => {
      const body = JSON.stringify({ user: { phone: "+998901234567" }, sms: { otp: "123456" } });
      const id = "test-id", timestamp = String(Math.floor(Date.now() / 1000));
      const signature = createHmac("sha256", secretBytes).update(`${id}.${timestamp}.${body}`).digest("base64");
      const response = await handler(new Request("https://test.invalid/hook", { method: "POST", body,
        headers: { "webhook-id": id, "webhook-timestamp": timestamp, "webhook-signature": `v1,${signature}` } }));
      await Promise.all(pending.splice(0));
      return response;
    };
    assert.equal((await invoke()).status, 200);
    assert.equal(writes.length, 1);
    assert.match(writes[0].p_hash, /^[a-f0-9]{64}$/);
    assert.deepEqual(Object.keys(writes[0]).sort(), ["p_cost", "p_hash", "p_refunded", "p_remaining"]);
    assert.equal(writes[0].p_remaining, 99.99);
    failObservation = true;
    assert.equal((await invoke()).status, 200);
  } finally {
    global.Deno = old.Deno; global.EdgeRuntime = old.EdgeRuntime; global.fetch = old.fetch;
  }
});
