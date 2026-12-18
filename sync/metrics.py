#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
NEEL Lab website · 저널 지표 · 논문 심사 · 분야 순위
=====================================================
  • data/metrics.js        ← 화면이 읽는 데이터 (window.NEEL_METRICS)
      - papers   : 논문 번호 → 저널 키(ISSN-L). 논문 DOI 로 OpenAlex 에서 저널을 찾음
      - journals : 저널 이름·ISSN·출판사·OpenAlex 2년 평균 피인용(IF 와 같은 방식의 공개 지표)
      - reviews  : 교수님 ORCID 공개 논문 심사 기록 (건수·연도·저널)
      - rankless : rankless.org 의 분야별 순위 (OpenAlex 기반, "그 분야 논문이 인용한 횟수" 로 전 세계 연구자 중 상위 몇 %)
  • sync/journal_map.json  ← DOI → 저널 (한 번 찾은 논문은 다시 묻지 않음)
  • data/jcr.js            ← JCR Impact Factor·분야 순위 (Clarivate). 이 스크립트는 값을 바꾸지 않고,
                              새 저널이 생기면 빈 칸만 추가합니다. 값은 sync/jcr_import.py(JCR 내보내기 파일) 또는 손으로 채웁니다.

JCR Impact Factor 는 Clarivate 의 유료 데이터라 무료 API 가 없고, 출판사 저널 페이지도 자동 접근을 막습니다.
그래서 JIF 는 1년에 한 번(6월 JCR 발표 뒤) data/jcr.js 를 갱신하는 방식이고, 그 한 곳만 고치면 모든 논문에 반영됩니다.
7월 이후에도 data/jcr.js 가 작년 JCR 이면 --check-jcr 가 "stale" 을 알려 줍니다 (Actions 가 이슈로 알림).

사용법:
  python3 sync/metrics.py                 # 새 논문의 저널 찾기 + (70시간 지났으면) 지표·심사·순위 갱신
  python3 sync/metrics.py --max-age 0     # 지금 바로 전부 갱신
  python3 sync/metrics.py --check-jcr     # JCR 갱신이 필요한지 확인만 (stale/ok 출력)
