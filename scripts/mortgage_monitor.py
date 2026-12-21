"""Read-only daily observations. Only an administrator can change the calculator."""
import datetime
import hashlib
import json
import os
import re
import subprocess
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import build_opener, HTTPRedirectHandler, Request

BANKS = {"www.ofb.uz", "hamkorbank.uz", "www.ipotekabank.uz",
         "www.infinbank.com", "ru.ipakyulibank.uz"}
TITLE = "AGA-040 · Проверка ипотечных условий"


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def read(url, headers=None):
    if not headers:
        # Bank URLs come from the exact host allowlist. Do not follow redirects.
        try:
            return subprocess.check_output(
                ["curl", "-q", "-fsS", "--max-filesize", "4000000", "--max-time", "15",
                 "--retry", "1", "--proto", "=https", "--", url],
                env={k: v for k, v in os.environ.items() if k.upper() in ("PATH", "HTTPS_PROXY", "NO_PROXY", "ALL_PROXY", "SSL_CERT_FILE", "CURL_CA_BUNDLE")}, text=True)
        except subprocess.CalledProcessError as error:
            raise OSError("Source unavailable") from error
    req = Request(url, headers=headers or {})
    with build_opener(NoRedirect).open(req, timeout=25) as response:
        data = response.read(4_000_001)
        if len(data) > 4_000_000:
            raise ValueError("Oversize response")
        return data.decode("utf-8")


def sources():
    code = Path("site/app/mortgage/programs.ts").read_text()
    urls = set(re.findall(r'source: "(https://[^"]+)"', code))
    base, key = os.getenv("SUPABASE_URL"), os.getenv("SUPABASE_ANON_KEY")
    if base and key:
        if not re.fullmatch(r"https://[a-z0-9-]+\.supabase\.co", base):
            raise ValueError("Invalid database host")
        rows = json.loads(read(base + "/rest/v1/mortgage_settings?id=eq.1&select=settings",
                               {"apikey": key}))
        for row in rows:
            urls.update(p["source"] for p in row["settings"]["programs"]
                        if p.get("source") and not p.get("archived"))
    return sorted(u for u in urls if urlsplit(u).netloc in BANKS and
                  re.fullmatch(r"https://[a-z.]+/[a-zA-Z0-9_./-]+", u))[:25]


class Terms(HTMLParser):
    def __init__(self):
        super().__init__()
        self.skip = set()
        self.parts = []

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style", "nav", "footer", "header", "noscript"):
            self.skip.add(tag)

    def handle_endtag(self, tag):
        self.skip.discard(tag)

    def handle_data(self, data):
        if not self.skip:
            self.parts.append(data)


def snapshot(page):
    parser = Terms()
    parser.feed(page)
    text = " ".join(" ".join(parser.parts).lower().split())
    rates = sorted(set(re.findall(r"\b\d{1,3}(?:[.,]\d{1,3})?\s?%", text)))
    if not rates or len(text) < 200:
        raise ValueError("No terms")
    return {"digest": hashlib.sha256(text.encode()).hexdigest(), "rates": rates[:40]}


def scan(fetch, previous):
    state, notices = {}, []
    for url in sources():
        old = previous.get(url, {})
        try:
            entry = snapshot(fetch(url))
        except (ValueError, OSError):
            entry = {**old, "unavailable": True}
        state[url] = entry
        if old != entry:
            before = ", ".join(old.get("rates", [])) or "—"
            after = ", ".join(entry.get("rates", [])) or "—"
            status = "Недоступен" if entry.get("unavailable") else "Сверить условия"
            notices.append(f"- {status} {url} · {before} → {after}")
    return state, notices


def gh(*args):
    return subprocess.check_output(["gh", *args], text=True)


def main():
    notify = "--notify" in sys.argv
    issue, previous = None, {}
    if notify:
        items = json.loads(gh("issue", "list", "--state", "all", "--search", "AGA-040 in:title",
                              "--json", "number,title,body,author,state"))
        issue = next((i for i in items if i["title"] == TITLE and
                      i["author"]["login"] in ("app/github-actions", "github-actions[bot]")), None)
        if issue:
            previous = json.loads(issue["body"].split("```json\n")[1].split("\n```")[0])
    state, notices = scan(read, previous)
    if not state:
        raise RuntimeError("No bank sources")
    date = datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="minutes")
    note = date + "\nПроценты страницы могут включать другие продукты. Сверьте условия вручную в /account/mortgage.\n" + "\n".join(notices)
    print(note)
    if notify:
        body = date + "\nПоследняя проверка AGA-040. История в комментариях.\n```json\n" + json.dumps(state) + "\n```"
        owner = os.environ["GITHUB_REPOSITORY_OWNER"]
        if not issue:
            ref = gh("issue", "create", "--title", TITLE, "--body", body, "--assignee", owner).strip()
        else:
            ref = str(issue["number"])
            if notices and issue["state"] == "CLOSED":
                gh("issue", "reopen", ref)
        if notices:
            gh("issue", "comment", ref, "--body", "@" + owner + " " + note)
        if issue:
            gh("issue", "edit", ref, "--body", body)
    if any(v.get("unavailable") for v in state.values()):
        raise RuntimeError("Incomplete bank check")


if __name__ == "__main__":
    main()
