"""
Merge sync/feed.json (built by sync/lab_feed.py) into the Google-Site data, called by sync_site.py.

The Google Site stays the main record; the feed only adds what it does not have yet:
  presentations  sheet rows + the professor's calendar talks that are not on the site
                 (same talk = same year-month and the same title, or the same first author and a similar title)
                 → inserted by date, and every presentation renumbered oldest = 1
  roles          session chair / judge lines (calendar + sheet "좌장" notes), not counted as presentations
  awards         sheet award remarks (Best Poster Award …) not on the site + hand-checked additions;
                 every award gets a category (conference / academic / pi / research)
  publications   newly accepted papers from feed_seed.json, until the Google Site lists the same title
  news.press     SAINT news posts and additions not on the site
  courses_now    this year's classes from the calendar; new course names join the SKKU course list
Each added item carries src = sheet | calendar | saint | seed, so it can always be told apart.
"""
import difflib
import html
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))


def _norm(s):
    return re.sub(r"[^a-z0-9가-힣]+", " ", str(s or "").lower()).strip()


def _key(name):
    return re.sub(r"[^a-z]", "", str(name or "").lower())


def _title_of(text):
    m = re.search(r'["“”]([^"“”]{8,})["“”]', text)
    return m.group(1) if m else text


def _ym(text):
    m = re.search(r"(20\d\d|19\d\d)\s*[.\-/]\s*(\d{1,2})(?:\s*[.\-/]\s*(\d{1,2}))?", text)
    if not m:
        return None
    return (int(m.group(1)), int(m.group(2)), int(m.group(3) or 0))


def _first_author(text):
    return _key(re.split(r",| and ", text, 1)[0])


def _ko2en(data):
    """Korean member name → English name, from the members page."""
    out = {}
    for g in data.get("members") or []:
        for m in g.get("members", []):
            ko = re.sub(r"\s*박사\s*$", "", m.get("name_ko") or "").strip()
            if ko and m.get("name_en"):
                out.setdefault(ko, m["name_en"])
    return out


def _person(name, ko2en):
    name = re.sub(r"\d+$", "", str(name or "")).strip()
    if re.search(r"[가-힣]", name):
        return "Uk Sim" if name == "심욱" else ko2en.get(name, "")
    # "Subramani SURENDRAN" → "Subramani Surendran"
    return " ".join(w if not w.isupper() or len(w) <= 3 else w.capitalize() for w in name.split())


def _authors(r, ko2en):
    """Sheet author cell → the site's style: English names, no affiliation digits, no empty slots."""
    a = str(r.get("authors") or "").strip()
    if not a:
        return _person(r.get("presenter"), ko2en)
    names = [x.strip() for x in re.split(r",|\band\b", a) if x.strip()]
    if any(re.search(r"[가-힣]", x) for x in names):
        en = [(_person(x.rstrip("*"), ko2en) + ("*" if x.endswith("*") else "")) if re.search(r"[가-힣]", x) else x for x in names]
        if all(e.strip("*") for e in en):
            names = en
        else:
            return a  # a name not on the members page: keep the sheet's own writing
    out = []
    for x in names:
        star = "*" if "*" in x else ""
        x = re.sub(r"[\d*]+$", "", x.replace("*", "").strip()).strip()
        x = " ".join(w.capitalize() if (w.isupper() and len(w) > 1 and w.isalpha()) else w for w in x.split())
        if re.fullmatch(r"uk\s*sim", x, re.I):
            x = "Uk Sim"
        if x:
            out.append(x + star)
    return ", ".join(out)


# ------------------------------------------------------------------ presentations
def _fix_conf(s):
    return (s.replace("Prime 2024", "PRiME 2024").replace("ECS 247 Meeting", "247th ECS Meeting")
             .replace("244th ECS Meeting The Electrochemical Society", "244th ECS Meeting"))


