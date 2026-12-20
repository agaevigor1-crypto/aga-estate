import { click } from "../../../market/payments";
import { flags, rpc } from "../../../market/server";
export async function POST(req: Request) {
  const service = process.env.CLICK_TEST_SERVICE_ID,
    key = process.env.CLICK_TEST_SECRET;
  if (!flags.wallet || !flags.click || !key || !service)
    return new Response(null, { status: 404 });
  const raw = await req.text();
  if (raw.length > 4096) return new Response(null, { status: 400 });
  return Response.json(
    await click(
      Object.fromEntries(new URLSearchParams(raw)),
      service,
      key,
      rpc,
    ),
  );
}
