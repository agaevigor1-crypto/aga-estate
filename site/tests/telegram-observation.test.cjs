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