def _merge_presentations(data, feed, ko2en, log):
    P = data.get("presentations")
    if not P or not P.get("years"):
        return 0
    site = [(y["year"], it) for y in P["years"] for it in y["items"]]
    index = []
    for gy, it in site:
        d = _ym(it["text"]) or (gy, 0, 0)
        index.append((_norm(_title_of(it["text"])), _norm(it["text"]), d, _first_author(it["text"]), it))
    conf_of = {}  # sheet rows added in this run → their conference: the same talk at another venue is its own entry

    def on_site(title, year, month, first, pool, conf=None):
        t = _norm(title)
        cn = _norm(_fix_conf(conf or ""))
        for st, full, d, fa, it in pool:
            if d[0] != year:
                continue
            if conf and id(it) in conf_of and conf_of[id(it)] != conf:
                continue
            if month and d[1] and abs(d[1] - month) > 1:
                # the sheet can carry a wrong month: the same title at the same named event is still one talk
                if not (len(t) > 25 and t[:40] in full and len(cn) > 12 and cn in full):
                    continue
            if len(t) > 25 and t[:40] in full:
                return True
            r = difflib.SequenceMatcher(None, t, st).ratio()
            if r >= 0.85 or (r >= 0.5 and first and first == fa):
                return True
        return False

    added = []
    for r in feed.get("sheet", []):
        first = _key(re.split(r",| and ", r["authors"], 1)[0])
        if on_site(r["title"], r["year"], r.get("month"), first, index, r["conf_en"]):
            continue
        conf = _fix_conf(r["conf_en"])
        who = _authors(r, ko2en)
        text = '%s"%s", %s, %s%s' % ((who + ", ") if who else "", r["title"], r["date"], conf, (", " + r["country"]) if r.get("country") else "")
        it = {"num": 0, "type": "Invited Conference Presentation" if r["invited"] else "Conference Presentation",
              "html": html.escape(text, quote=False), "text": text, "invited": bool(r["invited"]), "year": r["year"],
              "src": "sheet", "fmt": r.get("fmt", ""), "date": r["date"]}
        added.append(it)
        # the same talk listed twice in the sheet for one conference (e.g. a draft title) must not come in twice
        conf_of[id(it)] = r["conf_en"]
        index.append((_norm(r["title"]), _norm(text), (r["year"], r.get("month") or 0, 0), first, it))

    for t in (feed.get("calendar") or {}).get("talks", []):
        if t.get("skip") or not t.get("date"):
            continue
        y, mo = int(t.get("year") or str(t["date"])[:4]), t.get("month")
        day = (_ym(t["date"]) or (0, 0, 0))[2]
        text = t.get("text") or ""
        # words that only say "a university": two universities in one month are two talks
        toks = _conf_tokens(text) - {"invited", "talk", "lecture", "seminar", "hydrogen", "university", "national", "department", "school", "institutes",
                                     "science", "engineering", "technology", "advanced"}
        # already listed as the professor's talk that month: same day, or the same venue named
        dup = any(fa == "uksim" and d[0] == y and mo and d[1] == mo and ((day and d[2] == day) or (toks & set(full.split())))
                  for _, full, d, fa, it in index)
        if dup:
            continue
        src = t.get("src", "calendar")
        if not text.startswith("Uk Sim") and src == "calendar":  # a mail row names its own presenter
            text = "Uk Sim, %s, %s" % (text, t["date"])
        it = {"num": 0, "type": t.get("type") or "Invited Seminar", "html": html.escape(text, quote=False), "text": text,
              "invited": bool(t.get("invited", True)), "year": y, "src": src, "fmt": "", "date": t["date"]}
        if t.get("text_ko"):
            it["text_ko"] = t["text_ko"]
        added.append(it)
        index.append((_norm(text), _norm(text), (y, mo or 0, 0), "uksim", it))

    if added:
        years = {y["year"]: y for y in P["years"]}
        for it in added:
            if it["year"] not in years:
                years[it["year"]] = {"year": it["year"], "items": []}
            years[it["year"]]["items"].append(it)
        for y in years.values():  # newest first; an entry without a month keeps the place of the one before it
            prev, keyed = (y["year"], 13, 0), []
            for i, it in enumerate(y["items"]):
                d = _ym(it.get("date") or "") or _ym(it["text"])
                k = d if (d and d[0] == y["year"] and d[1]) else prev
                prev = k
                keyed.append((k, i, it))
            keyed.sort(key=lambda x: (-x[0][0], -x[0][1], -x[0][2], x[1]))
            y["items"] = [it for _, _, it in keyed]
        P["years"] = sorted(years.values(), key=lambda y: -(y["year"] or 0))
        n = sum(len(y["items"]) for y in P["years"])
        for y in P["years"]:
            for it in y["items"]:
                it["num"] = n
                n -= 1
        P["count"] = sum(len(y["items"]) for y in P["years"])

    # session chair / judge roles
    roles, seen = [], set()
    for r in (feed.get("calendar") or {}).get("roles", []):
        if r.get("skip") or not r.get("date"):
            continue
        ev = r.get("event") or re.sub(r"(^|\s)(욱|심욱)(\s|$)", " ", r.get("raw", "")).strip()
        roles.append({"date": r["date"], "year": int(r["year"]), "who": r.get("who", "Uk Sim"), "role": r.get("role", "Session Chair"), "event": ev, "src": r.get("src", "calendar")})
        seen.add((r["year"], _norm(ev)[:20]))
    by_conf = {}
    for r in feed.get("sheet", []):
        if r.get("chair"):
            by_conf.setdefault((r["year"], r["conf_en"]), []).append(r)
    for (y, conf), rows in by_conf.items():
        # only the professor's own row says who chaired; "좌장" on student rows does not
        if not any(re.search(r"심욱|uk\s*sim", r["presenter"], re.I) for r in rows):
            continue
        if (y, _norm(conf)[:20]) in seen:
            continue
        roles.append({"date": rows[0]["date"], "year": y, "who": "Uk Sim", "role": "Session Chair", "event": _fix_conf(conf), "src": "sheet"})
    roles.sort(key=lambda r: str(r["date"]), reverse=True)
    P["roles"] = roles
    log("   feed → presentations +%d (sheet %d, calendar %d), roles %d" % (
        len(added), sum(1 for a in added if a["src"] == "sheet"), sum(1 for a in added if a["src"] == "calendar"), len(roles)))
    return len(added)


