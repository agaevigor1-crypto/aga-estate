import { cronAuthorized, runInstagramNews } from "../../../lib/instagram-news";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  if (!cronAuthorized(request)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  try {
    return Response.json({ ok: true, ...await runInstagramNews() });
  } catch {
    return Response.json({ error: "Не удалось обработать новости." }, { status: 503 });
  }
}
