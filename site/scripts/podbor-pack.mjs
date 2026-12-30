// Запасная копия «Подбора квартир» для agaestate.uz/podbor.
// Репозиторий открытый, поэтому страница и база лежат в нём только зашифрованными.
//   node scripts/podbor-pack.mjs init <файл-для-пароля>       новый пароль и ключи (старый пароль перестаёт работать)
//   node scripts/podbor-pack.mjs pack <index.html> <data.json> [lm.json] обновить страницу и базу, пароль не нужен
import { webcrypto as wc } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";

const dir = new URL("../public/podbor/", import.meta.url);
const b64 = (bytes) => Buffer.from(bytes).toString("base64");
const rsa = { name: "RSA-OAEP", hash: "SHA-256" };
const once = (html, from, to) => {
  if (html.split(from).length !== 2) throw new Error("Страница изменилась, не найдено: " + from.slice(0, 60));
  return html.replace(from, () => to);
};

export function forSite(html, landmarks) {
  // The artifact now loads lm.json separately. Keep it inside the encrypted HTML,
  // never as a plaintext asset. Fail closed if the matching export is missing.
  const lmFetch = "await fetch('lm.json').then(r=>r.ok?r.json():0).catch(()=>0)";
  if (html.includes(lmFetch)) {
    if (!landmarks || typeof landmarks.m !== "object" || landmarks.m === null || !Array.isArray(landmarks.gone)) {
      throw new Error("Для новой версии подбора нужен lm.json");
    }
    const encoded = JSON.stringify(JSON.stringify(landmarks))
      .replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
    html = once(html, lmFetch, "JSON.parse(" + encoded + ")");
  }

  html = html.replace(/<meta name="claude:search"[^>]*>\n?/, "");
  html = once(html, "await fetch('data.json').then(r=>{if(!r.ok)throw 0;return r.json()}).catch(()=>null)", "window.__podbor||null");
  html = once(html, "Избранное пока сохранено только на этом устройстве. Когда появится связь с базой, оно перейдёт в ваш аккаунт само.",
    "Это запасная копия: избранное хранится только на этом устройстве, отдельно от страницы в Claude.");
  html = once(html, "say((ok?'':'Сразу не понял запрос. ')+miss+'Уточняю у Claude…');", "");
  html = once(html, "(ok?'Подбор сделан без Claude: он сейчас не ответил. ':'Claude сейчас не ответил. ')", "(ok?'':'Не понял запрос. ')");
  return once(html, "</head>", '<meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"></head>');
}

export async function init() {
  const abc = "abcdefghjkmnpqrstuvwxyz23456789";
  let password = "";
  while (password.length < 16) for (const x of wc.getRandomValues(new Uint8Array(32))) if (x < 248 && password.length < 16) password += abc[x % 31];
  const pair = await wc.subtle.generateKey({ ...rsa, modulusLength: 3072, publicExponent: new Uint8Array([1, 0, 1]) }, true, ["encrypt", "decrypt"]);
  const salt = wc.getRandomValues(new Uint8Array(16)), iv = wc.getRandomValues(new Uint8Array(12)), iterations = 600000;
  const base = await wc.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  const wrap = await wc.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const secret = await wc.subtle.encrypt({ name: "AES-GCM", iv }, wrap, await wc.subtle.exportKey("pkcs8", pair.privateKey));
  return { password: password.match(/.{4}/g).join("-"),
    keys: { iterations, salt: b64(salt), iv: b64(iv), secret: b64(secret), pub: b64(await wc.subtle.exportKey("spki", pair.publicKey)) } };
}

export async function pack(html, data, keys, landmarks) {
  const body = gzipSync(JSON.stringify({ html: forSite(html, landmarks), data: JSON.parse(data) }), { level: 9 });
  const pub = await wc.subtle.importKey("spki", Buffer.from(keys.pub, "base64"), rsa, false, ["encrypt"]);
  const raw = wc.getRandomValues(new Uint8Array(32)), iv = wc.getRandomValues(new Uint8Array(12));
  const key = await wc.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt"]);
  // 384 байта ключа, 12 байт iv, дальше сами данные
  return Buffer.concat([Buffer.from(await wc.subtle.encrypt(rsa, pub, raw)), iv, Buffer.from(await wc.subtle.encrypt({ name: "AES-GCM", iv }, key, body))]);
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const [, , command, a, b, c] = process.argv;
  if (command === "init" && a) {
    const { password, keys } = await init();
    await writeFile(new URL("keys.json", dir), JSON.stringify(keys) + "\n");
    await writeFile(a, password + "\n", { mode: 0o600 });
    console.log("Ключи созданы. Теперь выполните pack.");
  } else if (command === "pack" && a && b) {
    const keys = JSON.parse(await readFile(new URL("keys.json", dir), "utf8"));
    const out = await pack(await readFile(a, "utf8"), await readFile(b, "utf8"), keys, c ? JSON.parse(await readFile(c, "utf8")) : undefined);
    await writeFile(new URL("pack.bin", dir), out);
    console.log("Готово, КБ:", Math.round(out.length / 1024));
  } else { console.error("init <файл-для-пароля> | pack <index.html> <data.json>"); process.exit(1); }
}