# ------------------------------------------------------------------ publications
def _merge_publications(data, feed, log):
    """Papers the lab asked to post before the Google Site lists them (feed_seed.json additions.publications).
    Same title already on the Google Site → the Google Site's entry stays and this one is ignored."""
    P = data.get("publications")
    if not P or not P.get("items"):
        return 0
    import doimap
    dois = doimap.load()
    have = {doimap.tkey(p.get("title")) for p in P["items"]}
    add = []
    for x in (feed.get("additions") or {}).get("publications", []):
        k = doimap.tkey(x["title"])
        if k in have:
            continue
        have.add(k)
        doi = x.get("doi", "")
        status = "Accepted" if x.get("accepted") else ""
        it = {"num": max(p["num"] for p in P["items"] + add) + 1, "images": list(x.get("images", [])), "group": x["year"],
              "authors": html.escape(x["authors"], quote=False), "title": x["title"], "title_html": html.escape('"%s"' % x["title"], quote=False),
              "journal_html": "<b><i>%s</i></b><i>, %d%s</i>" % (html.escape(x["journal"], quote=False), x["year"], ", " + status if status else ""),
              "journal_text": "%s, %d%s" % (x["journal"], x["year"], ", " + status if status else ""), "journal": x["journal"], "year": x["year"],
              "doi": doi, "pdf": "", "links": [], "impact": x.get("impact", ""), "accepted": bool(x.get("accepted")), "in_press": False,
              "publisher": x.get("publisher", ""), "ack": list(x.get("ack", [])), "notes": [], "news": [], "cover": False, "extra_html": [],
              "src": x.get("src", "seed"), "date": x.get("date", "")}
        doimap.apply([it], dois)
        add.append(it)
    if add:
        P["items"] = sorted(P["items"] + add, key=lambda p: -p["num"])
        P["count"], P["max_num"] = len(P["items"]), max(p["num"] for p in P["items"])
        # "2026 (28 In preparation, 30 Submitted, 167-141 Accepted)" → the accepted range ends at the newest paper
        for g in P.get("groups") or []:
            top = max([a["num"] for a in add if a["group"] == g.get("year")] or [0])
            if top:
                new = re.sub(r"\b(\d+)(\s*-\s*\d+\s*Accepted)", lambda m: str(max(top, int(m.group(1)))) + m.group(2), g["label"])
                if P.get("header") == g["label"]:
                    P["header"] = new
                g["label"] = new
    log("   feed → publications +%d" % len(add))
    return len(add)


