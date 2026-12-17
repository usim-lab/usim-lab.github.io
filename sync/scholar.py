#!/usr/bin/env python3
"""Google Scholar profile numbers for the website, through SerpApi's Google Scholar Author API.

  python3 sync/scholar.py [--max-age HOURS] [--force]

- Reads the key from the SERPAPI_KEY environment variable (GitHub Actions secret). No key → nothing happens.
- One refresh = 2–3 SerpApi searches (100 articles per search) and at most once per --max-age hours.
  The workflow uses --max-age 70 (every 3 days) → about 30 of the free plan's 250 searches a month.
  The account check before it is free, and identical requests within an hour come from SerpApi's cache for free.
- Writes data/scholar.js (window.NEEL_SCHOLAR): profile totals (citations, h-index, i10-index, per year)
  and each site paper's Google Scholar citation count, matched by title.
- On any error the previous data/scholar.js is kept as it is.
"""
import argparse, datetime as dt, difflib, html, json, os, re, sys, unicodedata, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "scholar.js")
CONTENT = os.path.join(ROOT, "data", "content.js")
AUTHOR_ID = "g5Ic06oAAAAJ"  # Uk Sim (심욱, 沈旭) — https://scholar.google.com/citations?user=g5Ic06oAAAAJ
MAX_PAGES = 5
KEY = (os.environ.get("SERPAPI_KEY") or os.environ.get("SERPAPI_API_KEY") or "").strip()


def log(*a):
    print(*a, flush=True)


def hide(s):
    return str(s).replace(KEY, "***") if KEY else str(s)


