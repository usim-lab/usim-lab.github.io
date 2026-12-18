#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
NEEL Lab website · 논문 인용 분석 데이터
========================================
  • data/citations.js       ← 요약 (논문별 인용 수·연도별 인용, 전체 h-index·저널·국가·주제) — 화면이 바로 읽음
  • data/cites/<번호>.js     ← 논문별 상세 (인용한 논문 목록·저널·주제·국가·기관·실제 인용 문장) — 누를 때 읽음
  • sync/doi_map.json        ← 구글 사이트에 DOI 가 없는 논문의 DOI (확인된 것만, sync_site.py 가 목록에 채움)
  • sync/cite_cache/contexts.json ← 공개 전문에서 뽑은 인용 문장 (한 번 읽은 논문은 다시 받지 않음)

사용법:
  python3 sync/citations.py                # DOI 채우기 + 인용 데이터 갱신
  python3 sync/citations.py --doi-only     # DOI 채우기만 (무료 · 빠름)
  python3 sync/citations.py --max-age 70   # 인용 데이터가 70시간(3일) 안에 갱신됐으면 DOI 채우기만

데이터 출처 (모두 공개 API, 키 없이 동작)
  • Crossref          DOI 찾기·검증, Crossref 인용 수
  • OpenAlex          인용 수·연도별 인용·인용한 논문(저널·주제·국가·기관)·저널 지표 (CC0)
                      환경변수 OPENALEX_API_KEY 가 있으면 씁니다(무료 키 · 하루 $1 한도). 없으면 IP 공용 하루 $0.10 한도.
  • Semantic Scholar  인용 수·영향력 있는 인용·인용 문장(출판사가 허용한 경우)
  • Europe PMC        공개 전문(PMC)에서 실제 인용 문장과 그 문장이 있는 절(서론·결과 …)
