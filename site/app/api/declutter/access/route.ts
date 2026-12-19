import { createClient } from "@supabase/supabase-js";

// Per-instance upper bound for outgoing Auth lookups, including invalid tokens.
let windowStart = 0;
let requests = 0;

export async function POST(request: Request) {
  const admin = process.env.DECLUTTER_ADMIN_ID;
  const denied = () => new Response(null, { status: 404 });
  if (process.env.NEXT_PUBLIC_DECLUTTER !== "1" || !admin) return denied();
  const token = request.headers
    .get("authorization")
    ?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token || token.length > 8192) return denied();
  const now = Date.now();
  if (now - windowStart >= 60_000) {
    requests = 0;
    windowStart = now;
  }
  if (++requests > 60) return new Response(null, { status: 429 });
  try {
    const client = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        auth: { persistSession: false, autoRefreshToken: false },
      },
    );
    const {
      data: { user },
      error,
    } = await client.auth.getUser(token);
    if (error || user?.id !== admin || user.app_metadata.aga_moderator !== true)
      return denied();
    return new Response(null, { status: 204 });
  } catch {
    return denied();
  }
}
