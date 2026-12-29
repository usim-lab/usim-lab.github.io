#!/usr/bin/env python3
"""
NEEL Lab website · 연말 결산 자동 생성 (Recap · 연구성과 기사 · 올해의 기록)
-----------------------------------------------------------------
홈페이지에 이미 있는 데이터만으로 data/yearend.js 를 만듭니다. AI API 는 쓰지 않습니다(규칙 집계).

  자동 일정 (한국 시간, 해마다 반복 — 손댈 것 없음)
    12/01  그해 초안 생성 시작. 동기화 때마다 새 논문·발표·수상을 다시 집계 (아직 화면에는 안 나옴)
    12/15  홈 팝업 · 홈 배너 · 뉴스 탭 맨 위에 공개
    01/31  팝업과 홈 배너가 내려가고 숫자가 확정됨
    02/28  뉴스 탭 맨 위에서 내려와 뉴스 목록의 기사로 남음 (주소는 계속 유지)
  공개 전 미리보기:  https://usim-lab.github.io/#/recap-2027   https://usim-lab.github.io/#/news/highlights-2027

  교수님이 연말 문서(.docx)를 주시면
    python3 sync/yearend.py --docx NEEL_Research_Highlights_2027.docx
    → sync/yearend/2027.json 이 생기고, 기사 문장은 그 문서대로, 활동 기록은 자동 집계로 나옵니다.
      영어 문장이 비어 있으면 동기화 때 무료 번역(i18n 과 같은 서버)이 채웁니다. 직접 고쳐도 됩니다.

사용법
  python3 sync/yearend.py                          # data/yearend.js 갱신 (GitHub 가 6시간마다 실행)
  python3 sync/yearend.py --year 2025 --out t.js   # 아무 해나 시험 생성
  python3 sync/yearend.py --check                  # 올해 초안 상태 한 줄
"""
import argparse
import datetime as dt
import difflib
import html
import json
import os
import re
import sys
import urllib.parse
import urllib.request
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, ".."))
SRC = os.path.join(HERE, "yearend")
OUT = os.path.join(ROOT, "data", "yearend.js")
DATES = os.path.join(SRC, "pubdates.json")
KST = dt.timezone(dt.timedelta(hours=9))
FIRST = 2026  # the first year with a recap

# research fields: order = priority when a title fits several; "type" = the closing "NEEL's type of the year"
FIELDS = [
    {"key": "pv", "ko": "태양광 발전 및 영농형 에너지 시스템", "en": "Photovoltaics and agrivoltaic energy systems", "short_ko": "영농형 태양광", "short_en": "Agrivoltaics",
     "re": r"agrivolt|photovoltaic (?!water)|solar cell|perovskite solar|solar module",
     "type": ["햇빛 농부", "The Sunlight Farmer", "햇빛 한 줄기도 놓치지 않고 에너지로 거둔 한 해였습니다.", "A year of harvesting every ray of sunlight."]},
    {"key": "storage", "ko": "차세대 에너지 저장 소재 및 기능성 시스템", "en": "Next-generation energy storage materials and systems", "short_ko": "에너지 저장", "short_en": "Energy storage",
     "re": r"batter(?!y waste)|capacitor|redox flow|iodine conversion|energy storage|anode material|cathode material",
     "type": ["에너지 금고지기", "The Energy Keeper", "더 오래, 더 안전하게 에너지를 담아낸 한 해였습니다.", "A year of keeping energy longer and safer."]},
    {"key": "nitrogen", "ko": "질소화합물 전환 및 고기능성 전기촉매", "en": "Nitrogen conversion and high-performance electrocatalysts", "short_ko": "질소 전환 · 전기촉매", "short_en": "Nitrogen & catalysts",
     "re": r"nitrate|ammonia|nitrogen (?!-?doped)|\bN2\b|N₂|nitrite|CO2|CO₂|carbon dioxide|key reduction reactions",
     "type": ["질소 연금술사", "The Nitrogen Alchemist", "공기와 물속의 질소를 쓸모 있는 것으로 바꾼 한 해였습니다.", "A year of turning nitrogen into something useful."]},
    {"key": "hydrogen", "ko": "수소 생산 및 전기화학적 에너지 변환", "en": "Hydrogen production and electrochemical energy conversion", "short_ko": "수소 · 에너지 변환", "short_en": "Hydrogen & conversion",
     "re": r"hydrogen (?!ation)|\bH2\b|H₂|water[- ](splitting|electroly)|seawater|electrolyzer|electrolyser|oxygen evolution|\bOER\b|\bHER\b|urea|fuel cell|photoelectro|photocatho|photoano|overall water",
     "type": ["수소 탐험가", "The Hydrogen Explorer", "물 한 방울에서 에너지를 꺼내는 길을 넓힌 한 해였습니다.", "A year of finding new ways to draw energy from water."]},
    {"key": "materials", "ko": "첨단 기능성 소재 및 융합 소재과학", "en": "Advanced functional materials and convergent materials science", "short_ko": "기능성 · 융합 소재", "short_en": "Functional materials", "re": r".",
     "type": ["원자 건축가", "The Atom Architect", "보이지 않는 곳까지 설계해 새로운 소재를 지어 올린 한 해였습니다.", "A year of building new materials from the unseen up."]},
]
ORDER = ["hydrogen", "nitrogen", "storage", "materials", "pv"]
PLACES = [("Thailand", "태국"), ("Taiwan", "대만"), ("Hong Kong", "홍콩"), ("China", "중국"), ("Australia", "호주"), ("Japan", "일본"), ("Singapore", "싱가포르"), ("Vietnam", "베트남"), ("Malaysia", "말레이시아"),
          ("Indonesia", "인도네시아"), ("Philippines", "필리핀"), ("India", "인도"), ("USA", "미국"), ("United States", "미국"), ("Canada", "캐나다"), ("Mexico", "멕시코"), ("Brazil", "브라질"), ("United Kingdom", "영국"), ("UK", "영국"),
          ("Germany", "독일"), ("France", "프랑스"), ("Italy", "이탈리아"), ("Spain", "스페인"), ("Portugal", "포르투갈"), ("Netherlands", "네덜란드"), ("Belgium", "벨기에"), ("Switzerland", "스위스"), ("Austria", "오스트리아"),
          ("Sweden", "스웨덴"), ("Norway", "노르웨이"), ("Denmark", "덴마크"), ("Finland", "핀란드"), ("Czech Republic", "체코"), ("Poland", "폴란드"), ("Greece", "그리스"), ("Turkey", "튀르키예"), ("New Zealand", "뉴질랜드"),
          ("United Arab Emirates", "아랍에미리트"), ("UAE", "아랍에미리트"), ("Saudi Arabia", "사우디아라비아")]