실패해도 기존 데이터는 지우지 않습니다. 표준 라이브러리만 씁니다.
"""
import argparse
import datetime as dt
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONTENT = os.path.join(ROOT, "data", "content.json")
OUT_JS = os.path.join(ROOT, "data", "metrics.js")
JCR_JS = os.path.join(ROOT, "data", "jcr.js")
JMAP = os.path.join(ROOT, "sync", "journal_map.json")
UA = "Mozilla/5.0 (compatible; lab-website-metrics/1.0; +https://usim-lab.github.io)"
OA = "https://api.openalex.org"
OA_KEY = os.environ.get("OPENALEX_API_KEY", "").strip()
ORCID_ID = os.environ.get("NEEL_ORCID", "0000-0001-7767-495X")      # 심욱 교수님 ORCID (pub.orcid.org 공개 기록)
RANKLESS_SLUG = os.environ.get("NEEL_RANKLESS", "uk-sim")           # https://www.rankless.org/authors/uk-sim
NOW = dt.datetime.now(dt.timezone.utc)


def log(*a):
    print(*a, flush=True)


def http(url, accept="application/json", timeout=60, tries=3):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": accept})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code in (404, 410):
                return None
            if e.code in (429, 500, 502, 503, 504) and i < tries - 1:
                time.sleep(5 * (i + 1))
                continue
            log("   ! HTTP %s %s" % (e.code, url.split("?")[0]))
            return None
        except Exception as e:  # network hiccup
            if i < tries - 1:
                time.sleep(3 * (i + 1))
                continue
            log("   ! %s %s" % (type(e).__name__, url.split("?")[0]))
            return None


def jget(url, **kw):
    b = http(url, **kw)
    try:
        return json.loads(b) if b else None
    except ValueError:
        return None


def oa(path, params):
    if OA_KEY:
        params = dict(params, api_key=OA_KEY)
    return jget("%s/%s?%s" % (OA, path, urllib.parse.urlencode(params, safe=":|,/")))


def clean_doi(d):
    d = urllib.parse.unquote(str(d or "")).strip()
    return re.sub(r"^https?://(dx\.)?doi\.org/", "", d, flags=re.I).strip().lower()


def name_key(s):
    """journal name → letters/digits only, without a trailing year/volume ("Chemical Engineering Journal 2022")."""
    s = re.sub(r"<[^>]+>", " ", str(s or "")).lower().replace("&amp;", "&").replace("&", " and ")
    s = re.sub(r"\b(19|20)\d\d\b.*$", "", s)
    s = re.sub(r"^the\s+", "", s)
    return re.sub(r"[^a-z0-9]", "", s)


def short(oid):
    return (oid or "").rstrip("/").split("/")[-1]


# --------------------------------------------------------------------------
# JS data files (window.X = {...};) — read/write the JSON inside
# --------------------------------------------------------------------------
def read_js(path, default=None):
    """the JSON object after "window.X =" (comments above it may contain braces). A file that exists but
    does not parse raises ValueError — callers must not overwrite it (it may hold hand-typed values)."""
    try:
        t = open(path, encoding="utf-8").read()
    except OSError:
        return default
    m = re.search(r"window\.\w+\s*=\s*", t)
    if not m:
        raise ValueError("%s: no 'window.X =' line" % os.path.relpath(path, ROOT))
    try:
        return json.loads(t[m.end():t.rindex("}") + 1])
    except ValueError as e:
        raise ValueError("%s does not parse as JSON (%s) — fix the file; it was left unchanged" % (os.path.relpath(path, ROOT), e))


def write_js(path, var, obj, header):
    body = json.dumps(obj, ensure_ascii=False, indent=1)
    new = "%s\nwindow.%s = %s;\n" % (header, var, body)
    try:
        if open(path, encoding="utf-8").read() == new:
            return False
    except OSError:
        pass
    with open(path, "w", encoding="utf-8") as f:
        f.write(new)
    return True


JCR_HEADER = """/* ================================================================
   NEEL Lab website · 저널 Impact Factor (Clarivate JCR) — 직접 편집 가능
   ----------------------------------------------------------------
   논문 목록의 "IF 50.7 · JCR 2025 · Electrochemistry 1/46 · 상위 1.1%" 는 여기 값에서 나옵니다.
   한 저널의 값을 고치면 그 저널의 모든 논문에 바로 반영됩니다 (구글 사이트를 고칠 필요 없음).
   - y    : JCR 연도 (2026년 6월 발표 = 2025)
   - jif  : Journal Impact Factor          - jif5 : 5년 JIF (있으면)
   - cat  : JCR 분야 (가장 순위가 높은 분야) - rank : 그 분야 순위 "1/46"
   - pct  : JIF Percentile (JCR 값, 있으면) — 없으면 rank 로 계산 (상위 % = (순위-0.5)/전체)
   - q    : 사분위 Q1~Q4 (없으면 rank 로 계산)
   - src  : 값의 출처·확인 날짜            - hist : 이전 연도 JIF {"2024": 36.3, ...}
   새 JCR 이 나오면: JCR 에서 내보낸 파일로 python3 sync/jcr_import.py 파일들...  (sync/jcr_import.py 설명 참고)
   새 논문의 저널은 sync/metrics.py 가 빈 칸으로 자동 추가합니다. 키는 ISSN-L 입니다. JSON 문법을 지켜 주세요.
   ================================================================ */"""


# --------------------------------------------------------------------------
# 1) each paper's journal (DOI → OpenAlex source)
# --------------------------------------------------------------------------
def load_jmap():
    try:
        d = json.load(open(JMAP, encoding="utf-8"))
    except (OSError, ValueError):
        d = {}
    d.setdefault("dois", {})
    d.setdefault("names", {})
    d.setdefault("sources", {})
    return d


def save_jmap(d):
    d["_about"] = ("DOI → journal (OpenAlex source) for the NEEL paper list, kept by sync/metrics.py. "
                   "dois: doi → source id ('' = not in OpenAlex). names: journal name key → source id "
                   "(papers without a DOI). sources: id → name, ISSN-L, ISSNs, publisher. "
                   "Edit by hand if a journal is wrong; set lock true to keep an entry as is.")
    doc = {"_about": d["_about"], "dois": dict(sorted(d["dois"].items())), "names": dict(sorted(d["names"].items())),
           "sources": dict(sorted(d["sources"].items()))}
    new = json.dumps(doc, ensure_ascii=False, indent=1) + "\n"
    try:
        if open(JMAP, encoding="utf-8").read() == new:
            return
    except OSError:
        pass
    with open(JMAP, "w", encoding="utf-8") as f:
        f.write(new)


def src_entry(s):
    return {"n": s.get("display_name") or "", "issn_l": s.get("issn_l") or "", "issn": s.get("issn") or [],
            "pub": s.get("host_organization_name") or "", "type": s.get("type") or ""}


def map_papers(pubs, jm):
    """fill jm['dois'] for DOIs not seen yet (one OpenAlex call per 50 DOIs); names for papers without a DOI."""
    todo = sorted({clean_doi(p["doi"]) for p in pubs if p.get("doi")} - set(jm["dois"]))
    for k in range(0, len(todo), 50):
        chunk = todo[k:k + 50]
        d = oa("works", {"filter": "doi:" + "|".join(chunk), "per-page": "50",
                         "select": "doi,primary_location,locations"})
        if d is None:
            log("   ! OpenAlex works lookup failed — will retry next run")
            break
        found = set()
        for w in d.get("results") or []:
            doi = clean_doi(w.get("doi"))
            locs = [w.get("primary_location") or {}] + (w.get("locations") or [])
            s = next((l.get("source") for l in locs if (l.get("source") or {}).get("type") in ("journal", "conference", "book series")), None) \
                or (locs[0].get("source") if locs else None)
            if s and s.get("id"):
                sid = short(s["id"])
                jm["dois"][doi] = sid
                if not jm["sources"].get(sid, {}).get("lock"):
                    jm["sources"][sid] = dict(jm["sources"].get(sid, {}), **src_entry(s))
                found.add(doi)
        for doi in chunk:
            if doi not in found:
                jm["dois"][doi] = ""  # not in OpenAlex (yet); the paper falls back to its journal name
        time.sleep(0.2)
    if todo:
        log("journals: looked up %d new DOIs" % len(todo))
    # journal name → source, learnt from the papers that do have a DOI
    for p in pubs:
        sid = jm["dois"].get(clean_doi(p.get("doi")))
        k = name_key(p.get("journal"))
        if sid and k and k not in jm["names"]:
            jm["names"][k] = sid
    # papers without a usable DOI: search the journal name once
    for p in pubs:
        k = name_key(p.get("journal"))
        if not k or jm["dois"].get(clean_doi(p.get("doi"))) or k in jm["names"]:
            continue
        name = re.sub(r"\s*\b(19|20)\d\d\b.*$", "", re.sub(r"<[^>]+>", " ", p.get("journal") or "")).strip(" ,.")
        if len(name) < 4:
            continue
        d = oa("sources", {"search": name, "per-page": "5", "select": "id,display_name,issn_l,issn,host_organization_name,type"})
        hit = next((s for s in (d or {}).get("results") or [] if name_key(s.get("display_name")) == k), None)
        jm["names"][k] = short(hit["id"]) if hit else ""
        if hit:
            jm["sources"].setdefault(short(hit["id"]), src_entry(hit))
        time.sleep(0.2)


def jkey(src):
    """the journal key used in data/jcr.js and data/metrics.js: ISSN-L, or the OpenAlex id when there is no ISSN"""
    return src.get("issn_l") or (src.get("issn") or [""])[0] or ""


# --------------------------------------------------------------------------
# 2) open journal metrics (OpenAlex 2-year mean citedness ≈ how the IF is computed)
# --------------------------------------------------------------------------
def oa_stats(sids):
    out = {}
    sids = sorted(s for s in sids if s)
    for k in range(0, len(sids), 50):
        d = oa("sources", {"filter": "openalex_id:" + "|".join(sids[k:k + 50]), "per-page": "50",
                           "select": "id,display_name,summary_stats,issn_l,issn,host_organization_name,type"})
        if d is None:
            return None
        for s in d.get("results") or []:
            st = s.get("summary_stats") or {}
            out[short(s["id"])] = {"c2": round(st["2yr_mean_citedness"], 1) if st.get("2yr_mean_citedness") is not None else None,
                                   "h": st.get("h_index"), "src": src_entry(s)}
        time.sleep(0.2)
    return out


def oa_by_issn(issns):
    """ISSN → OpenAlex source (for the journals in the ORCID peer-review record)"""
    out = {}
    issns = sorted(set(i for i in issns if i))
    for k in range(0, len(issns), 50):
        d = oa("sources", {"filter": "issn:" + "|".join(issns[k:k + 50]), "per-page": "100",
                           "select": "id,display_name,summary_stats,issn_l,issn,host_organization_name,type"})
        if d is None:
            return None
        for s in d.get("results") or []:
            for i in (s.get("issn") or []) + [s.get("issn_l")]:
                if i:
                    out[i] = s
        time.sleep(0.2)
    return out


# --------------------------------------------------------------------------
# 3) ORCID peer reviews (public record)
# --------------------------------------------------------------------------
def orcid_reviews():
    d = jget("https://pub.orcid.org/v3.0/%s/peer-reviews" % ORCID_ID)
    if d is None:
        return None
    years, journals = {}, []
    total = 0
    for g in d.get("group") or []:
        ids = [e.get("external-id-value") or "" for e in ((g.get("external-ids") or {}).get("external-id") or [])]
        issn = next((i.split(":", 1)[1] for i in ids if i.lower().startswith("issn:")), "")
        n, org, last = 0, "", 0
        for pg in g.get("peer-review-group") or []:
            for s in pg.get("peer-review-summary") or []:
                n += 1
                y = (((s.get("completion-date") or {}).get("year") or {}).get("value"))
                if y and str(y).isdigit():
                    years[int(y)] = years.get(int(y), 0) + 1
                    last = max(last, int(y))
                org = org or ((s.get("convening-organization") or {}).get("name") or "")
        if n:
            total += n
            journals.append({"issn": issn, "c": n, "org": org, "last": last, "gid": ids[0] if ids else ""})
    if not total:
        return None
    by = oa_by_issn([j["issn"] for j in journals]) or {}
    for j in journals:
        s = by.get(j["issn"])
        if s:
            st = s.get("summary_stats") or {}
            j["n"] = s.get("display_name") or ""
            j["k"] = jkey(s)
            j["c2"] = round(st["2yr_mean_citedness"], 1) if st.get("2yr_mean_citedness") is not None else None
        else:
            j["n"] = j["org"] and ("%s (ISSN %s)" % (j["org"], j["issn"])) or ("ISSN " + j["issn"])
            j["k"] = j["issn"]
    journals.sort(key=lambda j: (-j["c"], j["n"]))
    return {"orcid": ORCID_ID, "url": "https://orcid.org/" + ORCID_ID, "total": total, "n_journals": len(journals),
            "years": sorted(years.items()), "journals": [{k: v for k, v in j.items() if k not in ("gid",)} for j in journals],
            "checked": NOW.strftime("%Y-%m-%d")}


# --------------------------------------------------------------------------
# 4) rankless.org field ranking (SvelteKit page data; robots.txt allows all)
# --------------------------------------------------------------------------
def rankless():
    url = "https://www.rankless.org/authors/%s" % RANKLESS_SLUG
    d = jget(url + "/__data.json")
    if not d:
        return None
    try:
        node = next(n for n in d["nodes"] if isinstance(n, dict) and isinstance(n.get("data"), list)
                    and isinstance(n["data"][0], dict) and "peersData" in n["data"][0])["data"]
        sys.setrecursionlimit(20000)
        memo = {}

        def h(i):  # devalue: values are indexes into the flat array
            if i in memo:
                return memo[i]
            v = node[i]
            if isinstance(v, dict):
                r = {k: (h(x) if isinstance(x, int) and x >= 0 else x) for k, x in v.items()}
            elif isinstance(v, list):
                r = [h(x) if isinstance(x, int) and x >= 0 else x for x in v]
            else:
                r = v
            memo[i] = r
            return r

        root = node[0]
        pdata, lad, view = h(root["peersData"]), h(root["ladder"]), h(root["view"])
        bands, ladder = lad["pctBands"], lad["ladder"]
        hero = pdata["hero"]
        fields = []
        for sf, c in zip(pdata["topSubfields"], hero["subfieldCitations"]):
            row = ladder[sf["dmId"]] if 0 <= sf["dmId"] < len(ladder) else None
            top = None
            for b, thr in zip(bands, row or []):
                if thr is not None and c >= thr:
                    top = b
            if top is not None and top <= 0.05:
                fields.append({"f": sf["name"], "id": sf["semanticId"], "c": c, "top": round(top * 100, 3)})
        fields.sort(key=lambda f: (f["top"], -f["c"]))
        if not fields:
            return None
        return {"url": url, "papers": view.get("papers"), "citations": view.get("citations"), "h": hero.get("hIndex"),
                "fields": fields[:6], "checked": NOW.strftime("%Y-%m-%d"),
                "basis": "OpenAlex — citations received from papers in each field, ranked among all authors"}
    except Exception as e:  # the page format changed: keep the last numbers
        log("   ! rankless: page format not understood (%s: %s) — keeping the last data" % (type(e).__name__, e))
        return None


# --------------------------------------------------------------------------
# data/jcr.js — keep one (empty) entry per journal; values are imported or typed by hand
# --------------------------------------------------------------------------
def ensure_jcr_entries(journals):
    try:
        doc = read_js(JCR_JS, {"journals": {}})
    except ValueError as e:  # hand edit with a typo: never overwrite it
        log("   ! " + str(e))
        print("::warning::" + str(e))
        return {"journals": {}}
    J = doc.setdefault("journals", {})
    byissn = {}
    for k, e in J.items():
        for i in [k] + list(e.get("issn") or []):
            byissn[i] = k
    added = 0
    for key, j in journals.items():
        if not key or any(i in byissn for i in [key] + list(j.get("issn") or [])):
            continue
        J[key] = {"name": j["n"], "issn": j.get("issn") or [key], "y": None, "jif": None}
        added += 1
    if added or not os.path.exists(JCR_JS):
        write_jcr(doc)
        log("data/jcr.js: added %d journal(s) without JCR values yet" % added)
    return doc


JCR_KEYS = ("name", "issn", "y", "jif", "jif5", "cat", "rank", "pct", "q", "src", "hist")


def write_jcr(doc):
    """data/jcr.js with one journal per line (easy to edit by hand). Returns True if the file changed."""
    J = doc.get("journals") or {}
    items = sorted(J.items(), key=lambda kv: ((kv[1].get("name") or "").lower(), kv[0]))
    lines = []
    for k, e in items:
        e = {**{x: e[x] for x in JCR_KEYS if x in e}, **{x: v for x, v in e.items() if x not in JCR_KEYS}}
        lines.append("  %s: %s" % (json.dumps(k), json.dumps(e, ensure_ascii=False)))
    note = doc.get("note") or "Clarivate Journal Citation Reports (JCR). Each value says where it was read (src)."
    body = '{\n "note": %s,\n "journals": {\n%s\n }\n}' % (json.dumps(note, ensure_ascii=False), ",\n".join(lines))
    new = "%s\nwindow.NEEL_JCR = %s;\n" % (JCR_HEADER, body)
    try:
        if open(JCR_JS, encoding="utf-8").read() == new:
            return False
    except OSError:
        pass
    with open(JCR_JS, "w", encoding="utf-8") as f:
        f.write(new)
    return True


def jcr_newest_year(doc):
    ys = [e.get("y") for e in (doc or {}).get("journals", {}).values() if e.get("jif") is not None and e.get("y")]
    return max(ys) if ys else None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--max-age", type=float, default=70, help="hours before the remote numbers (OpenAlex 2Y, ORCID, Rankless) are fetched again")
    ap.add_argument("--check-jcr", action="store_true", help="print 'stale <year>' if data/jcr.js is older than the newest JCR release, else 'ok'")
    args = ap.parse_args()

    if args.check_jcr:
        try:
            y = jcr_newest_year(read_js(JCR_JS))
        except ValueError as e:
            print("broken " + str(e))
            return
        due = NOW.year - 1 if NOW.month >= 7 else NOW.year - 2   # JCR <year> is released around late June of <year+1>
        print("stale %d" % due if (y or 0) < due else "ok %s" % y)
        return

    try:
        pubs = json.load(open(CONTENT, encoding="utf-8"))["publications"]["items"]
    except (OSError, ValueError, KeyError) as e:
        log("   ! cannot read data/content.json:", e)
        return 1
    try:
        prev = read_js(OUT_JS, {}) or {}
    except ValueError:
        prev = {}
    jm = load_jmap()
    map_papers(pubs, jm)

    fresh = False
    try:
        fresh = (NOW - dt.datetime.fromisoformat(prev.get("updated"))).total_seconds() < args.max_age * 3600
    except (TypeError, ValueError):
        pass

    # journals of the lab's papers
    papers, used = {}, set()
    for p in pubs:
        sid = jm["dois"].get(clean_doi(p.get("doi"))) or jm["names"].get(name_key(p.get("journal"))) or ""
        if sid and jm["sources"].get(sid, {}).get("type") not in ("repository", "ebook platform"):
            papers[str(p["num"])] = sid
            used.add(sid)
    stats = {}
    if not fresh:
        st = oa_stats(used)
        if st is None:
            log("   ! OpenAlex source stats failed — keeping the last values")
        else:
            stats = st
            for sid, s in st.items():
                if not jm["sources"].get(sid, {}).get("lock"):
                    jm["sources"][sid] = dict(jm["sources"].get(sid, {}), **s["src"])
    old_j = prev.get("journals") or {}
    journals = {}
    for sid in sorted(used):
        s = jm["sources"].get(sid) or {}
        key = jkey(s) or sid
        o = old_j.get(key) or {}
        st = stats.get(sid)
        journals[key] = {"n": s.get("n") or o.get("n") or "", "issn": s.get("issn") or o.get("issn") or [], "pub": s.get("pub") or o.get("pub") or "",
                         "oa": sid, "c2": st["c2"] if st else o.get("c2"), "h": st["h"] if st else o.get("h")}
    papers = {num: (jkey(jm["sources"].get(sid) or {}) or sid) for num, sid in papers.items()}
    save_jmap(jm)

    reviews = prev.get("reviews")
    rank = prev.get("rankless")
    if not fresh:
        r = orcid_reviews()
        if r:
            reviews = r
            log("ORCID peer reviews: %d in %d journals" % (r["total"], r["n_journals"]))
        else:
            log("   ! ORCID: no data — keeping the last record")
        k = rankless()
        if k:
            rank = k
            log("Rankless: " + ", ".join("%s top %s%%" % (f["f"], f["top"]) for f in k["fields"]))
        else:
            log("   ! Rankless: no data — keeping the last ranking")
    # journals of the peer-review record get a data/jcr.js slot too (so the JCR import fills them)
    jcr_journals = dict(journals)
    for j in (reviews or {}).get("journals") or []:
        if j.get("k") and j["k"] not in jcr_journals and not j["n"].startswith(("ISSN ",)) and "(ISSN" not in j["n"]:
            jcr_journals[j["k"]] = {"n": j["n"], "issn": [j["issn"]] if j.get("issn") else []}
    jdoc = ensure_jcr_entries(jcr_journals)

    out = {"updated": (prev.get("updated") if fresh else NOW.isoformat(timespec="seconds")),
           "source": "OpenAlex (CC0) · ORCID · rankless.org",
           "papers": dict(sorted(papers.items(), key=lambda kv: -int(kv[0]))),
           "journals": journals, "reviews": reviews, "rankless": rank}
    changed = write_js(OUT_JS, "NEEL_METRICS", out,
                       "/* generated by sync/metrics.py — journals of the NEEL papers (OpenAlex), the professor's ORCID peer-review record, "
                       "rankless.org field ranking. JCR Impact Factors are in data/jcr.js (hand-edited / sync/jcr_import.py). */")
    y = jcr_newest_year(jdoc)
    have = sum(1 for k in journals if (jdoc["journals"].get(k) or {}).get("jif") is not None)
    log("metrics: %d papers → %d journals (%d with a JCR value, newest JCR %s)%s" % (len(papers), len(journals), have, y, "" if changed else " · no changes"))


if __name__ == "__main__":
    sys.exit(main() or 0)
