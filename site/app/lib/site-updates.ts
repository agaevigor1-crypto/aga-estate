export type Pull = { number: number; title: string; html_url: string; merged_at: string | null; merge_commit_sha: string | null;
  head: { ref: string }; user: { login: string } | null };
export type JournalRow = { key: string; at: string; source: "bot" | "site" | "channel"; kind: string; author: string; title: string; note: string; url?: string };

/** Кто сделал обновление, видно по имени ветки: так договорено в AGENTS.md. */
export function authorOf(ref: string, login = ""): string {
  if (ref.startsWith("claude/")) return "Claude";
  if (ref.startsWith("codex/")) return "Codex (GPT)";
  return login || "не подписано";
}

export function siteUpdates(pulls: Pull[], failed: Record<string, boolean | undefined> = {}): JournalRow[] {
  return pulls.filter((pull) => pull.merged_at).map((pull) => {
    const broken = failed[pull.merge_commit_sha ?? ""];
    return { key: `site:${pull.number}`, at: pull.merged_at!, source: "site" as const, kind: broken ? "crash" : "update",
      author: authorOf(pull.head.ref, pull.user?.login), title: pull.title, url: pull.html_url,
      note: broken === undefined ? "" : broken ? "Сборка не прошла: это обновление на сайт не вышло" : "Сборка прошла" };
  });
}
