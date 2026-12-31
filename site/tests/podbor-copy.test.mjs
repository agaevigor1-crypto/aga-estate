import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { webcrypto as wc } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { init, pack, forSite } from "../scripts/podbor-pack.mjs";

const page = `<head><meta name="claude:search" content="x">
</head><script>const raw=await fetch('data.json').then(r=>{if(!r.ok)throw 0;return r.json()}).catch(()=>null);
'Избранное пока сохранено только на этом устройстве. Когда появится связь с базой, оно перейдёт в ваш аккаунт само.'
say((ok?'':'Сразу не понял запрос. ')+miss+'Уточняю у Claude…');
(ok?'Подбор сделан без Claude: он сейчас не ответил. ':'Claude сейчас не ответил. ')</script>`;
const un = (s) => Buffer.from(s, "base64");
const unlock = async (keys, password) => {
  const base = await wc.subtle.importKey("raw", new TextEncoder().encode(password.replace(/-/g, "")), "PBKDF2", false, ["deriveKey"]);
  const key = await wc.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: un(keys.salt), iterations: keys.iterations }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  return wc.subtle.importKey("pkcs8", await wc.subtle.decrypt({ name: "AES-GCM", iv: un(keys.iv) }, key, un(keys.secret)), { name: "RSA-OAEP", hash: "SHA-256" }, false, ["decrypt"]);
};

test("копия открывается только верным паролем", async () => {
  const { password, keys } = await init();
  const out = await pack(page, '[[1,"секретный заголовок"]]', keys);
  assert.ok(!out.includes("секретный"));
  assert.ok(!JSON.stringify(keys).includes(password));
  await assert.rejects(unlock(keys, "aaaa-aaaa-aaaa-aaaa"));
  const raw = await wc.subtle.decrypt({ name: "RSA-OAEP" }, await unlock(keys, password), out.subarray(0, 384));
  const key = await wc.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);
  const body = JSON.parse(gunzipSync(Buffer.from(await wc.subtle.decrypt({ name: "AES-GCM", iv: out.subarray(384, 396) }, key, out.subarray(396)))).toString());
  assert.deepEqual(body.data, [[1, "секретный заголовок"]]);
  assert.match(body.html, /window\.__podbor/);
});

test("в открытом репозитории нет незашифрованной базы", async () => {
  const dir = new URL("../public/podbor/", import.meta.url);
  const bin = await readFile(new URL("pack.bin", dir));
  assert.ok(!bin.includes("olx.uz") && !bin.includes("Юнусабад"));
  assert.deepEqual(Object.keys(JSON.parse(await readFile(new URL("keys.json", dir), "utf8"))).sort(), ["iterations", "iv", "pub", "salt", "secret"]);
});

test("новая версия встраивает lm.json только внутрь зашифрованной страницы", () => {
  const source = page.replace("</script>", "const LMK=await fetch('lm.json').then(r=>r.ok?r.json():0).catch(()=>0)||{m:{},gone:[]};</script>");
  assert.throws(() => forSite(source), /lm\.json/);
  const lm = { m: { x: "Ориентир </script>" }, gone: ["removed"] };
  const result = forSite(source, lm);
  assert.doesNotMatch(result, /fetch\('lm\.json'\)/);
  const encoded = result.match(/const LMK=JSON\.parse\(("(?:[^"\\]|\\.)*")\)\|\|/);
  assert.ok(encoded);
  assert.deepEqual(JSON.parse(JSON.parse(encoded[1])), lm);
  assert.equal(result.split("</script>").length, 2);
});
