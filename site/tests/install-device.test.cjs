const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const ts = require("typescript");

const source = fs.readFileSync(path.join(__dirname, "../app/lib/install-device.ts"), "utf8");
const mod = { exports: {} };
new Function("exports", "module", ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText)(mod.exports, mod);
const { installDevice } = mod.exports;

const ios = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15";
const android = (extra) => `Mozilla/5.0 (Linux; Android 15; SM-S921B${extra}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36`;

test("each guest gets the instruction for their own device", () => {
  assert.equal(installDevice(`${ios} Version/26.0 Mobile/15E148 Safari/604.1`, 5), "iphone");
  assert.equal(installDevice(`${ios} Mobile/15E148`, 5), "iphone-inside-app");
  assert.equal(installDevice(mac, 5), "iphone");
  assert.equal(installDevice(mac, 0), "computer");
  assert.equal(installDevice(android(""), 5), "android");
  assert.equal(installDevice(android("; wv"), 5), "android-inside-app");
});