norm = lambda s: re.sub(r"[^a-z0-9가-힣]+", "", html.unescape(re.sub(r"<[^>]+>", "", str(s or ""))).lower())
plain = lambda s: re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", str(s or "")))).strip()


def load_js(path):
    try:
        s = open(path, encoding="utf-8").read()
        return json.JSONDecoder().raw_decode(s[s.index("{", s.index("window.")):])[0]
    except (OSError, ValueError):
        return {}


def ymd(text):
    """First date of the given year form in a line: (y, m, d); d = 0 when only the month is known."""
    m = re.search(r"(20\d\d)[./-](\d{1,2})(?:[./-](\d{1,2}))?", str(text or ""))
    return (int(m[1]), int(m[2]), int(m[3] or 0)) if m and 1 <= int(m[2]) <= 12 else None


# ------------------------------------------------------------------ papers
def journal_info(p, jcr, issn_of):
    j = (jcr.get("journals") or {}).get(issn_of.get(str(p["num"]), ""))
    if not j:
        nm = norm(re.sub(r"\s(19|20)\d\d$", "", p.get("journal") or ""))
        j = next((v for v in (jcr.get("journals") or {}).values() if norm(v.get("name")) == nm), None)
    out = {}
    if j and j.get("jif") is not None:
        out["if"] = "%g" % j["jif"]
        m = re.match(r"\s*(\d+)\s*/\s*(\d+)", j.get("rank") or "")
        if m:
            top = (int(m[1]) - .5) / int(m[2]) * 100
            if top <= 50:
                out["top"] = ("%.1f" % top if top < 20 else "%d" % round(top))
            else:
                out["q"] = "Q3" if top <= 75 else "Q4"
    return out


def field_of(title):
    return next(f for f in FIELDS if re.search(f["re"], title + " ", re.I))


def paper_item(p, jcr, issn_of):
    it = {"num": p["num"], "journal": re.sub(r"[\s,]+(19|20)\d\d$", "", p.get("journal") or "").strip(), "title": plain(p.get("title")).strip('"“” ')}
    it.update(journal_info(p, jcr, issn_of))
    it["role"] = "corr" if re.search(r"U[kK] Sim[†‡,\d]*\*", plain(p.get("authors"))) else "co"
    if re.search(r"\breview\b", it["title"], re.I):
        it["review"] = True
    if p.get("cover"):
        it["cover"] = (p.get("cover_info") or {}).get("label") or "Cover"
    if p.get("accepted") and not p.get("doi"):
        it["status"] = "accepted"
    return it


