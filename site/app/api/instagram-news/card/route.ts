import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { readNewsDraft, validCardSignature } from "../../../lib/instagram-news";
import { InstagramNewsCard } from "../../../lib/instagram-news-card";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const id = query.get("id") ?? "";
  const slide = Number(query.get("slide"));
  if (!/^news-[a-f0-9]{16}$/.test(id) || ![1, 2].includes(slide) ||
      !validCardSignature(id, slide, query.get("sig") ?? "")) {
    return new Response("Not found", { status: 404 });
  }
  try {
    const draft = await readNewsDraft(id);
    if (!draft) return new Response("Not found", { status: 404 });
    const font = await readFile(path.join(process.cwd(), "app/lib/Geist-Regular.ttf"));
    return new ImageResponse(InstagramNewsCard({ draft, slide }), {
      width: 1080, height: 1350,
      fonts: [{ name: "Geist", data: new Uint8Array(font).buffer, weight: 400 }],
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return new Response("Card unavailable", { status: 503 });
  }
}
