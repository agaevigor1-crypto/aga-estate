import { createClient } from "@supabase/supabase-js";

export async function GET(request: Request) {
  const path = new URL(request.url).searchParams.get("path") ?? "";
  if (!/^[\da-f-]{36}\/[\da-f-]{36}\/[\da-f-]{36}\.(jpg|png|webp)$/i.test(path)) {
    return new Response(null, { status: 404 });
  }
  const client = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const { data, error } = await client.storage.from("property-submission-photos").download(path);
  if (error || !data || !["image/jpeg", "image/png", "image/webp"].includes(data.type)) {
    return new Response(null, { status: 404 });
  }
  return new Response(data, {
    headers: {
      "Content-Type": data.type,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store",
    },
  });
}