def stats_of(items):
    f = lambda x, k, d: float(x.get(k) or d)
    return [[len(items), "연구논문 (게재 확정 포함)", "Papers, incl. accepted"],
            [sum(f(x, "top", 100) <= 5 for x in items), "JCR 상위 5% 논문", "In JCR top 5% journals"],
            [sum(f(x, "top", 100) <= 10 for x in items), "JCR 상위 10% 논문", "In JCR top 10% journals"],
            [sum(f(x, "if", 0) >= 10 for x in items), "IF 10 이상 논문", "In journals with IF ≥ 10"],
            [sum(1 for x in items if x.get("cover")), "국제학술지 표지 논문", "Journal covers"]]


def cover_image(p, dims):
    """The cover is the portrait picture of a cover paper."""
    imgs = p.get("images") or []
    tall = [i for i in imgs if dims.get(i) and dims[i][1] > dims[i][0] * 1.15]
    return (tall or imgs or [""])[0]


def pub_dates(pubs, offline):
    """Online / issue dates from Crossref (public DOI records), kept in sync/yearend/pubdates.json."""
    try:
        have = json.load(open(DATES, encoding="utf-8"))
    except (OSError, ValueError):
        have = {}
    todo = []
    for p in pubs:
        d = (p.get("doi") or "").split("doi.org/")[-1].lower()
        if d.startswith("10.") and (d not in have or (p.get("cover") and not have[d].get("p"))):
            todo.append(d)
    if todo and not offline:
        iso = lambda x: "-".join("%02d" % v for v in (x or {}).get("date-parts", [[]])[0] or []) if x else ""
        for d in todo[:60]:
            try:
                req = urllib.request.Request("https://api.crossref.org/works/" + urllib.parse.quote(d), headers={"User-Agent": "neel-sync/1.0"})
                m = json.load(urllib.request.urlopen(req, timeout=12))["message"]
            except Exception as e:
                print("   ! crossref %s: %s" % (d, type(e).__name__))
                continue
            online = iso(m.get("published-online"))
            have[d] = {"o": online if len(online) == 10 else iso(m.get("created")), "p": iso(m.get("published-print"))}
        os.makedirs(SRC, exist_ok=True)
        json.dump(have, open(DATES, "w", encoding="utf-8"), ensure_ascii=False, indent=1, sort_keys=True)
    return have


# ------------------------------------------------------------------ activities
def parse_pres(it):
    text = plain(it["text"])
    m = re.match(r'.*["“”]\s*,?\s*(.*)$', text)
    tail = m[1] if m else re.sub(r"^Uk Sim\*?,\s*", "", text)
    d = ymd(it.get("date")) or ymd(tail) or ymd(text)
    parts = [x.strip() for x in tail.split(",") if x.strip()]
    conf = next((x for x in parts if not re.match(r"^20\d\d[.\d~\-–\s]*$", x)), "") if m else ""
    title = re.search(r'["“](.+)["”]', text)
    return {"d": d, "conf": conf, "tail": tail, "title": title[1] if title else "", "invited": bool(it.get("invited")) or "Invited" in (it.get("type") or ""), "num": it["num"]}