Google Scholar 는 공식 API 가 없고 자동 수집을 허용하지 않아 쓰지 않습니다 (화면에 Scholar 링크만 둡니다).
실패해도 기존 데이터는 지우지 않습니다.
"""
import argparse
import datetime as dt
import difflib
import hashlib
import html as htmlmod
import json
import os
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from collections import Counter, defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import doimap  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONTENT = os.path.join(ROOT, "data", "content.json")
OUT_JS = os.path.join(ROOT, "data", "citations.js")
OUT_DIR = os.path.join(ROOT, "data", "cites")
CACHE_DIR = os.path.join(ROOT, "sync", "cite_cache")
CTX_CACHE = os.path.join(CACHE_DIR, "contexts.json")
S2_CACHE = os.path.join(CACHE_DIR, "s2_contexts.json")  # Semantic Scholar 인용 문장 (논문별, 인용 수가 늘었거나 2주 지나면 다시 받음)
UA = "Mozilla/5.0 (compatible; lab-website-citations/1.0)"
OA = "https://api.openalex.org"
OA_KEY = os.environ.get("OPENALEX_API_KEY", "").strip()
TODAY = dt.date.today()
STATS = Counter()


def log(*a):
    print(*a, flush=True)


# --------------------------------------------------------------------------
# HTTP (retries; optional on-disk cache for development: --http-cache DIR)
# --------------------------------------------------------------------------
HTTP_CACHE = None


class Budget(Exception):
    pass


def http(url, data=None, headers=None, tries=4, timeout=40, accept=(200,)):
    key = None
    if HTTP_CACHE:
        key = os.path.join(HTTP_CACHE, hashlib.sha1((url + (data.decode() if data else "")).encode()).hexdigest())
        if os.path.exists(key):
            with open(key, "rb") as f:
                b = f.read()
            return None if b == b"\x00404" else b
    h = {"User-Agent": UA, "Accept-Encoding": "identity"}
    h.update(headers or {})
    delay = 3
    for k in range(tries):
        req = urllib.request.Request(url, data=data, headers=h)
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                b = r.read()
                if key:
                    with open(key, "wb") as f:
                        f.write(b)
                return b
        except urllib.error.HTTPError as e:
            body = e.read()[:400].decode("utf-8", "ignore")
            if e.code in (404, 400, 410):
                if key and e.code == 404:
                    with open(key, "wb") as f:
                        f.write(b"\x00404")
                return None
            if "api.openalex.org" in url and e.code in (402, 403, 429) and ("budget" in body.lower() or "credit" in body.lower()):
                raise Budget(body)
            if e.code in (429, 500, 502, 503, 504) and k < tries - 1:
                ra = e.headers.get("Retry-After")
                time.sleep(min(60, float(ra)) if ra and ra.replace(".", "").isdigit() else delay)
                delay *= 2
                continue
            log("   ! HTTP %s %s %s" % (e.code, url[:120], body[:160]))
            return None
        except Exception as e:  # network hiccup
            if k < tries - 1:
                time.sleep(delay)
                delay *= 2
                continue
            log("   ! %s %s" % (type(e).__name__, url[:120]))
            return None
    return None


def jget(url, **kw):
    b = http(url, **kw)
    if not b:
        return None
    try:
        return json.loads(b)
    except ValueError:
        return None


def oa(path, params):
    if OA_KEY:
        params = dict(params, api_key=OA_KEY)
    q = urllib.parse.urlencode(params, safe=":|,/")
    STATS["openalex_calls"] += 1
    return jget("%s/%s?%s" % (OA, path, q))


# --------------------------------------------------------------------------
# text helpers
# --------------------------------------------------------------------------
def plain(s):
    s = htmlmod.unescape(str(s or ""))
    s = re.sub(r"<[^>]+>", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def squash(s):
    s = unicodedata.normalize("NFKD", plain(s)).lower()
    return re.sub(r"[^a-z0-9]", "", s)


def tsim(a, b):
    a, b = squash(a), squash(b)
    if not a or not b:
        return 0.0
    return difflib.SequenceMatcher(None, a, b, autojunk=False).ratio()


def clean_doi(d):
    d = urllib.parse.unquote(str(d or "")).strip()
    d = re.sub(r"^https?://(dx\.)?doi\.org/", "", d, flags=re.I)
    d = re.sub(r"[#?].*$", "", d)
    d = re.sub(r"/(abstract|full|fulltext|pdf|epdf|meta|htm|html|unauth|references)$", "", d, flags=re.I)
    return d.rstrip(".,;)").lower()


def journal_key(s):
    s = plain(s).lower().replace("&", " and ")
    s = re.sub(r"\b(19|20)\d\d\b.*$", "", s)
    s = re.sub(r"^the\s+", "", s)
    return re.sub(r"[^a-z0-9]", "", s)


# --------------------------------------------------------------------------
# 1) DOIs
# --------------------------------------------------------------------------
LINK_DOI = [
    (r"doi\.org/(10\.\d{4,9}/[^\s?#&\"']+)", None),
    (r"/doi/(?:abs/|full/|pdf/|epdf/|pdfdirect/|book/)?(10\.\d{4,9}/[^\s?#&\"']+)", None),
    (r"link\.springer\.com/(?:article|chapter)/(10\.\d{4,9}(?:/|%2F)[^\s?#&\"']+)", None),
    (r"springeropen\.com/articles/(10\.\d{4,9}/[^\s?#&\"']+)", None),
    (r"frontiersin\.org/articles?/(10\.\d{4,9}/[^\s?#&\"'/]+)", None),
    (r"iopscience\.iop\.org/article/(10\.\d{4,9}/[^\s?#&\"']+)", None),
    (r"nature\.com/articles/([a-z0-9.\-]+)", "10.1038/"),
    (r"pubs\.rsc\.org/en/content/articlelanding/\d{4}/\w+/(\w+)", "10.1039/"),
    (r"oaepublish\.com/articles/([\w.]+)", "10.20517/"),
]


def dois_from_links(p):
    out = []
    for u in [p.get("doi") or ""] + list(p.get("links") or []) + re.findall(r'href="([^"]+)"', p.get("title_html") or ""):
        u = htmlmod.unescape(u)
        for rx, pre in LINK_DOI:
            m = re.search(rx, u, re.I)
            if m:
                out.append(clean_doi((pre or "") + m.group(1)))
                break
    return [d for i, d in enumerate(out) if d and d not in out[:i]]


def pii_from_links(p):
    for u in p.get("links") or []:
        m = re.search(r"sciencedirect\.com/science/article/(?:abs/)?pii/(S?[0-9X]{15,17})", u, re.I)
        if m:
            return m.group(1).upper()
    return ""


def cr_work(doi):
    d = jget("https://api.crossref.org/works/" + urllib.parse.quote(doi, safe="/()<>;:"))
    STATS["crossref_calls"] += 1
    return d and d.get("message")


def cr_title(m):
    t = (m.get("title") or [""])[0]
    st = (m.get("subtitle") or [""])
    return plain(t + ((": " + st[0]) if st and st[0] and st[0].lower() not in t.lower() else ""))


def cr_year(m):
    for k in ("published-print", "published-online", "issued", "created"):
        dp = (m.get(k) or {}).get("date-parts") or [[None]]
        if dp and dp[0] and dp[0][0]:
            return dp[0][0]
    return None


def meta_cr(m):
    return {"titles": [cr_title(m), plain((m.get("title") or [""])[0])], "year": cr_year(m), "ra": "crossref",
            "authors": [((a.get("family") or ""), (a.get("given") or "")) for a in (m.get("author") or [])],
            "count": m.get("is-referenced-by-count"), "doi": clean_doi(m.get("DOI"))}


def doi_meta(doi):
    """Crossref record, or (for DOIs of other agencies such as KISTI) the doi.org CSL record."""
    m = cr_work(doi)
    if m:
        return meta_cr(m)
    c = jget("https://doi.org/" + urllib.parse.quote(doi, safe="/()<>;:"), headers={"Accept": "application/vnd.citationstyles.csl+json"})
    STATS["doi_org_calls"] += 1
    if not c or not c.get("title"):
        return None
    dp = ((c.get("issued") or {}).get("date-parts") or [[None]])[0]
    t = c["title"] if isinstance(c["title"], str) else (c["title"] or [""])[0]
    return {"titles": [plain(t)], "year": dp[0] if dp else None, "ra": "doi.org",
            "authors": [((a.get("family") or ""), (a.get("given") or "")) for a in (c.get("author") or [])],
            "count": c.get("is-referenced-by-count"), "doi": clean_doi(c.get("DOI") or doi)}


def judge(p, meta):
    """How well a DOI record matches a paper on the site: (ok, score)."""
    if not meta:
        return False, 0.0
    s = max(tsim(p["title"], t) for t in meta["titles"] if t) if any(meta["titles"]) else 0.0
    y = meta.get("year")
    yok = (not p.get("year")) or (y and abs(int(y) - int(p["year"])) <= 1)
    sim_ok = any(re.match(r"^sim$", f.strip(), re.I) and g.strip().lower().startswith("u") for f, g in meta.get("authors") or [])
    ok = s >= 0.93 or (s >= 0.82 and yok and sim_ok) or (s >= 0.75 and yok and sim_ok and len(squash(p["title"])) > 40)
    return bool(ok), round(s, 3)


def cr_search(p):
    q = {"query.bibliographic": plain(p["title"])[:300] + " " + re.sub(r"\b(19|20)\d\d\b", "", p.get("journal") or "")[:80],
         "query.author": "Sim", "rows": "6",
         "select": "DOI,title,subtitle,container-title,issued,published-print,published-online,created,author,is-referenced-by-count,type"}
    d = jget("https://api.crossref.org/works?" + urllib.parse.urlencode(q))
    STATS["crossref_calls"] += 1
    return [meta_cr(m) for m in (((d or {}).get("message") or {}).get("items") or [])]


def cr_by_pii(pii):
    d = jget("https://api.crossref.org/works?" + urllib.parse.urlencode({"filter": "alternative-id:" + pii, "rows": "2"}))
    STATS["crossref_calls"] += 1
    return [meta_cr(m) for m in (((d or {}).get("message") or {}).get("items") or [])]


PAGE_SKIP = re.compile(r"sciencedirect|elsevier\.com|dropbox|drive\.google|docs\.google|onlinelibrary\.wiley|pubs\.acs|pubs\.rsc|springer|nature\.com|mdpi", re.I)
BROWSER_UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"


def dois_on_pages(p):
    """DOIs printed on the paper's own landing page (small society journals that register DOIs outside Crossref)."""
    out = Counter()
    for u in (p.get("links") or [])[:2]:
        u = htmlmod.unescape(u)
        if PAGE_SKIP.search(u):
            continue
        b = http(u, headers={"User-Agent": BROWSER_UA}, tries=2, timeout=25)
        STATS["page_calls"] += 1
        for d in re.findall(rb"10\.\d{4,9}/[A-Za-z0-9._;()/:\-]+", b or b""):
            out[clean_doi(d.decode("ascii", "ignore"))] += 1
    return [d for d, _ in out.most_common(4)]


