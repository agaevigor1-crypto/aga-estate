import { getDeveloperPromotions } from "../../lib/developer-promotions";

export async function GET() {
  return Response.json(await getDeveloperPromotions());
}