def activity(data, year, today, dates, metrics, scholar):
    lim = (today.year, today.month, today.day)
    ok = lambda d: bool(d) and d[0] == year and (d[0], d[1], d[2] or 1) <= lim
    grp = next((y for y in data.get("presentations", {}).get("years", []) if str(y["year"]) == str(year)), {"items": []})
    P, seen = [], set()
    for it in grp["items"]:
        x = parse_pres(it)
        if x["d"] and not ok(x["d"]):
            continue
        k = (norm(x["title"])[:60], norm(x["conf"]))
        if x["title"] and k in seen:  # one talk entered twice
            continue
        seen.add(k)
        P.append(x)
    ups = [u for u in ((data.get("news") or {}).get("updates") or {}).get("items", []) if ok(ymd(u.get("date")))]
    since = ((data.get("news") or {}).get("updates") or {}).get("since", "9999.99")
    months = {m: {"m": m, "papers": [], "ev": []} for m in range(1, 13)}
    ev = lambda d, k, ko, en, href="": months[d[1]]["ev"].append({"k": k, "d": d[2], "ko": ko, "en": en, "href": href})
    busy, confs = {}, 0

    # conferences: the merged news lines (Korean names, award winners) where they exist, else grouped from the list
    for u in ups:
        d = ymd(u["date"])
        if u["kind"] == "conference":
            ko = re.sub(r"에서 연구실 구성원 (\d+)건 발표", r" 발표 \1건", u.get("text_ko") or u["text"])
            en = re.sub(r"^Lab members presented (\d+) works? at (.+?)(?= — | · |$)", lambda m: "%s, %s presentation%s" % (m[2], m[1], "" if m[1] == "1" else "s"), u["text"])
            ev(d, "conference", ko, en, "#/presentation")
            busy.setdefault(d[1], []).append(u.get("n") or 1)
            confs += 1
        elif u["kind"] == "talk":
            strip = lambda s: re.sub(r'\s*["“][^"”]+["”],?\s*', "", re.sub(r"^(심욱 교수|Prof\. Uk Sim) — ", "", s)).strip(" ,")
            ko, en = strip(u.get("text_ko") or u["text"]), strip(u["text"])
            ko = re.sub(r",[^,()]*Rep\.? of Korea(?= \(|$)", "", ko)
            ko = re.sub(r"\s*\(초청강연\)$", " 초청강연", ko)
            ev(d, "talk", ko, en if re.search(r"invited|lecture|seminar", en, re.I) else "Invited talk, " + en, "#/presentation")
        elif u["kind"] in ("award", "academic"):
            cut = lambda t: re.sub(r"\s*,?\s*%d\.\d\d(\.\d\d)?" % year, "", plain(t))
            ev(d, "award", cut(u.get("text_ko") or u["text"]), cut(u["text"]), "#/award")
        elif u["kind"] == "press":
            ev(d, "press", plain(u.get("text_ko") or u["text"]), plain(u["text"]), u.get("link", ""))
    old = {}
    for x in P:
        if x["d"] and "%d.%02d" % x["d"][:2] < since:
            if x["invited"]:
                line = re.sub(r"^20\d\d[.\d~\-–\s]*,\s*", "", x["tail"])
                line = re.sub(r",?\s*20\d\d\.[.\d~\-–]*", "", line)
                ev(x["d"], "talk", line if re.search(r"invited|lecture|seminar", line, re.I) else line + " 초청강연", line if re.search(r"invited|lecture|seminar", line, re.I) else "Invited talk, " + line, "#/presentation")
            elif x["conf"]:
                old.setdefault((x["d"][1], x["conf"]), []).append(x)
    for (m, conf), xs in old.items():
        ev(xs[0]["d"], "conference", "%s 발표 %d건" % (conf, len(xs)), "%s, %d presentation%s" % (conf, len(xs), "" if len(xs) == 1 else "s"), "#/presentation")
        busy.setdefault(m, []).append(len(xs))
        confs += 1

    awards = [a for a in data.get("awards", {}).get("items", []) if str(a.get("year", "")).startswith(str(year))]
    listed = " ".join(norm(e["en"]) for mm in months.values() for e in mm["ev"] if e["k"] == "award")
    for a in awards:  # an award from before the news timeline, when its month is known
        d = ymd(a.get("date")) or ymd(plain(a.get("headline"))) or ymd(plain(" ".join(a.get("details") or [])))
        if ok(d) and "%d.%02d" % d[:2] < since and norm(a["headline"]) not in listed:
            ev(d, "award", plain(a["headline"]), plain(a["headline"]), "#/award")

    dims = data.get("image_dims") or {}
    pubs = [p for p in data["publications"]["items"] if p.get("year") == year]
    early = 0
    for p in pubs:
        rec = dates.get((p.get("doi") or "").split("doi.org/")[-1].lower()) or {}
        d = ymd(rec.get("o"))
        if ok(d):
            months[d[1]]["papers"].append({"n": p["num"], "j": re.sub(r"[\s,]+(19|20)\d\d$", "", p["journal"])})
        elif d and d[0] < year:
            early += 1
        c = ymd(rec.get("p")) if p.get("cover") else None
        if ok(c):
            j = re.sub(r"[\s,]+(19|20)\d\d$", "", p["journal"])
            ev((c[0], c[1], 0), "cover", j + " 표지 선정", "On the cover of " + j, "#/publication#pub-%d" % p["num"])
    rank = {"cover": 0, "award": 1, "talk": 2, "conference": 3, "press": 4}
    for mm in months.values():
        mm["ev"].sort(key=lambda e: (e["d"] or 0, rank[e["k"]]))

    where = []
    for x in P:
        t = x["tail"] if x["title"] else re.sub(r"[–-]\s*Korea", "", x["tail"])
        for en, ko in PLACES:
            if re.search(r"(^|[,(]\s*|\s)%s\s*(,|\)|$)" % re.escape(en), t) and [ko, en] not in where:
                where.append([ko, en])
    ab = lambda k: next((n for y, n in (scholar.get("years") or []) if y == k), 0)
    rv = next((n for y, n in ((metrics.get("reviews") or {}).get("years") or []) if y == year), 0)
    bm = max(busy, key=lambda m: (sum(busy[m]), len(busy[m]))) if busy else 0
    out = {"asof": today.strftime("%Y.%m.%d"), "pres": len(P), "talks": sum(x["invited"] for x in P), "awards": len(awards), "confs": confs,
           "places": where[::-1], "reviews": rv, "early": early,
           "award_list": [{"n": a["num"], "t": re.sub(r"\s*,?\s*%d\.\d\d(\.\d\d)?" % year, "", plain(a["headline"])).strip(), "d": (a.get("date") or "")} for a in awards],
           "months": [mm for mm in months.values() if mm["ev"] or mm["papers"]]}
    if bm and sum(busy[bm]) >= 4:
        out["busy"] = {"m": bm, "pres": sum(busy[bm]), "confs": len(busy[bm])}
    if ab(year) and ab(year - 1):
        out["cites"] = {"n": ab(year), "prev": ab(year - 1), "asof": str(scholar.get("updated", ""))[:10].replace("-", "."), "years": [[y, n] for y, n in scholar["years"] if year - 8 < y <= year]}
    photos = []
    for g in (data.get("neelstagram") or []):
        if g.get("year") == year and not g.get("date_inferred"):
            photos += [i for i in g.get("images", [])[:1] if dims.get(i)]
    if len(photos) >= 4:
        out["photos"] = photos[:9]
    return out