# ------------------------------------------------------------------ awards
_GENERIC = set("korean korea society institute conference meeting spring fall annual international the and for of on in materials "
               "rep global summer winter workshop symposium division".split())


def _conf_tokens(s):
    """Distinctive words of a conference name: GCIM, KPVS, powder, metallurgy, photovoltaic …"""
    return {w for w in _norm(s).split() if len(w) >= 4 and not w.isdigit() and w not in _GENERIC}


def award_category(a):
    h = a.get("headline", "")
    if a.get("category"):
        return a["category"]
    if re.match(r"\s*Uk Sim\b", h):
        return "pi"
    if re.search(r"scholarship|fellowship|qualification|exam|URP|Undergraduate Research|Integrated Course|Brain Korea|BK21|Support Project|Research Team|Travel Grant", h, re.I):
        return "academic"
    if re.search(r"poster|presentation|oral", h, re.I):
        return "conference"
    return "research"


def _merge_awards(data, feed, ko2en, log):
    A = data.get("awards")
    if not A or "items" not in A:
        return 0
    items = A["items"]
    def entry(a):
        det = " ".join(re.sub(r"<[^>]+>", "", d) for d in (a.get("details") or []))
        return (str(a.get("year", "")), _key(a.get("headline", "")), _norm(det + " " + a.get("headline", "")), _norm(_title_of(det)) if det else "")
    known = [entry(a) for a in items]
    new = []
    for r in feed.get("sheet", []):
        if not r.get("award"):
            continue
        who = _person(r["presenter"], ko2en) or _person(re.split(r",| and ", r["authors"], 1)[0], ko2en)
        if not who:
            continue
        t = _norm(r["title"])
        dup = False
        ctoks = _conf_tokens(r["conf_en"] + " " + r.get("org", "") + " " + r.get("conf", ""))
        for y, hk, body, bt in known:
            if str(r["year"]) not in y:
                continue
            sim = difflib.SequenceMatcher(None, t, bt).ratio() if bt else 0
            if sim >= 0.8 or (len(t) > 25 and t[:40] in body):  # the same poster, whoever the site names
                dup = True
                break
            if _key(who) and _key(who) not in hk:
                continue
            # same person, same year: a similar title (drafts differ) or the same conference
            if sim >= 0.5 or (ctoks & set(body.split())):
                dup = True
                break
        if dup:
            continue
        conf = _fix_conf(r["conf_en"])
        cite = '%s, "%s", %s, %s%s' % (r["authors"], r["title"], r["date"], conf, (", " + r["country"]) if r.get("country") else "")
        a = {"num": 0, "year": str(r["year"]), "headline": "%s. %s, %s" % (who, r["award"], conf), "details": [html.escape(cite, quote=False)],
             "images": [], "recipient": who, "src": "sheet", "date": r["date"]}
        a["headline_html"] = "<b>%s</b>" % html.escape(a["headline"], quote=False)
        new.append(a)
        known.append((a["year"], _key(a["headline"]), _norm(cite), t))
    for x in (feed.get("additions") or {}).get("awards", []):
        hk = _key(x["headline"])
        if any(k == hk for _, k, _, _ in known):
            continue
        a = {"num": 0, "year": str(x["year"]), "headline": x["headline"], "headline_html": "<b>%s</b>" % html.escape(x["headline"], quote=False),
             "details": list(x.get("details", [])), "images": list(x.get("images", [])), "recipient": x.get("recipient", ""), "src": x.get("src", "seed"), "date": x.get("date", ""), "category": x.get("category", "")}
        if x.get("source"):
            a["source"] = x["source"]
        if x.get("headline_ko"):
            a["headline_ko"] = x["headline_ko"]
        new.append(a)
    if new:
        def ykey(a):
            m = re.match(r"(\d{4})", str(a.get("year", "")))
            return int(m.group(1)) if m else 0
        new.sort(key=lambda a: (ykey(a), str(a.get("date", ""))), reverse=True)
        out = []
        for a in items:  # each new award goes in front of the first site award of an older year … or the same year
            while new and ykey(new[0]) >= ykey(a):
                out.append(new.pop(0))
            out.append(a)
        out.extend(new)
        n = len(out)
        for a in out:
            a["num"] = n
            n -= 1
        A["items"] = out
        A["count"] = len(out)
    for a in A["items"]:
        a["category"] = award_category(a)
    added = sum(1 for a in A["items"] if a.get("src"))
    log("   feed → awards +%d" % added)
    return added


