import { createClient } from "@supabase/supabase-js";
import { identity, sameNumber, cleanFeatures } from "../../lib/cadastre";
import { resolveLocation } from "../../lib/location";
import { readPropertyLocation } from "../../lib/property-location";

// Use the caller's JWT throughout. Existing property RLS remains in effect.
export async function POST(request: Request) {
  const reject = (status = 400) => new Response(null, { status });
  const auth = request.headers.get("authorization") || "";
  if (!/^Bearer \S+$/.test(auth) || auth.length > 8192) return reject(403);
  try {
    const body = await request.text();
    if (body.length > 2000) return reject();
    const {
      id,
      number,
      official,
      source,
      address,
      remove,
      confirmed,
      expected,
    } = JSON.parse(body);
    if (
      typeof id !== "string" ||
      !/^([a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12})$/i.test(id)
    )
      return reject();
    const db = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        global: { headers: { Authorization: auth } },
        auth: { persistSession: false, autoRefreshToken: false },
      },
    );
    const {
      data: { user },
      error,
    } = await db.auth.getUser(auth.slice(7));
    if (error || user?.app_metadata?.aga_moderator !== true) return reject(403);
    const { data: row, error: read } = await db
      .from("properties")
      .select(
        "id,district,address,category,area,floor,rooms,total_floors,features",
      )
      .eq("id", id)
      .single();
    if (read || !row || identity(row) !== expected || address !== row.address)
      return reject(409);
    const features = cleanFeatures(row.features ?? {});
    if (remove !== true) {
      if (
        !address?.trim() ||
        !resolveLocation(row.district || "") ||
        confirmed !== true ||
        !["registry", "extract"].includes(source) ||
        !sameNumber(number, official)
      )
        return reject();
      const { data: submission, error: lookup } = await db
        .from("property_submissions")
        .select("payload")
        .eq("published_property_id", id)
        .eq("status", "published")
        .maybeSingle();
      if (lookup) return reject(409);
      const supplied = submission?.payload?.cadastral_number;
      if (supplied && !sameNumber(supplied, official)) return reject(409);
      const point = readPropertyLocation(submission?.payload?.location);
      if (point && !("location" in features)) features.location = point;
      features.cadastre_review = {
        source,
        identity: identity({ ...row, features }),
        at: new Date().toISOString(),
      };
    }
    let update = db.from("properties").update({ features }).eq("id", id);
    for (const [key, value] of Object.entries(row)) {
      if (key === "id") continue;
      update =
        value === null
          ? update.is(key, null)
          : update.eq(key, key === "features" ? JSON.stringify(value) : value);
    }
    const { error: write, data } = await update.select("id").single();
    if (write || !data) return reject(409);
    return new Response(null, { status: 204 });
  } catch {
    return reject();
  }
}