def resolve_dois(pubs, refresh=False):
    """Find DOIs for papers without one on the Google Site; also check the site's own DOIs."""
    dmap = doimap.load()
    report = {"filled": [], "none": [], "site_mismatch": [], "cr": {}}
    for p in pubs:
        if not p.get("title") or len(squash(p["title"])) < 12:
            continue
        key = doimap.tkey(p["title"])
        if p.get("doi") and not p.get("doi_auto"):
            continue  # the site's DOI (checked later against Crossref)
        e = dmap.get(key)
        if e and e.get("lock"):
            continue
        if e and not refresh:
            if e.get("doi"):
                continue
            tried = e.get("tried") or "2000-01-01"
            age = (TODAY - dt.date.fromisoformat(tried)).days
            if age < (2 if (p.get("year") or 0) >= TODAY.year - 1 else 30):
                continue
        found = None
        for d in dois_from_links(p):
            m = doi_meta(d)
            ok, s = judge(p, m)
            if ok:
                found = (d, "link", s, m)
                break
        if not found:
            pii = pii_from_links(p)
            if pii:
                for m in cr_by_pii(pii):
                    ok, s = judge(p, m)
                    if ok:
                        found = (m["doi"], "pii", s, m)
                        break
        if not found:
            best = None
            for m in cr_search(p):
                ok, s = judge(p, m)
                if ok and (not best or s > best[2]):
                    best = (m["doi"], "crossref", s, m)
            found = best
        if not found:
            for d in dois_on_pages(p):
                m = doi_meta(d)
                ok, s = judge(p, m)
                if ok:
                    found = (d, "page", s, m)
                    break
        if found:
            d, how, s, m = found
            dmap[key] = {"num": p["num"], "title": p["title"][:140], "doi": d, "how": how, "score": s,
                         "found": TODAY.isoformat(), "registry": m["ra"], "registry_title": m["titles"][0][:140]}
            report["filled"].append((p["num"], d, how, s))
            report["cr"][d] = m
        else:
            dmap[key] = {"num": p["num"], "title": p["title"][:140], "doi": "", "how": "none", "tried": TODAY.isoformat()}
            report["none"].append(p["num"])
        time.sleep(0.15)
    doimap.save(dmap)
    return dmap, report


# --------------------------------------------------------------------------
# 2) OpenAlex
# --------------------------------------------------------------------------
WORK_SEL = ("id,doi,title,publication_year,cited_by_count,counts_by_year,fwci,citation_normalized_percentile,"
            "primary_topic,keywords,ids,type,authorships,primary_location")
CITING_SEL = "id,doi,title,publication_year,primary_location,primary_topic,keywords,authorships,cited_by_count,type,ids,open_access"


def oa_short(i):
    return str(i or "").rsplit("/", 1)[-1]


def oa_works_by_doi(dois):
    out = {}
    dois = sorted(set(dois))
    for k in range(0, len(dois), 50):
        chunk = dois[k:k + 50]
        d = oa("works", {"filter": "doi:" + "|".join(chunk), "per-page": "100", "select": WORK_SEL})
        for w in (d or {}).get("results") or []:
            dd = clean_doi(w.get("doi"))
            # keep the record with more citations if OpenAlex has duplicates
            if dd and (dd not in out or (w.get("cited_by_count") or 0) > (out[dd].get("cited_by_count") or 0)):
                out[dd] = w
    return out


# 인용 문서로 보지 않는 유형: 논문의 보충자료 파일(본문 논문과 중복), 데이터셋, 심사평 등
SKIP_TYPES = {"supplementary-materials", "dataset", "peer-review", "paratext", "erratum"}
SKIPPED = defaultdict(Counter)  # OpenAlex work id → {제외한 유형: 개수}


def kind_of(t):
    """인용 문서 유형 → 화면 분류: p 학술지·학회 논문, t 학위논문, b 책, r 프리프린트, o 기타."""
    t = t or ""
    if t in ("article", "review", "letter", "editorial", "proceedings-article"):
        return "p"
    if t == "dissertation":
        return "t"
    if t in ("book", "book-chapter", "reference-entry"):
        return "b"
    if t == "preprint":
        return "r"
    return "o"


def oa_citing(wid, expected):
    """논문을 인용한 문서 전부. include_xpac=true: OpenAlex 는 학위논문 등 '확장 수록분'을 인용 수(cited_by_count)에는
    세지만 목록 조회에서는 기본으로 빼므로, 켜야 인용 수와 목록이 맞음. 보충자료 같은 중복 유형은 뺌."""
    res, page = [], 1
    while True:
        d = oa("works", {"filter": "cites:" + wid, "per-page": "200", "page": str(page), "select": CITING_SEL, "include_xpac": "true"})
        if d is None:
            raise RuntimeError("OpenAlex citing list failed for " + wid)
        r = d.get("results") or []
        seen = page * 200 - 200 + len(r)
        for x in r:
            if (x.get("type") or "") in SKIP_TYPES:
                SKIPPED[wid][x.get("type")] += 1
            else:
                res.append(x)
        if not r or seen >= (d.get("meta") or {}).get("count", 0) or page >= 50:
            break
        page += 1
    return res


def oa_sources(ids):
    out = {}
    ids = sorted(set(i for i in ids if i))
    for k in range(0, len(ids), 100):
        d = oa("sources", {"filter": "openalex_id:" + "|".join(ids[k:k + 100]), "per-page": "100",
                           "select": "id,display_name,host_organization_name,summary_stats,type,issn_l,is_oa"})
        for s in (d or {}).get("results") or []:
            out[oa_short(s["id"])] = s
    return out


# --------------------------------------------------------------------------
# 3) Semantic Scholar
# --------------------------------------------------------------------------
S2 = "https://api.semanticscholar.org/graph/v1"
S2_KEY = os.environ.get("S2_API_KEY", "").strip()


def s2_headers():
    h = {"Content-Type": "application/json"}
    if S2_KEY:
        h["x-api-key"] = S2_KEY
    return h


def s2_batch(dois):
    out = {}
    dois = sorted(set(dois))
    for k in range(0, len(dois), 400):
        body = json.dumps({"ids": ["DOI:" + d for d in dois[k:k + 400]]}).encode()
        d = jget(S2 + "/paper/batch?fields=paperId,citationCount,influentialCitationCount,externalIds", data=body, headers=s2_headers(), tries=6)
        STATS["s2_calls"] += 1
        for doi, r in zip(dois[k:k + 400], d or []):
            if r:
                out[doi] = r
        time.sleep(1.2)
    return out


