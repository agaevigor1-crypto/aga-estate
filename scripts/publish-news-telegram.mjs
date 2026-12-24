import { existsSync, readFileSync, writeFileSync, renameSync, appendFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const channel = "@orient_luxury_uz";
const site = "https://www.agaestate.uz";
const statePath = ".news-state.json";
// Published during setup. The public Telegram preview can lag behind delivery.
const initialPublishedIds = ["news-b5de002e5dea53a8"];

export function selectNews(items, now, sent) {
  const cutoff = now.getTime() - 48 * 60 * 60 * 1000;
  return items.filter(item => {
    if (!/^news-[a-f0-9]{16}$/.test(item.id) || sent.has(item.id)) return false;
    if (!item.title || !item.source?.url || !/^https:\/\//.test(item.source.url)) return false;
    if (/^https:\/\/t\.me\/(?:s\/)?orient_luxury_uz(?:\/|$)/i.test(item.source.url)) return false;
    const timestamp = Date.parse(item.publishedAt ?? (item.date + "T00:00:00+05:00"));
    return Number.isFinite(timestamp) && timestamp >= cutoff && timestamp <= now.getTime();
  }).sort((a, b) => (a.publishedAt ?? a.date).localeCompare(b.publishedAt ?? b.date));
}

export function messageFor(item) {
  return [
    item.title,
    item.summary?.slice(0, 700),
    "Источник: " + item.source.name + "\n" + item.source.url,
    "Читать на сайте: " + site + "/news/" + item.id,
  ].filter(Boolean).join("\n\n");
}

function saveState(sent) {
  writeFileSync(statePath + ".tmp", JSON.stringify([...sent]));
  renameSync(statePath + ".tmp", statePath);
}

async function main() {
  const candidates = [...new Set([
    process.env.TELEGRAM_BOT_TOKEN, process.env.AGA_ESTATE_PUBLISHER_BOT_TOKEN,
    process.env.TELEGRAM_TOKEN, process.env.TG_BOT_TOKEN, process.env.BOT_TOKEN,
  ].map(value => value?.trim()).filter(value => value && /^\d+:[A-Za-z0-9_-]+$/.test(value)))];
  let token;
  for (const candidate of candidates) {
    try {
      const base = "https://api.telegram.org/bot" + candidate + "/";
      const me = await (await fetch(base + "getMe", { signal: AbortSignal.timeout(15000) })).json();
      if (!me.ok || !me.result?.id) continue;
      const response = await fetch(base + "getChatMember", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: channel, user_id: me.result.id }),
        signal: AbortSignal.timeout(15000),
      });
      const member = await response.json();
      if (member.ok && (member.result.status === "creator" ||
          (member.result.status === "administrator" && member.result.can_post_messages))) {
        token = candidate;
        break;
      }
    } catch {
      // Never log a URL containing a bot token.
    }
  }
  console.log("Configured Telegram credential candidates: " + candidates.length);
  if (!token) {
    console.log("::warning::No configured bot secret has permission to post to the target channel. No messages sent.");
    return;
  }
  const sent = new Set([
    ...initialPublishedIds,
    ...(existsSync(statePath) ? JSON.parse(readFileSync(statePath, "utf8")) : []),
  ]);
  // Recover messages sent before a previous run could save its state.
  const preview = await fetch("https://t.me/s/orient_luxury_uz", { signal: AbortSignal.timeout(20000) });
  if (!preview.ok) throw new Error("Channel preview unavailable; refusing to risk duplicate posts");
  const html = await preview.text();
  if (!html.includes("tgme_widget_message") && !html.includes("tgme_channel_info")) {
    throw new Error("Unexpected channel preview; refusing to risk duplicate posts");
  }
  for (const match of html.matchAll(/news-[a-f0-9]{16}/g)) sent.add(match[0]);
  saveState(sent);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, "state_ready=true\n");
  const response = await fetch(site + "/api/property-news", { signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw new Error("Website news feed unavailable");
  const items = await response.json();
  if (!Array.isArray(items)) throw new Error("Unexpected website news response");
  const selected = selectNews(items, new Date(), sent).slice(0, 3);
  for (const item of selected) {
    let result;
    try {
      const res = await fetch("https://api.telegram.org/bot" + token + "/sendMessage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: channel, text: messageFor(item), link_preview_options: { is_disabled: true } }),
        signal: AbortSignal.timeout(20000),
      });
      result = await res.json();
      if (!res.ok || !result.ok) throw new Error("Telegram rejected the message (" + res.status + ")");
    } catch {
      throw new Error("Telegram delivery failed or was not confirmed. Next run will check the channel before retrying.");
    }
    sent.add(item.id);
    saveState(sent);
    console.log("Published " + item.id);
    await new Promise(resolve => setTimeout(resolve, 1100));
  }
  console.log("Published " + selected.length + " new stories.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
