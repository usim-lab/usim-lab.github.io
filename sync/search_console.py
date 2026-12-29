#!/usr/bin/env python3
"""
Search words that bring people to the site → data/search.js (home page, "유입 키워드").

Google, Naver and Bing no longer tell a website which words were searched, so the only source for Google
searches is Google Search Console. This script reads it with a read-only service account:

  1. https://search.google.com/search-console → add the property https://usim-lab.github.io/ and verify it
  2. Google Cloud console → enable "Google Search Console API" → create a service account → JSON key
  3. Search Console → Settings → Users → add the service account's e-mail (Restricted is enough)
  4. GitHub repository → Settings → Secrets → GSC_SERVICE_ACCOUNT = the whole JSON

Without the secret nothing happens and data/search.js stays as it is. Only the standard library and the
openssl command are used. The page is public, so only words about the lab are written.

  python3 sync/search_console.py --max-age 20
"""
import argparse
import base64
import datetime as dt
import json
import os
import re
import subprocess
import sys
import tempfile
import time
import urllib.parse
import urllib.request

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
OUT = os.path.join(ROOT, "data", "search.js")
SITE = os.environ.get("GSC_SITE", "https://usim-lab.github.io/")
API = os.environ.get("GSC_API", "https://www.googleapis.com/webmasters/v3")
SCOPE = "https://www.googleapis.com/auth/webmasters.readonly"
HEAD = "/* search words from Google Search Console · sync/search_console.py (empty until GSC_SERVICE_ACCOUNT is set) */\n"
# same rule as ABOUT_LAB / PERSONAL in deploy/stats-worker/src/index.js
ABOUT_LAB = re.compile(r"심욱|uk\s*sim|usim|neel|닐|성균관|성대|skku|saint|켄텍|kentech|나노|nano|수소|hydrogen|암모니아|ammonia|질산|nitrate|촉매|catal|수전해|electroly"
                       r"|전기화학|electrochem|배터리|전지|batter|반도체|semiconduct|신소재|재료|material|에너지|energy|연구실|대학원|\blab\b", re.I)
PERSONAL = re.compile(r"@|\d{3,}[-\s]?\d{3,}")


def b64(b):
    return base64.urlsafe_b64encode(b).rstrip(b"=")


def token(acc):
    now = int(time.time())
    uri = acc.get("token_uri", "https://oauth2.googleapis.com/token")
    msg = b64(b'{"alg":"RS256","typ":"JWT"}') + b"." + b64(json.dumps(
        {"iss": acc["client_email"], "scope": SCOPE, "aud": uri, "iat": now, "exp": now + 600}).encode())
    fd, path = tempfile.mkstemp()  # 0600, removed right after signing
    try:
        with os.fdopen(fd, "w") as f:
            f.write(acc["private_key"])
        sig = subprocess.run(["openssl", "dgst", "-sha256", "-sign", path], input=msg, capture_output=True, check=True).stdout
    finally:
        os.unlink(path)
    body = urllib.parse.urlencode({"grant_type": "urn:ietf:params:oauth:grant-type:jwt-bearer", "assertion": (msg + b"." + b64(sig)).decode()}).encode()
    return json.load(urllib.request.urlopen(uri, body, timeout=30))["access_token"]


def clean(q):
    q = re.sub(r"\s+", " ", re.sub(r"[<>\"'`\\]", " ", str(q))).strip().lower()
    return q if 2 <= len(q) <= 40 and ABOUT_LAB.search(q) and not PERSONAL.search(q) else ""


def load():
    try:
        s = open(OUT, encoding="utf-8").read()
        return json.loads(s[s.index("=") + 1:].strip().rstrip(";")) or {}
    except (OSError, ValueError):
        return {}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--max-age", type=float, default=20, help="hours; newer data is kept")
    a = ap.parse_args()
    raw = os.environ.get("GSC_SERVICE_ACCOUNT", "").strip()
    if not raw:
        print("search words: GSC_SERVICE_ACCOUNT is not set — skipped")
        return 0
    old, now = load(), dt.datetime.now(dt.timezone.utc)
    if old.get("updated") and (now - dt.datetime.fromisoformat(old["updated"])).total_seconds() < a.max_age * 3600:
        print("search words: fresh — skipped")
        return 0
    end = now.date()
    start = end - dt.timedelta(days=480)  # Search Console keeps 16 months
    try:
        req = urllib.request.Request(
            "%s/sites/%s/searchAnalytics/query" % (API, urllib.parse.quote(SITE, safe="")),
            json.dumps({"startDate": str(start), "endDate": str(end), "dimensions": ["query"], "rowLimit": 250}).encode(),
            {"Authorization": "Bearer " + token(json.loads(raw)), "Content-Type": "application/json"})
        rows = json.load(urllib.request.urlopen(req, timeout=60)).get("rows", [])
    except Exception as e:  # the log is public: type and HTTP status only
        print("search words: failed, keeping the last data (%s %s)" % (type(e).__name__, getattr(e, "code", "")))
        return 0
    words = {}
    for r in rows:
        w, n = clean(r["keys"][0]), int(r.get("clicks") or 0)
        if w and n:  # words that really brought someone here
            words[w] = words.get(w, 0) + n
    top = sorted(words.items(), key=lambda x: (-x[1], x[0]))[:20]
    doc = {"updated": now.isoformat(timespec="seconds"), "from": str(start), "to": str(end), "q": [list(x) for x in top]}
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(HEAD + "window.NEEL_SEARCH = " + json.dumps(doc, ensure_ascii=False) + ";\n")
    print("search words: %d of %d kept" % (len(top), len(rows)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
