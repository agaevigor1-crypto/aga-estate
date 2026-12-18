import { createHmac } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { normalizeTelegramPhone } from "../../../lib/telegram-phone";

const uuid = /^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i;

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return Response.json({ error: "Недопустимый источник запроса." }, { status: 403 });
  }

  let input: unknown;
  try {
    const raw = await request.text();
    if (raw.length > 8000) return Response.json({ error: "Анкета слишком длинная." }, { status: 413 });
    input = JSON.parse(raw);
  } catch {
    return Response.json({ error: "Проверьте анкету." }, { status: 400 });
  }
  const fields = input && typeof input === "object" ? input as Record<string, unknown> : {};
  function field(name: string) {
    const value = fields[name];
    return typeof value === "string" ? value.trim() : "";
  }

  const id = field("id");
  const kind = field("kind");
  const phone = normalizeTelegramPhone(field("phone"));
  const message = field("message");
  const deal = field("deal");
  const name = field("name");
  const district = field("district");
  const budget = field("budget");
  const rooms = field("rooms");
  const campaign = field("campaign");
  const propertyId = field("propertyId");
  const channel = field("source");
  if (!uuid.test(id) || !["selection", "suggestion", "complaint"].includes(kind)
    || !phone || fields.consent !== true || field("website")
    || (kind !== "selection" && !message) || message.length > 2000
    || name.length > 100 || district.length > 100 || budget.length > 100
    || rooms.length > 25 || campaign.length > 100 || (deal && !["buy", "rent"].includes(deal))
    || (propertyId && !uuid.test(propertyId))) {
    return Response.json({ error: "Проверьте номер телефона и обязательные поля." }, { status: 400 });
  }

  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!key || !url) {
    return Response.json({ error: "Приём обращений временно недоступен." }, { status: 503 });
  }
  const source = channel === "telegram" || channel === "instagram" ? channel : "site";
  const ip = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  const visitor = createHmac("sha256", key).update(ip || phone).digest("hex");
  const client = createClient(url, key, { auth: { persistSession: false } });
  const { data, error } = await client.rpc("crm_submit", {
    payload: { id, kind, phone, name, message, deal: deal || null,
      district, budget, rooms, propertyId: propertyId || null, source, campaign },
    visitor_bucket: visitor,
  });
  if (error) return Response.json({ error: "Не удалось сохранить обращение. Попробуйте ещё раз." }, { status: 503 });
  if (data === null) return Response.json({ error: "Слишком много обращений. Попробуйте позже." }, { status: 429 });
  return Response.json({ number: data }, { status: 201 });
}