def s2_citations(pid, n):
    res, off = [], 0
    while off < min(n, 3000):
        d = jget("%s/paper/%s/citations?fields=contexts,intents,isInfluential,externalIds,year&limit=1000&offset=%d" % (S2, pid, off),
                 headers=s2_headers(), tries=6)
        STATS["s2_calls"] += 1
        time.sleep(1.1)
        if not d:
            break
        res += d.get("data") or []
        if d.get("next") is None:
            break
        off = d["next"]
    return res


# --------------------------------------------------------------------------
# 4) Europe PMC full text → citing sentences
# --------------------------------------------------------------------------
ABBR = ["et al.", "e.g.", "i.e.", "Fig.", "Figs.", "Eq.", "Eqs.", "Ref.", "Refs.", "vs.", "ca.", "approx.", "No.", "Tab.", "cf.", "etc.)", "resp.", "Ph.D.", "Dr.", "Prof.", "Inc.", "Co.", "Ltd."]


def split_sentences(text):
    t = text
    for a in ABBR:
        t = t.replace(a, a.replace(".", "\u2024"))
    t = re.sub(r"(\b[A-Z])\.(?=\s?[A-Z]\.)", "\\1\u2024", t)  # initials
    t = re.sub(r"(\d)\.(\d)", "\\1\u2024\\2", t)
    parts = re.split(r"(?<=[.!?])\s+(?=[A-Z\[(\u27e6])", t)
    return [p.replace("\u2024", ".").strip() for p in parts if p.strip()]


def _text(el):
    return re.sub(r"\s+", " ", "".join(el.itertext())).strip()


def garbled(s):
    """PDF 추출이 깨진 문장 (수식 글꼴이 þ ð Þ 같은 글자로 바뀐 것 등) 은 보여 주지 않음."""
    if re.search("[\u00fe\u00de\u00f0\ufffd\u0001-\u0008]", s):
        return True
    letters = sum(ch.isalpha() for ch in s)
    return letters < 0.55 * len(s)


def epmc_contexts(xml_bytes, by_doi, titles):
    """Sentences in a citing paper's full text that cite one of our papers.
    by_doi: {doi: num}; titles: [(squashed title, num)]. Returns [{n, s, sec}]."""
    try:
        root = ET.fromstring(xml_bytes)
    except ET.ParseError:
        txt = re.sub(rb"<!DOCTYPE[^>]*>", b"", xml_bytes)
        txt = re.sub(rb"&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)\w+;", b" ", txt)
        try:
            root = ET.fromstring(txt)
        except ET.ParseError:
            return None
    refs, hits = [], {}
    for ref in root.iter("ref"):
        rid = ref.get("id") or ""
        hit = None
        for pid in ref.iter("pub-id"):
            if (pid.get("pub-id-type") or "").lower() == "doi":
                hit = by_doi.get(clean_doi(pid.text))
        if hit is None:
            m = re.search(r"10\.\d{4,9}/[^\s<>\"]+", "".join(ref.itertext()))
            if m:
                hit = by_doi.get(clean_doi(m.group(0)))
        if hit is None:
            at = ref.find(".//article-title")
            if at is not None:
                st = squash(_text(at))
                if len(st) > 25:
                    for tt, num in titles:
                        if abs(len(tt) - len(st)) < 25 and difflib.SequenceMatcher(None, tt, st, autojunk=False).ratio() > 0.9:
                            hit = num
                            break
        refs.append(rid)
        if hit is not None and rid:
            hits[rid] = hit
    if not hits:
        return []
    order = {rid: i for i, rid in enumerate(refs)}
    body = root.find(".//body")
    if body is None:
        return []
    parent = {c: p for p in body.iter() for c in p}

    def section_of(el):
        title, cur = "", el
        while cur is not None and cur is not body:
            if cur.tag == "sec":
                t = cur.find("title")
                if t is not None and _text(t):
                    title = _text(t)  # keep climbing: we want the outermost section
            cur = parent.get(cur)
        return title

    out = []
    for p in body.iter("p"):
        pieces, nums_at = [], []
        state = {"prev": None, "gap": ""}

        def walk(el):
            if el.tag == "xref" and (el.get("ref-type") or "") == "bibr":
                rids = (el.get("rid") or "").split()
                mine = [hits[r] for r in rids if r in hits]
                prev = state["prev"]
                if prev and rids and re.fullmatch(r"\s*[\u2013\u2014\-]\s*", state["gap"] or "") and prev in order and rids[0] in order:
                    a, b = sorted((order[prev], order[rids[0]]))
                    mine += [hits[refs[i]] for i in range(a + 1, b) if refs[i] in hits]
                label = _text(el) or "*"
                if mine:
                    pieces.append("\u27e6" + label + "\u27e7")
                    nums_at.append(set(mine))
                else:
                    pieces.append(label)
                state["prev"], state["gap"] = (rids[-1] if rids else None), ""
                if el.tail:
                    pieces.append(el.tail)
                    state["gap"] += el.tail
                return
            if el.tag in ("table-wrap", "fig", "disp-formula", "supplementary-material"):
                if el.tail:
                    pieces.append(el.tail)
                return
            if el.text:
                pieces.append(el.text)
                state["gap"] += el.text
            for c in el:
                walk(c)
            if el is not p and el.tail:
                pieces.append(el.tail)
                state["gap"] += el.tail

        walk(p)
        if not nums_at:
            continue
        text = re.sub(r"\s+", " ", "".join(pieces)).strip()
        sec = section_of(p)
        marks = list(re.finditer("\u27e6[^\u27e7]*\u27e7", text))
        sents = split_sentences(text)
        k = 0
        for s in sents:
            c = s.count("\u27e6")
            if not c:
                continue
            ns = set().union(*nums_at[k:k + c]) if k < len(nums_at) else set()
            k += c
            s2 = s if len(s) <= 520 else s[:500].rsplit(" ", 1)[0] + " …"
            for n in ns:
                out.append({"n": n, "s": s2, "sec": sec[:90]})
        _ = marks
    # one sentence per (paper, sentence)
    seen, uniq = set(), []
    for c in out:
        k = (c["n"], c["s"])
        if k not in seen:
            seen.add(k)
            uniq.append(c)
    return uniq


def epmc_fetch(pmcid):
    STATS["epmc_calls"] += 1
    return http("https://www.ebi.ac.uk/europepmc/webservices/rest/%s/fullTextXML" % pmcid, tries=2, timeout=40)


