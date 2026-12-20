import { payme } from "../../../market/payments";
import { flags, rpc } from "../../../market/server";
export async function POST(req: Request) {
  const key = process.env.PAYME_TEST_KEY;
  if (!flags.wallet || !flags.payme || !key)
    return new Response(null, { status: 404 });
  return Response.json(await payme(req, key, rpc));
}
