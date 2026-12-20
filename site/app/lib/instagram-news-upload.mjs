import { newsCaption } from "./instagram-news-content.mjs";
const base = "https://api.upload-post.com";
const headers = key => {
  if (!key) throw new Error("Не настроен ключ Upload-Post.");
  return { Authorization: "Apikey " + key };
};

export async function verifyInstagramTarget(key, fetcher = fetch) {
  const response = await fetcher(base + "/api/uploadposts/users", {
    headers: headers(key), cache: "no-store", signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error("Не удалось проверить профиль Upload-Post.");
  const data = await response.json();
  const profile = data.profiles?.find(item => item.username === "default" && !item.blocked);
  const instagram = profile?.social_accounts?.instagram;
  if (!instagram || typeof instagram !== "object" || instagram.handle?.replace(/^@/, "").toLowerCase() !== "a.g.a_estate" ||
      instagram.reauth_required) throw new Error("Профиль default не подключён к @a.g.a_estate.");
}

export async function sendInstagramUpload({ key, id, requestId, photos, caption, sourceUrl }, fetcher = fetch) {
  const response = await fetcher(base + "/api/upload_photos", {
    method: "POST", headers: { ...headers(key), "Content-Type": "application/json", "Idempotency-Key": requestId },
    body: JSON.stringify({ user: "default", platform: ["instagram"], photos,
      instagram_description: newsCaption(id, caption, sourceUrl), async_upload: true, request_id: requestId, external_id: id }),
    signal: AbortSignal.timeout(25000), cache: "no-store",
  });
  return { ok: response.ok, status: response.status, result: await response.json() };
}
