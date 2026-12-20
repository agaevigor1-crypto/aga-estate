import { createHmac } from "node:crypto";
import { flags, identity, rpc } from "../../../market/server";
export async function POST(req: Request) {
  const reject = () => new Response(null, { status: 204 });
  const secret = process.env.MARKET_EVENT_SECRET;
  const ua = req.headers.get("user-agent") || "";
  const ip =
    req.headers.get("x-vercel-forwarded-for") ||
    (!process.env.VERCEL ? "local" : "");
  if (
    !flags.ads ||
    !secret ||
    !ip ||
    !ua ||
    /bot|crawler|spider|headless/i.test(ua) ||
    req.headers.get("sec-fetch-site") !== "same-origin"
  )
    return reject();
  try {
    const raw = await req.text();
    if (raw.length > 250) return reject();
    const { property, kind, plan } = JSON.parse(raw);
    const user = await identity(req);
    const visitor = createHmac("sha256", secret)
      .update(
        [
          new Date().toISOString().slice(0, 10),
          user?.id || ip,
          user ? "" : ua,
        ].join("|"),
      )
      .digest("hex");
    await rpc(
      "event",
      { property, kind, plan, paid: flags.paid, visitor },
      user?.id,
    );
  } catch {}
  return reject();
}