# ------------------------------------------------------------------ news
def _merge_news(data, feed, log):
    N = data.get("news")
    if not isinstance(N, dict):
        return 0
    press = N.setdefault("press", [])
    add = 0
    for x in list(feed.get("saint") or []) + list((feed.get("additions") or {}).get("press", [])):
        if any(p.get("url") == x["url"] or _norm(p.get("title"))[:30] == _norm(x["title"])[:30] for p in press):
            continue
        press.append({"date": x.get("date", ""), "title": x["title"], "url": x["url"], "src": x.get("src", "seed")})
        add += 1
    press.sort(key=lambda p: p.get("date") or "", reverse=True)
    log("   feed → press +%d" % add)
    return add


def _merge_articles(data, feed, log):
    """Hand-added news articles (title, photos, body, source) go in front of the Google Site's, newest first."""
    N = data.get("news")
    if not isinstance(N, dict):
        return 0
    arts = N.setdefault("articles", [])
    add = []
    # "weight": -1 keeps an item behind the others whatever its date (the first recent one is the big card on top of News)
    for x in sorted((feed.get("additions") or {}).get("articles", []), key=lambda a: (a.get("weight", 0), a.get("date", "")), reverse=True):
        if any(_norm(a.get("title"))[:30] == _norm(x["title"])[:30] or (x.get("source") and a.get("source") == x["source"]) for a in arts):
            continue
        art = {"title": x["title"], "images": list(x.get("images", [])), "body": list(x.get("body", [])),
               "source": x.get("source", ""), "date": x.get("date", ""), "src": x.get("src", "seed")}
        for k in ("source_ko", "source_en"):  # link label when the source is related coverage, not the article itself
            if x.get(k):
                art[k] = x[k]
        add.append(art)
    N["articles"] = add + arts
    log("   feed → articles +%d" % len(add))
    return len(add)


# ------------------------------------------------------------------ courses
def _merge_courses(data, feed, log):
    cal = feed.get("calendar") or {}
    names = cal.get("course_names") or {}
    now = []
    for c in cal.get("classes", []):
        now.append({"term": c["term"], "level": c["level"], "name_ko": c["name"], "name_en": names.get(c["name"], c["name"]),
                    "style_ko": c.get("style", ""), "style_en": names.get(c.get("style", ""), c.get("style", "")), "when": c.get("when", "")})
    now.sort(key=lambda c: (-int(c["term"][:4]), 0 if c["term"].endswith("Fall") else 1, c["level"] != "UG"))
    data["courses_now"] = now
    # a calendar course missing from the SKKU list joins it
    skku = next((g for g in data.get("courses") or [] if "Sungkyunkwan" in g.get("institution", "")), None)
    if skku:
        for c in now:
            lvl_name = "Undergraduate" if c["level"] == "UG" else "Graduate"
            lvl = next((l for l in skku["levels"] if l["name"] == lvl_name), None)
            if lvl is None:
                continue
            have = [_norm(x) for x in lvl["courses"]]
            base = _norm(re.sub(r"\s*\(.*\)", "", c["name_en"]))
            if not any(base in h or h in base for h in have):
                lvl["courses"].append(c["name_en"])
    log("   feed → courses_now %d" % len(now))


# ------------------------------------------------------------------ SKKU-era news timeline
SINCE = "2026.03"  # the lab moved to SKKU SAINT in March 2026
CONF_KO = {"GCIM 2026": "GCIM 2026 (한국재료학회)", "NANO KOREA 2026": "나노코리아 2026", "ENGE 2026": "ENGE 2026",
           "WCPEC-9 / GPVC 2026": "WCPEC-9 / GPVC 2026", "Electrosynthesis Workshop 2026": "Electrosynthesis Workshop 2026",
           "PRICM 12": "PRICM 12"}