# ------------------------------------------------------------------ one year
def people_of(data):
    prof = [{"ko": "심욱", "en": "Uk Sim"}]
    return prof + [{"ko": re.sub(r"\s*(박사|교수)(님)?$", "", m.get("name_ko") or "") or m["name_en"], "en": m["name_en"]}
                   for g in data.get("members", []) if not re.search("alumni", g["title"], re.I) for m in g["members"]]


def build_year(year, data, today, old, offline=False):
    cur_path = os.path.join(SRC, "%d.json" % year)
    cur = json.load(open(cur_path, encoding="utf-8")) if os.path.exists(cur_path) else None
    end = dt.date(year + 1, 1, 31)
    if old and today > end:  # closed: the numbers of that year no longer move
        return old
    jcr, metrics, scholar = (load_js(os.path.join(ROOT, "data", f)) for f in ("jcr.js", "metrics.js", "scholar.js"))
    pubs = [p for p in data["publications"]["items"] if p.get("year") == year]
    dims = data.get("image_dims") or {}
    byn = {p["num"]: p for p in pubs}
    Y = {"year": year, "auto": not cur, "slug": "news/highlights-%d" % year, "from": "%d-12-15" % year, "until": end.isoformat(), "pin": "%d-02-28" % (year + 1)}
    if cur:
        Y.update({k: v for k, v in cur.items() if not k.startswith("_")})
        for s in Y["sections"]:
            for x in s["items"]:
                if not x.get("num"):  # accepted when the document was written: link it once the publication list has it
                    best = max(pubs, key=lambda p: difflib.SequenceMatcher(None, norm(p["title"]), norm(x["title"])).ratio(), default=None)
                    if best and difflib.SequenceMatcher(None, norm(best["title"]), norm(x["title"])).ratio() > .9:
                        x["num"] = best["num"]
        items = [x for s in Y["sections"] for x in s["items"]]
    else:
        items = [paper_item(p, jcr, metrics.get("papers") or {}) for p in pubs]
        secs = {}
        for x in items:
            secs.setdefault(field_of(x["title"])["key"], []).append(x)
        F = {f["key"]: f for f in FIELDS}
        Y["sections"] = [{"key": k, "ko": F[k]["ko"], "en": F[k]["en"], "short_ko": F[k]["short_ko"], "short_en": F[k]["short_en"], "img": "", "items": secs[k]} for k in ORDER if secs.get(k)]
        Y["date"] = min(today, dt.date(year, 12, 31)).strftime("%Y.%m.%d") if today < dt.date(year, 12, 15) else "%d.12.15" % year
        Y["title_ko"] = Y["title_en"] = "NEEL Research Highlights %d" % year
        Y["sub_ko"], Y["sub_en"] = "숫자와 기록으로 보는 NEEL의 %d년" % year, "NEEL's %d in numbers and records" % year
    Y["stats"] = stats_of(items)
    n5 = Y["stats"]
    cov = [byn[x["num"]] for x in items if x.get("cover") and x.get("num") in byn]
    Y["covers"] = Y.get("covers") or [c for c in (cover_image(p, dims) for p in cov) if c][:5]
    Y["activity"] = A = activity(data, year, today, pub_dates(pubs, offline), metrics, scholar)
    Y["people"] = people_of(data)
    for k, f in (("cover", "cover-%d.jpg" % year), ("cover_tall", "cover-%d-tall.jpg" % year)):
        Y[k] = "assets/year/" + f if os.path.exists(os.path.join(ROOT, "assets", "year", f)) else ""
    top = max(Y["sections"], key=lambda s: len(s["items"]))
    if "type" not in Y:
        t = next((f["type"] for f in FIELDS if f["key"] == top.get("key")), FIELDS[-1]["type"])
        Y["type"] = {"ko": t[0], "en": t[1], "desc_ko": t[2], "desc_en": t[3]}
    if "record" not in Y:  # without a hand-picked record: the paper in the highest-IF journal that has a figure
        best = max((x for x in items if x.get("if") and x["role" if "role" in x else "num"] and byn.get(x["num"], {}).get("images")), key=lambda x: (x.get("role") == "corr", float(x["if"])), default=None)
        if best:
            p = byn[best["num"]]
            flat = [i for i in p["images"] if dims.get(i) and dims[i][0] >= dims[i][1]] or p["images"]
            Y["record"] = {"kind": "paper", "num": best["num"], "journal": best["journal"], "if": best["if"], "title": best["title"], "img": flat[0]}
    if not cur:
        Y["image"] = (Y.get("record") or {}).get("img") or (Y["covers"] or [""])[0]
        js = sorted({x["journal"]: float(x.get("if") or 0) for x in items}.items(), key=lambda t: -t[1])[:6]
        Y["lead_ko"] = ["성균관대학교 성균나노과학기술원(SAINT) 심욱 교수 연구팀(NEEL)은 %d년 국내외 학술지에 논문 %d편을 게재하거나 게재를 확정했습니다." % (year, len(items)),
                        "가장 많이 다룬 분야는 %s(%d편)입니다. JCR 상위 10%% 학술지 논문은 %d편, Impact Factor 10 이상 학술지 논문은 %d편이며, 표지 논문은 %d편입니다." % (top["ko"], len(top["items"]), n5[2][0], n5[3][0], n5[4][0]),
                        "구성원들은 학회 %d곳에 참가했고, 연구실 전체 발표는 %d건입니다. 심욱 교수의 초청강연·세미나가 %d회, 수상이 %d건 있었습니다." % (A["confs"], A["pres"], A["talks"], A["awards"]),
                        "주요 게재 학술지: %s" % ", ".join(j for j, _ in js)]
        Y["lead_en"] = ["In %d the NEEL Research Group, led by Prof. Uk Sim at SKKU SAINT, published or had accepted %d papers." % (year, len(items)),
                        "The largest field was %s (%d papers). %d papers appeared in JCR top 10%% journals, %d in journals with an Impact Factor of 10 or higher, and %d on journal covers." % (top["en"].lower(), len(top["items"]), n5[2][0], n5[3][0], n5[4][0]),
                        "Lab members took part in %d conferences, with %d presentations across the lab. Prof. Sim gave %d invited talks and seminars, and the lab received %d awards." % (A["confs"], A["pres"], A["talks"], A["awards"]),
                        "Selected journals: %s" % ", ".join(j for j, _ in js)]
        Y["note_ko"] = "%s 기준, 홈페이지 데이터로 자동 집계했습니다. 게재 확정 논문을 포함하며 IF와 JCR 순위는 홈페이지에 등록된 최신 JCR 기준입니다." % A["asof"]
        Y["note_en"] = "Compiled automatically from this website as of %s. Includes accepted papers; Impact Factors and ranks follow the latest JCR listed here." % A["asof"]
    return Y


