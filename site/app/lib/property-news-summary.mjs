/** Keeps only a short announcement. The full text stays with the publisher. */
export function cleanSummary(value, title, limit = 280) {
  const text = String(value ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  const plain = line => line.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  if (text.length < 40 || plain(title).startsWith(plain(text)) || plain(text) === plain(title)) return "";
  if (text.length <= limit) return text;
  const cut = text.slice(0, limit);
  const sentence = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  return sentence >= 80 ? cut.slice(0, sentence + 1) : cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s,;:—–-]+$/, "") + "…";
}

export function readPageSummary(html, title, decode = value => value) {
  for (const name of ["og:description", "description"]) {
    for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
      if (!new RegExp(`(?:property|name)=["']${name}["']`, "i").test(tag)) continue;
      const content = tag.match(/content="([^"]*)"/i)?.[1] ?? tag.match(/content='([^']*)'/i)?.[1];
      const summary = cleanSummary(decode(content ?? ""), title);
      if (summary) return summary;
    }
  }
  return "";
}