SOC_KO = {"KPVS": "한국태양광발전학회", "KSES": "한국태양에너지학회", "KCerS": "한국세라믹학회", "KECS": "한국전기화학회",
          "KIM": "대한금속·재료학회", "MRS-K": "한국재료학회", "KSIEC": "한국공업화학회", "KHNES": "한국수소및신에너지학회", "KPMI": "한국분말재료학회"}


def _conf_ko(conf):
    m = re.match(r".*\((KPVS|KSES|KCerS|KECS|KIM|MRS-K|KSIEC|KHNES|KPMI)\) (\d{4}) (Spring|Fall) Meeting$", conf)
    if m:
        return "%s %s %s" % (SOC_KO[m.group(1)], m.group(2), "춘계학술대회" if m.group(3) == "Spring" else "추계학술대회")
    return CONF_KO.get(conf, conf)


def _ym_str(*texts):
    for t in texts:
        d = _ym(str(t or ""))
        if d and 1 <= d[1] <= 12:
            return "%d.%02d" % (d[0], d[1]) + (".%02d" % d[2] if d[2] else "")
    return ""


def _updates(data, feed, ko2en, log):
    ups = []
    en2ko = {v: k for k, v in ko2en.items()}
    # 1) conferences lab members presented at (the sheet lists every one), with the awards won there
    groups = {}
    for r in feed.get("sheet", []):
        ym = "%d.%02d" % (r["year"], r["month"]) if r.get("month") else ""
        if ym and ym >= SINCE:
            groups.setdefault(_fix_conf(r["conf_en"]), []).append(r)
    conf_awards = set()
    for conf, rows in groups.items():
        if all(r.get("invited") for r in rows):  # the professor's own invited talk: listed below as a talk
            continue
        dates = sorted(str(r["date"]) for r in rows)
        # the Google Site names the exact days of an event; the sheet only a (sometimes wrong) month
        cn = _norm(conf)
        for it in (it for y in data.get("presentations", {}).get("years", []) if str(y["year"]) == dates[0][:4] for it in y["items"]):
            sd = _ym(it["text"]) if it.get("src") != "sheet" and len(cn) > 12 and cn in _norm(it["text"]) else None
            if sd and sd[1]:
                dates = ["%d.%02d" % (sd[0], sd[1])]
                break
        cm = _ym(dates[0])
        winners = []
        toks = _conf_tokens(conf)
        for a in data.get("awards", {}).get("items", []):
            if a.get("category") != "conference" or not str(a.get("year", "")).startswith(dates[0][:4]):
                continue
            # where it was won: the award line minus the quoted poster title, in the same month (±1)
            det = re.sub(r"<[^>]+>", "", " ".join(a.get("details") or []))
            am = _ym(det) or _ym(a.get("date") or "")
            if not (am and cm and am[0] == cm[0] and abs(am[1] - cm[1]) <= 1):
                continue
            body = _norm(re.sub(r'["“”][^"“”]*["“”]', " ", a.get("headline", "") + " " + det))
            if toks & set(body.split()):
                who = re.split(r"[.,]", a["headline"], 1)[0].strip()
                winners.append(who)
                conf_awards.add(a["num"])
        n, talks = len(rows), sum(1 for r in rows if r.get("fmt") == "Oral")
        place = rows[0].get("country") or ""
        en = "Lab members presented %d work%s at %s%s" % (n, "s" if n > 1 else "", conf, (" (%s)" % place) if place and place != "Rep. of Korea" else "")
        ko = "%s에서 연구실 구성원 %d건 발표" % (_conf_ko(conf), n)
        if talks:
            en += " — %d oral" % talks
            ko += " (구두 %d건)" % talks
        if winners:
            en += " · Award winners: " + ", ".join(winners)
            ko += " · 수상: " + ", ".join(en2ko.get(w, w) for w in winners)
        ups.append({"date": dates[0][:7], "kind": "conference", "text": en, "text_ko": ko, "page": "presentation", "n": n, "awards": len(winners)})
    # 2) the professor's talks (invited, seminars, lectures)
    for y in data.get("presentations", {}).get("years", []):
        for it in y["items"]:
            if not (it.get("invited") or "Invited" in (it.get("type") or "")):
                continue
            ym = _ym_str(it.get("date"), it["text"])
            if not ym or ym[:7] < SINCE:
                continue
            body = re.sub(r"^Uk Sim\*?,\s*", "", it["text"])
            body = re.sub(r",\s*20\d\d[.\d~\-–]*", "", body).strip(", ")
            ko = it.get("text_ko") or (re.sub(r"^Invited Talk,?\s*", "", body) + " 초청강연" if body.startswith("Invited Talk")
                                       else re.sub(r"^Invited Lecture,?\s*", "", body) + " 초청강의" if body.startswith("Invited Lecture")
                                       else body + " (초청강연)")
            ups.append({"date": ym, "kind": "talk", "text": "Prof. Uk Sim — " + body, "text_ko": "심욱 교수 — " + ko, "page": "presentation"})
    # 3) awards (conference awards already sit on their conference line)
    for a in data.get("awards", {}).get("items", []):
        if str(a.get("year", ""))[:4] < SINCE[:4] or a["num"] in conf_awards:
            continue
        ym = _ym_str(a.get("date"), a.get("headline"), *(a.get("details") or []))
        if not ym or ym[:7] < SINCE:  # an award without a month may be from before the move: Awards page only
            continue
        h = re.sub(r"<[^>]+>", "", a["headline"])
        u = {"date": ym, "kind": "academic" if a.get("category") == "academic" else "award", "text": h, "page": "award", "link": a.get("source", "")}
        if a.get("headline_ko"):
            u["text_ko"] = a["headline_ko"]
        ups.append(u)
    # 4) journal covers
    for p in data.get("publications", {}).get("items", []):
        if p.get("cover") and int(p.get("year") or 0) >= int(SINCE[:4]):
            when = "2026.11" if "smll.202600060" in (p.get("doi") or "") else str(p["year"])
            t = re.sub(r"<[^>]+>", "", p.get("title") or "").strip('" ')
            ups.append({"date": when, "kind": "cover", "text": "Journal cover — %s: \"%s\"" % (p.get("journal"), t),
                        "text_ko": "%s 표지 선정 — \"%s\"" % (p.get("journal"), t), "page": "publication", "link": p.get("doi", ""), "num": p["num"]})
    # 5) press
    for x in (data.get("news") or {}).get("press", []):
        if (x.get("date") or "")[:7].replace("-", ".") >= SINCE:
            ups.append({"date": x["date"].replace("-", "."), "kind": "press", "text": x["title"], "link": x.get("url", "")})
    by_year = {}
    for p in data.get("publications", {}).get("items", []):
        if int(p.get("year") or 0) >= int(SINCE[:4]):
            c = by_year.setdefault(str(p["year"]), {"papers": 0, "covers": 0})
            c["papers"] += 1
            c["covers"] += 1 if p.get("cover") else 0
    order = {"conference": 1, "award": 2, "academic": 2, "talk": 3, "cover": 4, "press": 5}
    ups.sort(key=lambda u: (u["date"][:7] if len(u["date"]) >= 7 else u["date"] + ".00", u["date"], -order.get(u["kind"], 9)), reverse=True)
    data.setdefault("news", {})["updates"] = {"since": SINCE, "items": ups, "years": by_year}
    log("   feed → news updates %d" % len(ups))


def merge(data, log=print):
    path = os.path.join(HERE, "feed.json")
    if not os.path.exists(path):
        return
    feed = json.load(open(path, encoding="utf-8"))
    ko2en = _ko2en(data)
    _merge_publications(data, feed, log)
    _merge_presentations(data, feed, ko2en, log)
    _merge_awards(data, feed, ko2en, log)
    _merge_news(data, feed, log)
    _merge_articles(data, feed, log)
    _merge_courses(data, feed, log)
    _updates(data, feed, ko2en, log)
    data.setdefault("meta", {})["feed"] = {"updated": feed.get("updated", ""), "sources": feed.get("sources", {})}