# --------------------------------------------------------------------------
# 5) analysis
# --------------------------------------------------------------------------
SEC_BUCKETS = [
    ("intro", r"intro|background|motivation|overview"),
    ("methods", r"method|experiment|material|synthes|preparation|fabricat|characteri[sz]|computational detail|procedure"),
    ("results", r"result|discussion|performance|analysis|evaluation|activity|mechanism|stabilit"),
    ("conclusion", r"conclu|summary|outlook|perspective|future|remark|challenge"),
]
ROLE_RULES = [
    ("method", r"\b(following|according to|as described|as reported (?:previously|earlier|elsewhere|in)|adopted|modified (?:from|according)|"
               r"procedure|protocol|prepared (?:by|using|via|according|as)|synthesi[sz]ed (?:by|using|via|according|following|as)|method (?:of|reported|developed))\b"),
    ("compare", r"\b(compar\w*|than (?:that|those)|similar to|consistent with|in (?:good )?agreement|agrees? with|comparable|superior|outperform\w*|"
                r"benchmark\w*|in line with|lower than|higher than|better than|exceed\w*)\b|\bvs\.?\b|\d\s?(mV|mA|%|h\b)"),
    ("mechanism", r"\b(mechanism\w*|DFT|density functional|active sites?|intermediate\w*|adsorption|electronic structure|d-band|"
                  r"theoretical|charge transfer|band (?:gap|structure)|vacanc\w+|synerg\w+|kinetic\w*)\b"),
]


def sec_bucket(title):
    t = (title or "").lower()
    if not t:
        return ""
    for b, rx in SEC_BUCKETS:
        if re.search(rx, t):
            return b
    return "body"


def role_of(s, intents=None):
    intents = [i.lower() for i in (intents or [])]
    for name, rx in ROLE_RULES:
        if re.search(rx, s, re.I):
            return name
    if "methodology" in intents:
        return "method"
    if "result" in intents:
        return "compare"
    return "background"


def first_author(w):
    a = (w.get("authorships") or [])
    if not a:
        return ""
    n = (a[0].get("author") or {}).get("display_name") or a[0].get("raw_author_name") or ""
    return n + (" et al." if len(a) > 1 else "")


SIM_NAME = re.compile(r"^(uk\s+sim|u\.?\s*sim|sim,?\s+uk|sim\s+uk)$", re.I)


def is_sim(a, sim_ids):
    au = a.get("author") or {}
    if au.get("id") and oa_short(au["id"]) in sim_ids:
        return True
    return bool(SIM_NAME.match((au.get("display_name") or "").strip()) or SIM_NAME.match((a.get("raw_author_name") or "").strip()))


def countries_of(w):
    cc = set()
    for a in w.get("authorships") or []:
        for c in a.get("countries") or []:
            cc.add(c)
        for ins in a.get("institutions") or []:
            if ins.get("country_code"):
                cc.add(ins["country_code"])
    return sorted(cc)


def insts_of(w):
    out = {}
    for a in w.get("authorships") or []:
        for ins in a.get("institutions") or []:
            if ins.get("id") and ins.get("display_name"):
                out[oa_short(ins["id"])] = (ins["display_name"], ins.get("country_code") or "")
    return out


def if_map_from_site(pubs):
    m = {}
    for p in sorted(pubs, key=lambda x: x.get("num") or 0):
        im = re.search(r"Impact Factor\s*([\d.]+)", p.get("impact") or "")
        if im and p.get("journal"):
            try:
                m[journal_key(p["journal"])] = float(im.group(1).rstrip("."))
            except ValueError:
                pass
    return m


def jcr_by_issn():
    """data/jcr.js (JCR Impact Factors, hand-edited / sync/jcr_import.py) → ISSN → entry with a value"""
    try:
        import metrics
        doc = metrics.read_js(metrics.JCR_JS, {}) or {}
    except Exception as e:  # a typo in data/jcr.js must not stop the citation refresh
        log("   ! data/jcr.js:", e)
        return {}
    out = {}
    for k, e in (doc.get("journals") or {}).items():
        if e.get("jif") is not None:
            for i in [k] + list(e.get("issn") or []):
                out[i] = e
    return out


def kw_names(w):
    return [k.get("display_name") for k in (w.get("keywords") or []) if k.get("display_name")]


def topic_tuple(w):
    t = w.get("primary_topic") or {}
    if not t.get("display_name"):
        return None
    return (t["display_name"], (t.get("subfield") or {}).get("display_name") or "", (t.get("field") or {}).get("display_name") or "")


