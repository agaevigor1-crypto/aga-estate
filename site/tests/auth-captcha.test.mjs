import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { captchaOptions } from "../app/lib/auth-captcha.ts";
const ticket = { token: "fixture-token", scope: "login:1", issuedAt: 1000 };
test("disabled flag preserves old request (even no token)", () => {
  assert.deepEqual(captchaOptions(false, null, "login:1", 1000), {});
});
test("enabled flag fails closed if token missing, expired, stale scope or time invalid", () => {
  for (const [candidate, scope, now] of [[null, "login:1", 1000], [ticket, "login:2", 1000], [ticket, "login:1", 296000], [ticket, "login:1", 999], [{ ...ticket, token: "" }, "login:1", 1001]]) {
    assert.equal(captchaOptions(true, candidate, scope, now), null);
  }
});
test("fresh token appears exactly in auth options", () => {
  assert.deepEqual(captchaOptions(true, ticket, "login:1", 1001), { captchaToken: "fixture-token" });
});
test("all six auth calls are accounted for and options preserved", () => {
  const paths = ["account/AccountClient.tsx","account/TelegramAuth.tsx","admin/page.tsx"];
  const calls = paths.flatMap(path => Array.from(readFileSync(new URL("../app/" + path, import.meta.url), "utf8").matchAll(/\.auth\.(signUp|signInWithPassword|signInWithOtp|resetPasswordForEmail)\(([^;]+);/g), match => match));
  assert.equal(calls.length,6);
  for (const call of calls) assert.match(call[2], /captchaToken: captchaOpts\.captchaToken/);
  const telegram = readFileSync(new URL("../app/account/TelegramAuth.tsx", import.meta.url),"utf8");
  assert.match(telegram,/shouldCreateUser: true, channel: "sms", captchaToken: captchaOpts\.captchaToken/);
  assert.match(telegram,/verifyOtp\(\{ phone, token: code, type: "sms" \}\)/);
});

import vm from "node:vm";
import ts from "typescript";
import * as jsx from "react/jsx-runtime";
import * as policy from "../app/lib/auth-captcha.ts";
const { outputText } = ts.transpileModule(readFileSync(new URL("../app/components/AuthCaptcha.tsx", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2020 },
});
function fakeHook(enabled, lang = "RU") {
  const exports = {};
  vm.runInNewContext(outputText, {
    exports,
    process: { env: { NEXT_PUBLIC_AUTH_CAPTCHA_ENABLED: String(enabled), NEXT_PUBLIC_TURNSTILE_SITE_KEY: "1x00000000000000000000AA" } },
    require(name) {
      if (name === "react/jsx-runtime") return jsx;
      if (name === "react") return { useCallback: fn => fn, useEffect: () => {}, useRef: val => ({ current: val }), useState: val => [val, () => {}] };
      if (name === "./SiteLanguage") return { useSiteLanguage: () => ({ language: lang }) };
      if (name === "../lib/auth-captcha") return policy;
      if (name === "../lib/site-language") return {};
      throw new Error("Unexpected import: " + name);
    },
  });
  return exports.useAuthCaptcha(true, "auth");
}
test("disabled hook never mounts widget and does not require a ticket", () => {
  const hook = fakeHook(false);
  assert.equal(hook.widget, null);
  assert.equal(hook.blocked, false);
  assert.deepEqual(hook.take(), {});
});
test("enabled hook synchronously consumes single-use ticket and reset clears it (all UI languages)", () => {
  for (const lang of ["RU", "UZ", "EN"]) {
    const hook = fakeHook(true, lang);
    assert.ok(hook.widget);
    assert.equal(hook.blocked, true);
    assert.equal(hook.take(), null);
    hook.widget.props.onToken(hook.widget.props.scope, "test-token");
    assert.deepEqual(hook.take(), { captchaToken: "test-token" });
    assert.equal(hook.take(), null);
    hook.widget.props.onToken(hook.widget.props.scope, "test-token-two");
    hook.reset();
    assert.equal(hook.take(), null);
  }
});
test("widget adapts to narrow form, expires and unmounts without network (synthetic layout)", async () => {
  for (const [width, lang, expectedSize, locale] of [[232,"UZ","compact","auto"],[390,"RU","flexible","ru"],[1200,"EN","flexible","en"]]) {
    const exports = {}, calls = [], effects = [], refs = [];
    const widgetAPI = {
      render(host, opts) { calls.push({ width: host.getBoundingClientRect().width, opts }); return "fixture-widget"; },
      remove(id) { calls.push({ removed: id }); },
    };
    vm.runInNewContext(outputText, {
      exports,
      process: { env: { NEXT_PUBLIC_AUTH_CAPTCHA_ENABLED: "true", NEXT_PUBLIC_TURNSTILE_SITE_KEY: "1x00000000000000000000AA" } },
      window: { turnstile: widgetAPI },
      require(name) {
        if (name === "react/jsx-runtime") return jsx;
        if (name === "react") return {
          useCallback: fn => fn,
          useRef: val => { const ref = { current: val }; refs.push(ref); return ref; },
          useState: val => [val, () => {}],
          useEffect: fn => effects.push(fn),
        };
        if (name === "./SiteLanguage") return { useSiteLanguage: () => ({ language: lang }) };
        if (name === "../lib/auth-captcha") return policy;
        if (name === "../lib/site-language") return { siteText: (_lang, ru) => ru };
        throw new Error("Unexpected import: " + name);
      },
    });
    const hook = exports.useAuthCaptcha(true, "auth");
    hook.widget.type(hook.widget.props);
    refs.at(-1).current = { getBoundingClientRect: () => ({ width }) };
    const cleanup = effects[0]();
    await Promise.resolve();
    assert.equal(calls[0].opts.size, expectedSize);
    assert.equal(calls[0].opts.language, locale);
    assert.equal(calls[0].opts.appearance, "interaction-only");
    calls[0].opts.callback("fixture-token");
    calls[0].opts["expired-callback"]();
    assert.equal(hook.take(), null);
    calls[0].opts.callback("fixture-token2");
    cleanup();
    assert.deepEqual(calls.at(-1), { removed: "fixture-widget" });
    assert.equal(hook.take(), null);
    calls[0].opts.callback("stale-after-unmount");
    assert.equal(hook.take(), null);
  }
});
