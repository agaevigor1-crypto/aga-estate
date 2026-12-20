import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Feed } from "./layout-feed";
import { timingSafeEqual } from "node:crypto";
export const flags = {
  leaders: process.env.DEAL_LEADERS_ENABLED === "true",
  ads: process.env.PROMOTION_ENABLED === "true",
  wallet:
    process.env.VERCEL_ENV !== "production" &&
    process.env.WALLET_ENABLED === "true" &&
    process.env.MARKET_SANDBOX === "true",
  paid:
    process.env.VERCEL_ENV !== "production" &&
    process.env.PAID_PROMOTION_ENABLED === "true" &&
    process.env.MARKET_SANDBOX === "true" &&
    process.env.WALLET_ENABLED === "true",
  payme: process.env.PAYME_ENABLED === "true",
  click: process.env.CLICK_ENABLED === "true",
};
export function same(a: string, b: string) {
  const x = Buffer.from(a),
    y = Buffer.from(b);
  return !!a && x.length === y.length && timingSafeEqual(x, y);
}
export function db() {
  return createClient(
    process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
export async function rpc(
  op: string,
  args: Record<string, unknown> = {},
  actor: string | null = null,
) {
  const { data, error } = await db().rpc("aga_market_rpc", { op, actor, args });
  if (error) throw Error(error.message);
  return data;
}
export async function feed(): Promise<Feed | null> {
  if (!flags.ads && !flags.leaders) return null;
  try {
    const f = await rpc("feed", { paid: flags.paid });
    return {
      ...f,
      leaders: flags.leaders ? f.leaders : [],
      ads: flags.ads ? f.ads : [],
    };
  } catch {
    return null;
  }
}
export async function identity(req: Request) {
  const token = req.headers.get("authorization")?.match(/^Bearer (\S+)$/)?.[1];
  if (!token || token.length > 8192) return null;
  const {
    data: { user },
    error,
  } = await db().auth.getUser(token);
  if (error || !user) return null;
  return {
    id: user.id,
    admin:
      user.id === process.env.MARKET_ADMIN_ID &&
      user.app_metadata?.aga_moderator === true,
  };
}
