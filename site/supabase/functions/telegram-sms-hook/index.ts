const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type, webhook-id, webhook-timestamp, webhook-signature",
  "Cache-Control": "no-store",
  "Content-Type": "application/json",
};

function jsonError(status: number, message: string) {
  return new Response(JSON.stringify({ error: { http_code: status, message } }), {
    status,
    headers: corsHeaders,
  });
}

function decodeBase64(value: string) {
  const binary = atob(value);
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

async function verifyHookSignature(request: Request, rawBody: string, secret: string) {
  const id = request.headers.get("webhook-id");
  const timestamp = request.headers.get("webhook-timestamp");
  const signatures = request.headers.get("webhook-signature");
  if (!id || !timestamp || !signatures || !/^\d+$/.test(timestamp)) return false;

  const timestampSeconds = Number(timestamp);
  if (!Number.isSafeInteger(timestampSeconds) || Math.abs(Date.now() / 1000 - timestampSeconds) > 300) return false;

  const encodedSecret = secret.replace(/^v1,whsec_/, "");
  let keyBytes: Uint8Array;
  try { keyBytes = decodeBase64(encodedSecret); } catch { return false; }
  const key = await crypto.subtle.importKey("raw", new Uint8Array(keyBytes).buffer as ArrayBuffer, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signedPayload = new TextEncoder().encode(`${id}.${timestamp}.${rawBody}`);
  const expectedBytes = new Uint8Array(await crypto.subtle.sign("HMAC", key, new Uint8Array(signedPayload).buffer as ArrayBuffer));
  let expected = "";
  for (const byte of expectedBytes) expected += String.fromCharCode(byte);
  expected = btoa(expected);

  return signatures.split(" ").some(signature => {
    const [version, supplied] = signature.split(",", 2);
    if (version !== "v1" || !supplied || supplied.length !== expected.length) return false;
    let difference = 0;
    for (let index = 0; index < expected.length; index++) difference |= expected.charCodeAt(index) ^ supplied.charCodeAt(index);
    return difference === 0;
  });
}

Deno.serve(async request => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method === "GET") {
    let ready = false;
    const url = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    if (url && anonKey && Deno.env.get("TELEGRAM_SMS_HOOK_SECRET") && Deno.env.get("TELEGRAM_GATEWAY_TOKEN")) {
      try {
        const response = await fetch(`${url}/auth/v1/settings`, {
          headers: { apikey: anonKey }, signal: AbortSignal.timeout(1500),
        });
        const settings = response.ok ? await response.json() : null;
        ready = settings?.external?.phone === true;
      } catch { /* Keep the Telegram option hidden when Auth is unavailable. */ }
    }
    return new Response(JSON.stringify({ ready }), { headers: corsHeaders });
  }
  if (request.method !== "POST") return jsonError(405, "Method not allowed.");

  const hookSecret = Deno.env.get("TELEGRAM_SMS_HOOK_SECRET");
  const gatewayToken = Deno.env.get("TELEGRAM_GATEWAY_TOKEN");
  if (!hookSecret || !gatewayToken) return jsonError(503, "Telegram verification is not configured.");

  const rawBody = await request.text();
  if (rawBody.length > 20_000) return jsonError(413, "Request too large.");
  if (!(await verifyHookSignature(request, rawBody, hookSecret))) return jsonError(401, "Invalid hook signature.");

  let event: { user?: { phone?: unknown }; sms?: { otp?: unknown } };
  try { event = JSON.parse(rawBody); } catch { return jsonError(400, "Invalid hook payload."); }

  const rawPhone = typeof event.user?.phone === "string" ? event.user.phone : "";
  const phone = /^\+?[1-9]\d{7,14}$/.test(rawPhone) ? "+" + rawPhone.replace(/^\+/, "") : "";
  const code = typeof event.sms?.otp === "string" ? event.sms.otp : "";
  if (!/^\+[1-9]\d{7,14}$/.test(phone) || !/^\d{4,8}$/.test(code)) {
    return jsonError(400, "Phone number or code has an invalid format.");
  }

  try {
    const response = await fetch("https://gatewayapi.telegram.org/sendVerificationMessage", {
      method: "POST",
      headers: { "Authorization": `Bearer ${gatewayToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ phone_number: phone, code, ttl: 300 }),
      signal: AbortSignal.timeout(3500),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || result?.ok !== true) return jsonError(502, "Telegram could not send the verification code.");
    return new Response("{}", { status: 200, headers: corsHeaders });
  } catch {
    return jsonError(502, "Telegram could not send the verification code.");
  }
});
declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Response | Promise<Response>): void;
};