# --------------------------------------------------------------------------
# main
# --------------------------------------------------------------------------
def js_dump(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"))


def write_detail(num, det):
    os.makedirs(OUT_DIR, exist_ok=True)
    works = det.pop("works")
    lines = ["/* generated by sync/citations.py — NEEL paper #%s: who cites it, where, on what */" % num,
             "(window.NEEL_CITE_PUT || function () {})(%s, Object.assign(%s, {works: [" % (js_dump(num), js_dump(det))]
    lines += [js_dump(w) + "," for w in works]
    lines.append("]}));")
    det["works"] = works
    with open(os.path.join(OUT_DIR, "%s.js" % num), "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")


def main():
    global HTTP_CACHE
    ap = argparse.ArgumentParser()
    ap.add_argument("--doi-only", action="store_true")
    ap.add_argument("--refresh-dois", action="store_true", help="look up again every DOI that was found automatically")
    ap.add_argument("--s2-minutes", type=float, default=12, help="time budget for Semantic Scholar citing sentences in one run")
    ap.add_argument("--epmc-minutes", type=float, default=15, help="time budget for reading Europe PMC full texts in one run")
    ap.add_argument("--max-age", type=float, default=0, help="skip the citation refresh if data/citations.js is younger than this many hours")
    ap.add_argument("--http-cache", default="", help="(development) cache HTTP answers in this folder")
    ap.add_argument("--no-s2", action="store_true")
    ap.add_argument("--no-epmc", action="store_true")
    ap.add_argument("--epmc-max", type=int, default=1500, help="most new full texts to read in one run")
    args = ap.parse_args()
    if args.http_cache:
        HTTP_CACHE = args.http_cache
        os.makedirs(HTTP_CACHE, exist_ok=True)
    t0 = time.time()
    data = json.load(open(CONTENT, encoding="utf-8"))
    pubs = (data.get("publications") or {}).get("items") or []
    log("papers on the site:", len(pubs))

    # ---- 1) DOIs
    dmap, rep = resolve_dois(pubs, refresh=args.refresh_dois)
    n_fill = doimap.apply(pubs, dmap)
    log("DOIs: %d new/updated, %d without DOI, %d filled into the list" % (len(rep["filled"]), len(rep["none"]), n_fill))
    for num, d, how, s in rep["filled"]:
        log("   + #%s %s (%s %.2f)" % (num, d, how, s))
    if n_fill:  # write the DOIs into the list right away (sync_site.py does the same on every sync)
        for path in (CONTENT,):
            json.dump(data, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        with open(os.path.join(ROOT, "data", "content.js"), "w", encoding="utf-8") as f:
            f.write("/* generated by sync/sync_site.py — do not edit by hand (edit the Google Site, then re-run sync) */\n")
            f.write("window.NEEL_DATA = " + json.dumps(data, ensure_ascii=False) + ";\n")
    if args.doi_only:
        log("done (DOIs only) in %.0fs" % (time.time() - t0))
        return
    if args.max_age and os.path.exists(OUT_JS) and (time.time() - os.path.getmtime(OUT_JS)) < args.max_age * 3600:
        try:
            prev = open(OUT_JS, encoding="utf-8").read()
            m = re.search(r'"updated":"([^"]+)"', prev)
            if m and (dt.datetime.now(dt.timezone.utc) - dt.datetime.fromisoformat(m.group(1))).total_seconds() < args.max_age * 3600:
                log("citation data is fresh (%s) — skipped" % m.group(1))
                return
        except Exception:
            pass

    # ---- 2) OpenAlex records of our papers
    by_num = {p["num"]: p for p in pubs}
    doi_of = {p["num"]: clean_doi(p["doi"]) for p in pubs if p.get("doi")}
    try:
        works = oa_works_by_doi(doi_of.values())
    except Budget as e:
        log("OpenAlex budget exhausted — keeping the old citation data.", str(e)[:200])
        sys.exit(0)
    log("OpenAlex: %d of %d DOIs found" % (len(works), len(doi_of)))
    # site DOI sanity check (report only)
    for num, d in sorted(doi_of.items(), reverse=True):
        w = works.get(d)
        # 한국어 저널은 OpenAlex 에 한글 제목, 구글 사이트에는 영문 제목으로 올라 있어 제목 비교가 무의미 → 건너뜀
        if w and not re.search(r"[\uac00-\ud7a3]", w.get("title") or "") and tsim(w.get("title"), by_num[num]["title"]) < 0.6:
            log("   ? #%s DOI %s is \"%s\" in OpenAlex — check the DOI on the Google Site" % (num, d, plain(w.get("title"))[:80]))
            works.pop(d, None)
            rep["site_mismatch"].append((num, d))
    sim_ids = set()
    for w in works.values():
        for a in w.get("authorships") or []:
            nm = ((a.get("author") or {}).get("display_name") or "").strip()
            if SIM_NAME.match(nm) or SIM_NAME.match((a.get("raw_author_name") or "").strip()):
                sim_ids.add(oa_short((a.get("author") or {}).get("id")))
    sim_ids.discard("")
    log("Prof. Sim's OpenAlex author ids:", ", ".join(sorted(sim_ids)))

    # ---- 3) citing works
    citing = {}            # W id → work
    cites_of = defaultdict(list)  # num → [W ids]
    try:
        for num, d in sorted(doi_of.items(), key=lambda kv: -kv[0]):
            w = works.get(d)
            if not w:
                continue
            for cw in oa_citing(oa_short(w["id"]), w["cited_by_count"]):
                cid = oa_short(cw["id"])
                citing.setdefault(cid, cw)
                cites_of[num].append(cid)
    except (Budget, RuntimeError) as e:
        log("OpenAlex stopped while reading citing papers — keeping the old citation data.", str(e)[:200])
        sys.exit(0)
    log("citing papers: %d unique, %d links" % (len(citing), sum(len(v) for v in cites_of.values())))
    src_ids = [oa_short(((cw.get("primary_location") or {}).get("source") or {}).get("id")) for cw in citing.values()]
    sources = oa_sources(src_ids)
    log("journals:", len(sources))

    # ---- 4) Crossref + Semantic Scholar counts
    cr_counts = {}
    for num, d in doi_of.items():
        m = rep["cr"].get(d)
        if m is None:
            m = cr_work(d)
            m = meta_cr(m) if m else None
            time.sleep(0.05)
        if m and m.get("ra") == "crossref" and m.get("count") is not None:
            cr_counts[num] = m["count"]
    s2 = {} if args.no_s2 else s2_batch(doi_of.values())
    log("Semantic Scholar: %d records" % len(s2))

    # ---- 5) citing sentences: Semantic Scholar contexts + Europe PMC full texts
    os.makedirs(CACHE_DIR, exist_ok=True)
    try:
        ctx_cache = json.load(open(CTX_CACHE, encoding="utf-8"))
    except (OSError, ValueError):
        ctx_cache = {}
    contexts = defaultdict(list)  # num → [{w, s, sec, src, intents}]
    doi2w = {clean_doi(cw.get("doi")): cid for cid, cw in citing.items() if cw.get("doi")}
    if not args.no_s2:
        try:
            s2_cache = json.load(open(S2_CACHE, encoding="utf-8"))
        except (OSError, ValueError):
            s2_cache = {}
        t_s2, fetched, left = time.time(), 0, 0
        for num, d in sorted(doi_of.items(), key=lambda kv: -kv[0]):
            r = s2.get(d)
            if not r or not r.get("citationCount"):
                continue
            old = s2_cache.get(d)
            fresh = old and old.get("n") == r["citationCount"] and (TODAY - dt.date.fromisoformat(old.get("at", "2000-01-01"))).days < 14
            if not fresh and time.time() - t_s2 < args.s2_minutes * 60:
                got = []
                for c in s2_citations(r["paperId"], r["citationCount"]):
                    cdoi = clean_doi(((c.get("citingPaper") or {}).get("externalIds") or {}).get("DOI"))
                    ss = [plain(x)[:520] for x in (c.get("contexts") or [])[:3] if len(plain(x)) > 30]
                    if cdoi and ss:
                        got.append({"d": cdoi, "s": ss, "i": c.get("intents") or []})
                old = s2_cache[d] = {"n": r["citationCount"], "at": TODAY.isoformat(), "ctx": got}
                fetched += 1
            elif not fresh:
                left += 1
            for c in (old or {}).get("ctx") or []:
                cid = doi2w.get(c["d"])
                if cid:
                    for x in c["s"]:
                        contexts[num].append({"w": cid, "s": x, "sec": "", "src": "s2", "intents": c["i"]})
        json.dump(s2_cache, open(S2_CACHE, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        log("Semantic Scholar sentences: %d (%d papers refreshed%s)" % (sum(len(v) for v in contexts.values()), fetched,
            ", %d left for the next run" % left if left else ""))
    if not args.no_epmc:
        by_doi = {d: n for n, d in doi_of.items()}
        titles = [(squash(p["title"]), p["num"]) for p in pubs if p.get("title") and len(squash(p["title"])) > 25]
        todo = []
        for cid, cw in citing.items():
            pm = ((cw.get("ids") or {}).get("pmcid") or "")
            if not pm:
                continue
            pmcid = "PMC" + re.sub(r"\D", "", pm.rsplit("/", 1)[-1])
            old = ctx_cache.get(cid)
            # 서버 오류로 못 읽은 전문은 이틀 뒤 다시 시도 (최대 4번)
            if old is None or (old.get("err") and old.get("tries", 1) < 4 and (TODAY - dt.date.fromisoformat(old.get("at", "2000-01-01"))).days >= 2):
                todo.append((cid, pmcid))
        log("Europe PMC: %d citing papers with open full text (%d new)" % (sum(1 for cw in citing.values() if (cw.get("ids") or {}).get("pmcid")), len(todo)))
        fails, t_epmc = 0, time.time()
        for i, (cid, pmcid) in enumerate(todo[:args.epmc_max]):
            if time.time() - t_epmc > args.epmc_minutes * 60:  # 느린 날에는 시간 예산만큼만 — 나머지는 다음 실행에서 (캐시에 누적)
                log("   Europe PMC time budget (%g min) used — %d full texts left for the next run" % (args.epmc_minutes, len(todo) - i))
                break
            x = epmc_fetch(pmcid)
            if x is None:
                fails += 1
                ctx_cache[cid] = {"pmc": pmcid, "ok": False, "err": True, "at": TODAY.isoformat(), "tries": (ctx_cache.get(cid) or {}).get("tries", 0) + 1}
                if fails >= 6:  # Europe PMC 장애 — 이번 실행은 여기까지, 나머지는 다음 실행에서
                    log("   Europe PMC is failing (%d in a row) — the remaining %d full texts wait for the next run" % (fails, len(todo) - i - 1))
                    break
            else:
                fails = 0
                cs = epmc_contexts(x, by_doi, titles)
                ctx_cache[cid] = {"pmc": pmcid, "ok": cs is not None, "at": TODAY.isoformat(),
                                  "ctx": [{"d": doi_of.get(c["n"], ""), "s": c["s"], "sec": c["sec"]} for c in (cs or [])]}
            if i % 50 == 49:
                log("   … %d/%d full texts read" % (i + 1, len(todo)))
                json.dump(ctx_cache, open(CTX_CACHE, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
            time.sleep(0.25)
        json.dump(ctx_cache, open(CTX_CACHE, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
        num_of_doi = {d: n for n, d in doi_of.items()}
        for cid, e in ctx_cache.items():
            if cid not in citing:
                continue
            for c in e.get("ctx") or []:
                n = num_of_doi.get(c.get("d"))
                if n and cid in set(cites_of.get(n, [])):
                    contexts[n].append({"w": cid, "s": c["s"], "sec": c.get("sec") or "", "src": "epmc", "intents": []})
        log("all citing sentences:", sum(len(v) for v in contexts.values()))

    # ---- 6) per-paper analysis
    ifs = if_map_from_site(pubs)
    jcr = jcr_by_issn()

    def src_info(sid):
        s = sources.get(sid) or {}
        name = s.get("display_name") or ""
        st = s.get("summary_stats") or {}
        jj = jcr.get(s.get("issn_l") or "")
        jif = jj["jif"] if jj else ifs.get(journal_key(name))  # data/jcr.js (newest JCR) first, else the lab list's text
        return {"n": name, "pub": s.get("host_organization_name") or "", "if": jif, "il": s.get("issn_l") or "",
                "c2": round(st["2yr_mean_citedness"], 1) if st.get("2yr_mean_citedness") is not None else None,
                "h": st.get("h_index"), "t": s.get("type") or ""}

    summary = {}
    all_years, all_src, all_cc, all_topics, all_fields, all_inst = Counter(), Counter(), Counter(), Counter(), Counter(), Counter()
    uniq_seen = set()
    old_files = set(os.listdir(OUT_DIR)) if os.path.isdir(OUT_DIR) else set()
    new_files = set()
    for num in sorted(doi_of, reverse=True):
        d = doi_of[num]
        w = works.get(d)
        p = by_num[num]
        if not w:
            continue
        ids = list(dict.fromkeys(cites_of.get(num, [])))
        cw = [citing[i] for i in ids]
        years = Counter(c.get("publication_year") for c in cw if c.get("publication_year"))
        cnt = len(ids)  # 화면의 인용 수 = 아래에서 분석하는 인용 문서 수 (OpenAlex 자체 집계는 oac 로 따로 보관)
        pct = w.get("citation_normalized_percentile") or {}
        s2r = s2.get(d) or {}
        ent = {"c": cnt, "oac": w.get("cited_by_count") or 0, "doi": d, "oa": oa_short(w["id"]),
               "k": dict(Counter(kind_of(c.get("type")) for c in cw)), "x": dict(SKIPPED.get(oa_short(w["id"]), {})),
               "y": sorted([[y, n] for y, n in years.items()]),
               "cr": cr_counts.get(num), "s2": s2r.get("citationCount"), "s2i": s2r.get("influentialCitationCount"),
               "fwci": round(w["fwci"], 2) if w.get("fwci") is not None else None,
               "pct": round(pct["value"] * 100, 1) if pct.get("value") is not None else None,
               "top1": bool(pct.get("is_in_top_1_percent")), "top10": bool(pct.get("is_in_top_10_percent"))}
        summary[str(num)] = ent
        if not cw:
            continue
        # detail
        src_c, cc_c, topic_c, field_c, inst_c, inst_name, kw_c = Counter(), Counter(), Counter(), Counter(), Counter(), {}, Counter()
        self_n = review_n = oa_n = 0
        topic_idx, src_idx, wl = {}, {}, []
        mykw = [k for k in kw_names(w)]
        title_terms = mykw
        link_c = Counter()
        for c in cw:
            cid = oa_short(c["id"])
            sid = oa_short(((c.get("primary_location") or {}).get("source") or {}).get("id"))
            if sid and (sources.get(sid) or {}).get("type") == "repository":
                sid = ""  # 학위논문이 올라간 대학 저장소는 '저널'로 세지 않음
            if sid:
                src_c[sid] += 1
            ccs = countries_of(c)
            for x in ccs:
                cc_c[x] += 1
            for iid, (nm, ccode) in insts_of(c).items():
                inst_c[iid] += 1
                inst_name[iid] = (nm, ccode)
            tp = topic_tuple(c)
            if tp:
                topic_c[tp] += 1
                field_c[tp[2]] += 1
            selfc = any(is_sim(a, sim_ids) for a in c.get("authorships") or [])
            self_n += selfc
            rv = (c.get("type") or "") == "review"
            review_n += rv
            isoa = bool((c.get("open_access") or {}).get("is_oa"))
            oa_n += isoa
            ck = [k.lower() for k in kw_names(c)]
            for k in ck:
                kw_c[k] += 1
            hay = " ".join(ck) + " " + plain(c.get("title")).lower()
            for k in title_terms:
                if k.lower() in hay:
                    link_c[k] += 1
            if tp and tp not in topic_idx:
                topic_idx[tp] = len(topic_idx)
            if sid and sid not in src_idx:
                src_idx[sid] = len(src_idx)
            wl.append({"id": cid, "t": plain(c.get("title"))[:260], "y": c.get("publication_year"), "s": src_idx.get(sid, -1),
                       "d": clean_doi(c.get("doi")), "c": c.get("cited_by_count") or 0, "tp": topic_idx.get(tp, -1) if tp else -1,
                       "cc": ccs[:6], "a": first_author(c)[:60], "f": ("S" if selfc else "") + ("R" if rv else "") + ("O" if isoa else "") + ("T" if (c.get("type") or "") == "dissertation" else "")})
            if cid not in uniq_seen:
                uniq_seen.add(cid)
                for x in ccs:
                    all_cc[x] += 1
                if sid:
                    all_src[sid] += 1
                if tp:
                    all_topics[tp] += 1
                    all_fields[tp[2]] += 1
                for iid in insts_of(c):
                    all_inst[iid] += 1
        for y, n in years.items():
            all_years[y] += n
        wl.sort(key=lambda x: (-(x["c"] or 0), -(x["y"] or 0)))
        idx_of = {x["id"]: i for i, x in enumerate(wl)}
        # sentences
        ctx = []
        seen = set()
        for c in contexts.get(num, []):
            k = squash(c["s"])[:120]
            if k in seen or c["w"] not in idx_of or garbled(c["s"]):
                continue
            seen.add(k)
            ctx.append({"w": idx_of[c["w"]], "s": c["s"], "sec": c["sec"], "b": sec_bucket(c["sec"]), "r": role_of(c["s"], c.get("intents")), "src": c["src"]})
        ctx.sort(key=lambda x: (x["src"] != "epmc", -(wl[x["w"]]["c"] or 0)))
        roles = Counter(x["r"] for x in ctx)
        buckets = Counter(x["b"] for x in ctx if x["b"])
        # keywords the citing papers bring in that are not ours
        mine = set(k.lower() for k in mykw)
        new_kw = [[k, n] for k, n in kw_c.most_common(40) if k not in mine and n >= 2][:14]
        det = {
            "num": num, "title": p["title"], "journal": p.get("journal"), "year": p.get("year"), "doi": d, "oa": ent["oa"],
            "count": cnt, "listed": len(wl), "cr": ent["cr"], "s2": ent["s2"], "s2i": ent["s2i"], "fwci": ent["fwci"], "pct": ent["pct"],
            "top1": ent["top1"], "top10": ent["top10"], "years": ent["y"], "self": self_n, "reviews": review_n, "open": oa_n,
            "sources": [dict(src_info(sid), k=src_idx[sid], cnt=src_c[sid]) for sid, _ in sorted(src_c.items(), key=lambda kv: -kv[1])],
            "topics": [{"t": tp[0], "sf": tp[1], "f": tp[2], "cnt": topic_c[tp], "k": topic_idx[tp]} for tp, _ in topic_c.most_common()],
            "fields": field_c.most_common(),
            "countries": cc_c.most_common(),
            "insts": [[inst_name[i][0], inst_name[i][1], n] for i, n in inst_c.most_common(12)],
            "mykw": [[k, link_c.get(k, 0)] for k in mykw],
            "newkw": new_kw,
            "roles": dict(roles), "secs": dict(buckets),
            "ctx": ctx[:120], "nctx": len(ctx),
            "works": wl,
        }
        write_detail(num, det)
        new_files.add("%s.js" % num)
        ent["n"] = len(wl)
        ent["self"] = self_n
        ent["cc"] = len(cc_c)
        ent["nj"] = len(src_c)
        ent["nctx"] = len(ctx)
        ent["tj"] = [src_info(sid)["n"] for sid, _ in src_c.most_common(3)]
        ent["tt"] = [tp[0] for tp, _ in topic_c.most_common(2)]
    for f in old_files - new_files:
        if f.endswith(".js"):
            try:
                os.remove(os.path.join(OUT_DIR, f))
            except OSError:
                pass

    counts = sorted((e["c"] for e in summary.values()), reverse=True)
    h = sum(1 for i, c in enumerate(counts, 1) if c >= i)
    total = sum(counts)
    out = {
        "updated": dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat(),
        "source": "OpenAlex (CC0) · Crossref · Semantic Scholar · Europe PMC",
        "total": total, "h": h, "i10": sum(1 for c in counts if c >= 10),
        "papers_with_data": len(summary), "citing_unique": len(uniq_seen),
        "years": sorted([[y, n] for y, n in all_years.items() if y]),
        "journals": [dict(src_info(sid), cnt=n) for sid, n in all_src.most_common(15)],
        "countries": all_cc.most_common(60), "n_countries": len(all_cc),
        "topics": [{"t": tp[0], "sf": tp[1], "f": tp[2], "cnt": n} for tp, n in all_topics.most_common(12)],
        "fields": all_fields.most_common(),
        "insts": [[None, None, n] for _, n in []],
        "n_journals": len(all_src),
        "papers": summary,
        "unmatched": sorted([n for n in by_num if n not in doi_of], reverse=True),
    }
    # institutions overall need names
    inst_names = {}
    for c in citing.values():
        inst_names.update(insts_of(c))
    out["insts"] = [[inst_names[i][0], inst_names[i][1], n] for i, n in all_inst.most_common(12) if i in inst_names]
    with open(OUT_JS, "w", encoding="utf-8") as f:
        f.write("/* generated by sync/citations.py — citation counts (OpenAlex · Crossref · Semantic Scholar · Europe PMC) */\n")
        f.write("window.NEEL_CITES = " + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n")
    log("total citations %d · h-index %d · i10 %d · papers with data %d · citing papers %d"
        % (total, h, out["i10"], len(summary), len(uniq_seen)))
    log("calls:", dict(STATS), "· done in %.0fs" % (time.time() - t0))


if __name__ == "__main__":
    main()