def get(url, params):
    q = urllib.parse.urlencode({**params, "api_key": KEY})
    req = urllib.request.Request(url + "?" + q, headers={"User-Agent": "neel-lab-website/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        try:
            body = json.load(e)
        except Exception:
            body = {}
        raise RuntimeError("HTTP %s %s" % (e.code, hide(body.get("error") or "")))
    except Exception as e:
        raise RuntimeError(hide(e))


def squash(s):
    s = html.unescape(re.sub(r"<[^>]+>", "", str(s or "")))
    return re.sub(r"[^a-z0-9가-힣]", "", unicodedata.normalize("NFKD", s).lower())


def load_js(path, var):
    try:
        s = open(path, encoding="utf-8").read()
        return json.loads(s[s.index("=") + 1:].strip().rstrip(";"))
    except Exception:
        return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--max-age", type=float, default=70, help="skip if data/scholar.js is younger than this (hours)")
    ap.add_argument("--force", action="store_true")
    a = ap.parse_args()
    if not KEY:
        log("Google Scholar: no SERPAPI_KEY — skipped (data/scholar.js unchanged)")
        return 0
    old = load_js(OUT, "NEEL_SCHOLAR")
    now = dt.datetime.now(dt.timezone.utc)
    if old and old.get("updated") and not a.force:
        age = (now - dt.datetime.fromisoformat(old["updated"].replace("Z", "+00:00"))).total_seconds() / 3600
        if age < a.max_age:
            # no search is spent: only the (free) account check, so a broken or missing key shows up in the log early
            try:
                acct = get("https://serpapi.com/account.json", {})
                note = "key OK, %s of %s searches left this month" % (acct.get("total_searches_left", acct.get("plan_searches_left")), acct.get("searches_per_month"))
            except Exception as e:
                note = "key check failed: %s" % e
            log("Google Scholar: fresh (%.1f h old, next refresh after %.0f h) — skipped · SerpApi %s" % (age, a.max_age, note))
            return 0
    try:
        acct = get("https://serpapi.com/account.json", {})
    except Exception as e:
        log("Google Scholar: SerpApi account check failed (%s) — kept the previous data" % e)
        return 0
    left = acct.get("total_searches_left", acct.get("plan_searches_left"))
    log("SerpApi: %s, %s of %s searches left this month" % (acct.get("plan_name"), left, acct.get("searches_per_month")))
    if left is not None and left < 4:
        log("Google Scholar: fewer than 4 searches left — skipped until the monthly reset")
        return 0

    arts, prof, used = [], None, 0
    for page in range(MAX_PAGES):
        try:
            r = get("https://serpapi.com/search.json", {"engine": "google_scholar_author", "author_id": AUTHOR_ID, "hl": "en",
                                                        "num": "100", "start": str(page * 100)})
        except Exception as e:
            log("Google Scholar: request failed (%s) — kept the previous data" % e)
            return 0
        used += 1
        if r.get("error"):
            if arts and "hasn't returned any results" in r["error"]:
                break
            log("Google Scholar: SerpApi error: %s — kept the previous data" % hide(r["error"]))
            return 0
        if prof is None:
            prof = r
        got = r.get("articles") or []
        arts += got
        if len(got) < 100 or not (r.get("serpapi_pagination") or {}).get("next"):
            break
    if not prof or not arts:
        log("Google Scholar: empty profile response — kept the previous data")
        return 0

    # profile totals: cited_by.table = [{"citations": {"all": n, "since_2021": n}}, {"h_index": {...}}, {"i10_index": {...}}]
    tab, since_year = {}, None
    for row in (prof.get("cited_by") or {}).get("table") or []:
        for k, v in row.items():
            if isinstance(v, dict):
                tab[k] = v
                for kk in v:
                    m = re.match(r"since_(\d{4})", kk)
                    if m:
                        since_year = int(m.group(1))
    sk = "since_%s" % since_year if since_year else None
    def tv(k, which):
        return (tab.get(k) or {}).get(which) if which else None
    years = sorted([[int(g["year"]), int(g.get("citations") or 0)] for g in (prof.get("cited_by") or {}).get("graph") or [] if g.get("year")])

    # match profile articles to the site's papers by title
    site = (load_js(CONTENT, "NEEL_DATA") or {}).get("publications", {}).get("items") or []
    cand = [(p["num"], squash(p.get("title"))[:160], int(str(p.get("year") or "0")[:4] or 0)) for p in site if len(squash(p.get("title"))) >= 12]
    papers, other = {}, []
    for art in arts:
        k = squash(art.get("title"))[:160]
        if len(k) < 12:
            continue
        ay = int(art.get("year") or 0) if str(art.get("year") or "").isdigit() else 0
        best, br = None, 0.0
        for num, t, y in cand:
            sm = difflib.SequenceMatcher(None, k, t)
            if sm.real_quick_ratio() < 0.8 or sm.quick_ratio() < 0.8:
                continue
            r = sm.ratio()
            if r > br:
                best, br = (num, y), r
        cb = art.get("cited_by") or {}
        n = cb.get("value") or 0
        ok = best and (br >= 0.9 or (br >= 0.8 and (not ay or not best[1] or abs(ay - best[1]) <= 1)))
        if not ok:
            other.append((n, art.get("year") or "", art.get("title") or ""))
            continue
        num = str(best[0])
        e = papers.get(num)
        link = cb.get("link") or art.get("link") or ""
        if e is None or n > e["c"]:
            papers[num] = {"c": n, "u": link}
            if e is not None:
                papers[num]["dup"] = (e.get("dup") or 1) + 1
        else:
            e["dup"] = (e.get("dup") or 1) + 1

    out = {
        "_note": "Built by sync/scholar.py from the Google Scholar profile through SerpApi. Do not edit by hand.",
        "updated": now.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "author_id": AUTHOR_ID,
        "profile": "https://scholar.google.com/citations?user=%s&hl=en" % AUTHOR_ID,
        "total": tv("citations", "all"), "since": tv("citations", sk), "since_year": since_year,
        "h": tv("h_index", "all"), "h_since": tv("h_index", sk), "i10": tv("i10_index", "all"), "i10_since": tv("i10_index", sk),
        "years": years,
        "n_articles": len(arts), "n_matched": len(papers),
        "papers": dict(sorted(papers.items(), key=lambda kv: int(kv[0]))),
    }
    if not out["total"]:
        log("Google Scholar: no citation total in the response — kept the previous data")
        return 0
    with open(OUT, "w", encoding="utf-8") as f:
        f.write("window.NEEL_SCHOLAR = " + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n")
    log("Google Scholar: %s citations · h-index %s · i10 %s · %d profile articles, %d matched to site papers (%d searches)"
        % (out["total"], out["h"], out["i10"], len(arts), len(papers), used))
    missing = [p["num"] for p in site if str(p["num"]) not in papers]
    log("   site papers without a Scholar match: %d %s" % (len(missing), missing))
    other.sort(reverse=True)
    log("   profile items not on the site list: %d (top: %s)" % (len(other), "; ".join("%s× %s %s" % (n, y, t[:60]) for n, y, t in other[:8])))
    return 0


if __name__ == "__main__":
    sys.exit(main())