# ------------------------------------------------------------------ docx → sync/yearend/YYYY.json
def docx_lines(path):
    z = zipfile.ZipFile(path)
    x = z.read("word/document.xml").decode("utf-8")
    out = []
    for p in re.findall(r"<w:p[ >].*?</w:p>", x, re.S):
        p = re.sub(r"\s*[\u2028\u2029]\s*", " ", re.sub(r"<w:br[^>]*/>|</w:p>", "\n", p))
        t = html.unescape("".join(m[0] or m[1] for m in re.findall(r"<w:t(?: [^>]*)?>([^<]*)</w:t>|(\n)", p)))
        out += [l.strip() for l in t.split("\n") if l.strip()]
    media = sorted(n for n in z.namelist() if n.startswith("word/media/"))
    return out, (z.read(media[0]), os.path.splitext(media[0])[1]) if media else None


def import_docx(path, year=None):
    L, pic = docx_lines(path)
    m = re.search(r"(20\d\d)", L[0]) or re.search(r"(20\d\d)", os.path.basename(path))
    year = year or int(m[1])
    out = os.path.join(SRC, "%d.json" % year)
    if os.path.exists(out):
        raise SystemExit("%s 이 이미 있습니다. 덮어쓰려면 먼저 그 파일을 옮겨 주세요." % os.path.relpath(out, ROOT))
    key = lambda title: next((f["key"] for f in FIELDS if f["ko"] == title), field_of(title)["key"] if re.search("[a-z]{4}", title) else
                             "pv" if "태양광" in title else "storage" if "저장" in title else "nitrogen" if "질소" in title else "hydrogen" if "수소" in title else "materials")
    F = {f["key"]: f for f in FIELDS}
    secs, vision, lead, sec, unknown = [], [], [], None, []
    first = next(i for i, l in enumerate(L) if re.match(r"^1\. ", l))
    for i, l in enumerate(L):
        h = re.match(r"^(\d)\. (.+)$", l)
        if h:
            sec = {"title": h[2], "items": []}
            secs.append(sec)
        elif l.startswith("관련 논문:"):
            q = re.match(r"관련 논문:\s*(.+?)\s*\((.*)\)$", l)
            it = {"num": None, "ko": L[i - 2], "en": "", "desc_ko": L[i - 1], "desc_en": "", "journal": q[1], "title": L[i + 1]}
            for t in (x.strip() for x in q[2].split(",")):
                if re.match(r"IF ", t): it["if"] = t[3:]
                elif re.match(r"JCR 상위 ", t): it["top"] = re.sub(r"\.0$", "", t[7:].rstrip("%"))
                elif re.match(r"JCR Q", t): it["q"] = t[4:]
                elif t in ("교신", "공동연구"): it["role"] = "corr" if t == "교신" else "co"
                elif t == "Review": it["review"] = True
                elif "Cover" in t: it["cover"] = t.replace(" 선정", "")
                elif t == "Accepted" or "게재 확정" in t: it["status"] = "accepted"
                else: unknown.append(t)
            sec["items"].append(it)
        elif sec is None and i < first and len(l) > 60 and not re.match(r"^[–•-]", l):
            lead.append(l)
        elif sec is not None and not sec["items"] and len(secs) > 1 and not any(x.startswith("관련 논문:") for x in L[i:]) and len(l) > 40:
            if re.search(r"초안|확인용", l[:40]):
                print("   ! 게시 전 확인 문장이라 뺐습니다:", l[:60])
            elif not l.startswith("※") and re.search(r"[가-힣]", l):
                vision.append(l)
    body = [s for s in secs if s["items"]]
    last = next((s for s in secs if not s["items"]), {"title": ""})
    D = {"_source": os.path.basename(path), "from": dt.datetime.now(KST).date().isoformat(), "date": dt.datetime.now(KST).strftime("%Y.%m.%d"),
         "title_ko": L[0], "title_en": L[0], "sub_ko": L[1], "sub_en": "", "image": "", "caption_ko": next((l for l in L[:8] if "이미지" in l), ""), "caption_en": "",
         "lead_ko": lead, "lead_en": [""] * len(lead),
         "sections": [{"key": key(s["title"]), "ko": s["title"], "en": F[key(s["title"])]["en"], "short_ko": F[key(s["title"])]["short_ko"], "short_en": F[key(s["title"])]["short_en"], "img": "", "items": s["items"]} for s in body],
         "vision_title_ko": re.sub(r"^NEEL Research Group의 ", "NEEL의 ", last["title"]), "vision_title_en": "Where NEEL is heading", "vision_ko": vision, "vision_en": [""] * len(vision),
         "note_ko": next((l.lstrip("※ ") for l in L if l.startswith("※")), ""), "note_en": ""}
    if pic:
        rel = "assets/year/%d-concept%s" % (year, pic[1].lower())
        os.makedirs(os.path.join(ROOT, "assets", "year"), exist_ok=True)
        open(os.path.join(ROOT, rel), "wb").write(pic[0])
        D["image"] = rel
    os.makedirs(SRC, exist_ok=True)
    json.dump(D, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("%s: 논문 %d편, 분야 %d개, 소개 %d문단, 맺음말 %d문단%s" % (os.path.relpath(out, ROOT), sum(len(s["items"]) for s in body), len(body), len(lead), len(vision), (" · 모르는 표시: " + ", ".join(unknown)) if unknown else ""))
    return year


def fill_english(endpoint):
    """Empty *_en texts of the imported documents → the site's own free translation worker (same as i18n.py)."""
    for fn in sorted(os.listdir(SRC)) if os.path.isdir(SRC) else []:
        if not re.match(r"^20\d\d\.json$", fn):
            continue
        path = os.path.join(SRC, fn)
        D = json.load(open(path, encoding="utf-8"))
        slots = []

        def walk(o):
            if isinstance(o, list):
                for v in o:
                    walk(v)
            elif isinstance(o, dict):
                for k, v in list(o.items()):
                    if k.endswith("_ko") or k == "ko":
                        e = "en" if k == "ko" else k[:-3] + "_en"
                        if isinstance(v, str) and v and e in o and not o[e]:
                            slots.append((v, o, e))
                        elif isinstance(v, list) and isinstance(o.get(e), list):
                            slots.extend((t, o[e], i) for i, t in enumerate(v) if i < len(o[e]) and not o[e][i])
                    elif isinstance(v, (dict, list)):
                        walk(v)
        walk(D)
        for i in range(0, len(slots), 12):
            part = slots[i:i + 12]
            body = json.dumps({"target": "en", "items": [{"id": str(k), "text": t} for k, (t, _, _) in enumerate(part)]}).encode("utf-8")
            req = urllib.request.Request(endpoint, data=body, method="POST", headers={"Content-Type": "application/json", "X-I18N-Token": os.environ.get("I18N_TOKEN", ""), "Origin": "https://usim-lab.github.io", "User-Agent": "neel-sync/1.0 (+https://usim-lab.github.io)"})
            try:
                for r in json.load(urllib.request.urlopen(req, timeout=120)).get("items", []):
                    if (r.get("text") or "").strip():
                        _, o, e = part[int(r["id"])]
                        o[e] = r["text"].strip()
            except Exception as e:
                print("   ! translation batch failed:", type(e).__name__)
        if slots:
            json.dump(D, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
            print("%s: %d English texts requested" % (fn, len(slots)))


# ------------------------------------------------------------------ main
HEAD = """/* ================================================================
   NEEL Lab website · 연말 결산 (Recap · 연구성과 기사 · 올해의 기록)
   generated by sync/yearend.py — 이 파일을 직접 고치지 마세요.
   기사 문장: sync/yearend/<연도>.json · 끄고 켜기: data/overrides.js 의 "recap"
   ================================================================ */
"""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--docx")
    ap.add_argument("--year", type=int)
    ap.add_argument("--out")
    ap.add_argument("--today", help="YYYY-MM-DD (시험용)")
    ap.add_argument("--offline", action="store_true", help="Crossref 를 조회하지 않음")
    ap.add_argument("--translate", help="비어 있는 영어 문장을 채울 번역 서버 주소")
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()
    today = dt.date.fromisoformat(a.today) if a.today else dt.datetime.now(KST).date()
    if a.check:
        y = today.year
        print("draft %d %s" % (y, "document" if os.path.exists(os.path.join(SRC, "%d.json" % y)) else "auto") if today.month == 12 else "none")
        return
    if a.docx:
        import_docx(a.docx, a.year)
        a.year = None
    if a.translate:
        fill_english(a.translate)
    data = json.load(open(os.path.join(ROOT, "data", "content.json"), encoding="utf-8"))
    out = a.out or OUT
    prev = load_js(OUT).get("years") or {}
    if a.year:
        years = [a.year]
    else:
        years = {int(y) for y in prev} | {int(f[:4]) for f in (os.listdir(SRC) if os.path.isdir(SRC) else []) if re.match(r"^20\d\d\.json$", f)}
        if today.month == 12:
            years.add(today.year)
        if today.month == 1:
            years.add(today.year - 1)
        years = sorted(y for y in years if y >= FIRST)
    built = {}
    for y in years:
        try:
            Y = build_year(y, data, today, None if a.year else prev.get(str(y)), a.offline)
            if not Y["stats"][0][0]:
                raise ValueError("no papers")
            built[str(y)] = Y
        except Exception as e:  # never lose a published year because one run went wrong
            print("   ! %d: %s: %s" % (y, type(e).__name__, e))
            if str(y) in prev:
                built[str(y)] = prev[str(y)]
            elif a.year:
                raise
    if not built:
        print("yearend: nothing to build")
        return
    text = HEAD + "window.NEEL_YEARS = " + json.dumps({"years": built}, ensure_ascii=False, indent=1) + ";\n"
    if not os.path.exists(out) or open(out, encoding="utf-8").read() != text:
        open(out, "w", encoding="utf-8").write(text)
    for y, Y in built.items():
        A = Y["activity"]
        print("yearend %s (%s): 논문 %s · 상위5%% %s · 상위10%% %s · IF10+ %s · 표지 %s | 발표 %d · 강연 %d · 학회 %d · 수상 %d · 해외 %s" % (
            (y, "자동" if Y["auto"] else "문서") + tuple(s[0] for s in Y["stats"]) + (A["pres"], A["talks"], A["confs"], A["awards"], "/".join(p[0] for p in A["places"]) or "-")))


if __name__ == "__main__":
    sys.exit(main())
