import { flags, identity, rpc, same } from "../../market/server";
const denied = () => new Response(null, { status: 403 });
const writeAdmin = [
  "configure",
  "plan",
  "grant",
  "code",
  "bonus",
  "refund",
  "pin",
  "done",
];
export async function POST(req: Request) {
  try {
    if (!flags.ads && !flags.wallet && !flags.leaders) return denied();
    const raw = await req.text();
    if (raw.length > 6000) return denied();
    const { op, args = {} } = JSON.parse(raw);
    if (op === "tick" || op === "refresh") {
      if (
        !process.env.MARKET_CRON_SECRET ||
        !same(
          req.headers.get("authorization") || "",
          "Bearer " + process.env.MARKET_CRON_SECRET,
        )
      )
        return denied();
      if (op === "tick" ? !flags.ads : !flags.leaders) return denied();
      return Response.json(await rpc(op));
    }
    const user = await identity(req);
    if (!user) return denied();
    if (
      ![
        "wallet",
        "admin",
        "buy",
        "redeem",
        "order",
        "simulate",
        ...writeAdmin,
      ].includes(op)
    )
      return denied();
    if ((op === "admin" || writeAdmin.includes(op)) && !user.admin)
      return denied();
    if (
      [
        "buy",
        "wallet",
        "order",
        "redeem",
        "refund",
        "code",
        "bonus",
        "simulate",
      ].includes(op) &&
      !flags.wallet
    )
      return denied();
    if (["grant", "buy", "pin", "done", "plan"].includes(op) && !flags.ads)
      return denied();
    if (op === "buy" && !flags.paid) return denied();
    if (
      op === "order" &&
      !(args.provider === "click"
        ? flags.click
        : args.provider === "payme" && flags.payme)
    )
      return denied();
    if (op === "simulate") {
      // Local checkout uses a reserved transaction namespace and sandbox balances only.
      const order = await rpc("lookup", {
        provider: args.provider,
        order: args.id,
        currency: "UZS",
      });
      if (
        order.owner_id !== user.id ||
        !order.sandbox ||
        !(order.provider === "click" ? flags.click : flags.payme)
      )
        return denied();
      const data = {
        order: order.id,
        amount: order.amount,
        provider: order.provider,
        currency: "UZS",
        external: "demo-" + order.id,
      };
      await rpc("prepare", data);
      const tx = await rpc("settle", data);
      if (tx.state !== "paid") return denied();
      return Response.json({ ok: true });
    }
    const result = await rpc(op, args, user.id);
    return Response.json(
      { result, flags, uid: user.id },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    const code =
      e instanceof Error &&
      [
        "already_active",
        "insufficient",
        "invalid_config",
        "invalid_code",
        "redeemed",
        "disabled",
        "not_owner",
      ].includes(e.message)
        ? e.message
        : "invalid";
    return Response.json({ code }, { status: 400 });
  }
}
export async function GET(req: Request) {
  if (!flags.ads && !flags.wallet && !flags.leaders) return denied();
  try {
    return (await identity(req))?.admin
      ? new Response(null, { status: 204 })
      : denied();
  } catch {
    return denied();
  }
}
