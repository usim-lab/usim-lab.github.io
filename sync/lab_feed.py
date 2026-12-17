#!/usr/bin/env python3
"""
NEEL lab feed — what the Google Site does not list yet, from the lab's own records.

Sources (each optional; a failing source keeps its last good data in sync/feed.json):
  1. Lab shared Google Sheet, tab "NEEL-학회발표" (link-shared → xlsx export, no login; id in env LAB_SHEET_ID):
     every conference presentation since 2022 + award remarks (Best Poster Award …) + session-chair notes.
  2. NEEL Google Calendar: the calendar's private iCal address in env NEEL_CALENDAR_ICS
     (owner: Calendar settings → "iCal 형식의 비공개 주소"; stored as a GitHub secret).
     Only the professor's own talks ("욱 … 초청강연/발표/강의"), session chair/judge roles and
     class entries ("[학부수업] …", "[대학원수업] …") are taken. Leave, meetings, deadlines and
     hosted seminars never leave the calendar.
     Without the secret, sync/feed_seed.json (read once from the calendar, hand-checked) is used.
  3. SAINT news board (saint.skku.edu/05_01): posts whose title names the professor or the lab.
  4. sync/feed_seed.json "additions": hand-checked items with a source (e.g. a TSQE result).

Output: sync/feed.json — merged into data/content.json by sync_site.py (merge_feed).

usage: python3 sync/lab_feed.py            (CI runs it before sync_site.py)
"""
import datetime as dt
import html
import io
import json
import os
import re
import sys
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
FEED = os.path.join(HERE, "feed.json")
SEED = os.path.join(HERE, "feed_seed.json")
# the lab sheet is shared by link and holds much more than presentations: its id never goes in this public repo
SHEET_ID = os.environ.get("LAB_SHEET_ID", "").strip()
SHEET_TAB = "NEEL-학회발표"
UA = "Mozilla/5.0 (NEEL lab site sync; +https://usim-lab.github.io)"


def log(*a):
    print(*a, flush=True)


def get(url, timeout=60):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


# ---------------------------------------------------------------- names
COUNTRY = {"대한민국": "Rep. of Korea", "한국": "Rep. of Korea", "미국": "USA", "중국": "China", "일본": "Japan",
           "프랑스": "France", "캐나다": "Canada", "독일": "Germany", "홍콩": "Hong Kong", "태국": "Thailand",
           "호주": "Australia", "대만": "Taiwan", "싱가포르": "Singapore", "영국": "UK", "스페인": "Spain"}
SOCIETY = [  # Korean society name → English (order matters: longer first)
    (r"한국태양광발전학회", "Korea Photovoltaic Society (KPVS)"),
    (r"한국태양에너지학회", "Korean Solar Energy Society (KSES)"),
    (r"한국세라믹학회", "Korean Ceramic Society (KCerS)"),
    (r"한국전기화학회|전기화학회", "Korean Electrochemical Society (KECS)"),
    (r"대한금속\s*[.·]?\s*재료학회", "Korean Institute of Metals and Materials (KIM)"),
    (r"한국재료학회", "Materials Research Society of Korea (MRS-K)"),
    (r"한국공업화학회", "Korean Society of Industrial and Engineering Chemistry (KSIEC)"),
    (r"한국수소\s*및\s*신에너지학회|수소에너지학회", "Korean Hydrogen and New Energy Society (KHNES)"),
    (r"한국분말재료학회", "Korean Powder Metallurgy & Materials Institute (KPMI)"),
    (r"나노코리아", "NANO KOREA"),
]


def conf_en(name, year, month):
    """Sheet conference name → English, without the bracketed member names the sheet sometimes adds."""
    s = re.sub(r"\s+", " ", str(name or "")).strip()
    s = re.sub(r"\s*\(([가-힣]{2,3}(,\s*[가-힣]{2,3})*)\)\s*", " ", s).strip()  # "(진욱)" = who went, not part of the name
    s = s.replace("Converegence", "Convergence").replace("Photocoltaic", "Photovoltaic")
    s = re.sub(r"\(한국재료학회\)", "", s).strip()
    if s == "130th General Meeting":
        return "Korean Chemical Society 130th General Meeting"
    if not re.search(r"[가-힣]", s):
        return s
    soc = next((en for pat, en in SOCIETY if re.search(pat, s)), None)
    if not soc:
        return s
    if soc == "NANO KOREA":
        return "NANO KOREA %s" % year
    season = "Spring" if re.search(r"춘계", s) else "Fall" if re.search(r"추계", s) else ("Spring" if (month or 6) <= 6 else "Fall")
    return "%s %s %s Meeting" % (soc, year, season)


def ym_of(v, fallback_year):
    """'2026.03' / 2026.1 (Excel ate the 0 → Oct) / '2026-10-01 00:00:00' / '2026.08.02~04' → ('2026.03', 2026, 3)."""
    s = str(v or "").strip()
    m = re.match(r"^(20\d\d)[.\-/ ]\s*(\d{1,2})(?:[.\-/ ]\s*(\d{1,2}))?(.*)$", s)
    if not m:
        y = fallback_year
        return ("%s" % y if y else "", y, None)
    y, mo = int(m.group(1)), int(m.group(2))
    if re.fullmatch(r"20\d\d\.1", s):
        mo = -1  # "2025.1": January as typed, or October whose 0 the sheet dropped — read_sheet decides from the row order
    rest = (m.group(4) or "").strip()
    if m.group(3) and not re.match(r"\d\d:\d\d", rest):  # a day given (not an Excel time)
        day = "%s.%02d.%02d" % (y, mo, int(m.group(3)))
        r2 = re.match(r"^[~\-–]\s*(\d{1,2})$", rest)
        return (day + ("-%02d" % int(r2.group(1)) if r2 else ""), y, mo)
    return ("%s.%02d" % (y, mo), y, mo)


# ---------------------------------------------------------------- 1. sheet
def read_sheet():
    if not SHEET_ID:
        log("   ! LAB_SHEET_ID not set → sheet skipped (last data kept)")
        return None
    try:
        import openpyxl
    except ImportError:
        log("   ! openpyxl missing → sheet skipped (pip install openpyxl)")
        return None
    raw = get("https://docs.google.com/spreadsheets/d/%s/export?format=xlsx" % SHEET_ID, timeout=120)
    import warnings
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        wb = openpyxl.load_workbook(io.BytesIO(raw), data_only=True, read_only=True)
    if SHEET_TAB not in wb.sheetnames:
        log("   ! sheet tab %r not found" % SHEET_TAB)
        return None
    rows = list(wb[SHEET_TAB].iter_rows(values_only=True))
    # header: the row holding "학술대회명" names the conference columns; the row above it the rest
    hi = next((i for i, r in enumerate(rows) if any(str(c or "").strip() == "학술대회명" for c in r)), None)
    if hi is None:
        log("   ! sheet header not found")
        return None
    top = [str(c or "").replace("\n", " ") for c in rows[hi - 1]]
    sub = [str(c or "").strip() for c in rows[hi]]

    def col(pred, row):
        return next((i for i, c in enumerate(row) if pred(c)), None)
    C = {
        "conf": col(lambda c: c == "학술대회명", sub), "country": col(lambda c: c == "개최국가", sub),
        "date": col(lambda c: c == "개최연월", sub), "org": col(lambda c: c == "주관기관", sub),
        "title": col(lambda c: "발표논문명" in c, top), "authors": col(lambda c: "총 저자 성명" in c or "총저자성명" in c, top),
        "presenter": col(lambda c: "발표자" in c, top), "ptype": col(lambda c: "발표구분" in c, top),
        "note": col(lambda c: "비고" in c, top), "kind": col(lambda c: "구분" in c and "발표" not in c, top),
    }
    if any(v is None for k, v in C.items() if k in ("conf", "date", "title", "authors")):
        log("   ! sheet columns changed:", C)
        return None
    out, year, prev_mo = [], None, 0
    for r in rows[hi + 1:]:
        cells = [c if c not in ("",) else None for c in r]
        if not any(cells):
            continue
        first = str(cells[0] or "").strip()
        if re.fullmatch(r"(19|20)\d\d(\.0)?", first) and not any(cells[1:]):
            year, prev_mo = int(float(first)), 0
            continue
        g = lambda k: (str(cells[C[k]]).strip() if C[k] is not None and C[k] < len(cells) and cells[C[k]] is not None else "")
        title = re.sub(r"\s+", " ", g("title")).strip()
        if not title or not g("conf"):
            continue
        date, y, mo = ym_of(cells[C["date"]], year)
        y = y or year
        if not y:
            continue
        if mo == -1:  # rows run oldest → newest within a year: after any later month it can only be October
            mo = 10 if prev_mo >= 2 else 1
            date = "%d.%02d" % (y, mo)
        if mo:
            prev_mo = mo
        note = re.sub(r"\s+", " ", g("note"))
        ptype = g("ptype")
        out.append({
            "src": "sheet", "date": date, "year": y, "month": mo,
            "conf": re.sub(r"\s+", " ", g("conf")), "conf_en": conf_en(g("conf"), y, mo),
            "country": COUNTRY.get(g("country"), g("country")), "org": g("org"),
            "title": title, "authors": re.sub(r"\s+", " ", g("authors")).strip(" ,"),
            "presenter": g("presenter"),
            "fmt": "Oral" if re.search(r"구두|oral|초청", ptype, re.I) else "Poster" if re.search(r"포스터|poster", ptype, re.I) else "",
            "invited": bool(re.search(r"초청|invited|keynote|plenary", ptype + " " + note, re.I)),
            "chair": bool(re.search(r"좌장", note)),
            "award": award_name(note),
        })
    log("   sheet: %d presentations (%s)" % (len(out), ", ".join("%d:%d" % (y, sum(1 for o in out if o["year"] == y)) for y in sorted({o["year"] for o in out}, reverse=True))))
    return out


def award_name(note):
    if not note:
        return ""
    if re.search(r"양송\s*포스터", note):
        return "Yangsong Poster Excellence Award"
    if re.search(r"삼성전기", note):
        return "Samsung Electro-Mechanics Poster Award"
    if re.search(r"포스터\s*우수상", note):
        return "Excellent Poster Award"
    m = re.search(r"(Best [A-Za-z ]*?Award|[A-Za-z ]+Award)", note)
    return m.group(1).strip() if m else ""


# ---------------------------------------------------------------- 2. calendar
TALK = re.compile(r"초청\s*강연|초청\s*발표|초청\s*강의|초청강연|invited|keynote|plenary|기조\s*강연|발표|강연|강의|세미나|talk", re.I)
NOT_TALK = re.compile(r"욱\s*초청|host|주최|미팅|회의|마감|제출|준비|접수|등록|자료|송부|연차|휴가|위촉식|심사위원회", re.I)
INVITED = re.compile(r"초청|invited|keynote|plenary|기조\s*강연", re.I)
ME = re.compile(r"(^|[\s\[/(])(욱|심욱|Uk)(?=[\s\]/),]|$)")
CLASS = re.compile(r"^\s*\[(학부|대학원)\s*수업\]\s*([^:/]+?)\s*(?::\s*([^/]+))?\s*(?:/.*)?$")


def parse_ics(text):
    """Minimal iCalendar reader: VEVENT DTSTART / DTEND / SUMMARY / RRULE (weekly classes)."""
    text = re.sub(r"\r?\n[ \t]", "", text)  # unfold
    evs = []
    for blk in re.findall(r"BEGIN:VEVENT(.*?)END:VEVENT", text, re.S):
        f = {}
        for line in blk.strip().splitlines():
            k, _, v = line.partition(":")
            f[k.split(";")[0]] = v
            if k.startswith("DTSTART"):
                f["_tz"] = k
        s = f.get("SUMMARY", "").replace("\\,", ",").replace("\\;", ";").replace("\\n", " ").strip()
        d = f.get("DTSTART", "")
        m = re.match(r"(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d))?", d)
        if not m or f.get("STATUS", "") == "CANCELLED":
            continue
        start = dt.datetime(*map(int, m.groups()[:3]), *(int(x) for x in m.groups()[3:] if x is not None))
        if d.endswith("Z"):
            start += dt.timedelta(hours=9)  # → KST
        evs.append({"start": start, "allday": m.group(4) is None, "sum": s, "rrule": f.get("RRULE", "")})
    return evs


def from_calendar(events):
    talks, roles, classes = [], [], {}
    for e in events:
        s, st = e["sum"], e["start"]
        cm = CLASS.match(s)
        if cm:
            if re.search(r"휴강|수업\s*x|중간고사|기말고사", s, re.I):
                continue
            term = "%d %s" % (st.year, "Spring" if st.month <= 7 else "Fall")
            key = (term, cm.group(2).strip())
            c = classes.setdefault(key, {"term": term, "level": "UG" if cm.group(1) == "학부" else "G", "name": cm.group(2).strip(),
                                         "style": (cm.group(3) or "").strip(), "slots": {}})
            if not e["allday"]:
                slot = "%s %02d:%02d" % ("MON TUE WED THU FRI SAT SUN".split()[st.weekday()], st.hour, st.minute)
                c["slots"][slot] = c["slots"].get(slot, 0) + 1
            continue
        if not ME.search(s):
            continue
        if re.search(r"좌장|session chair|심사", s, re.I) and not NOT_TALK.search(s):
            roles.append({"src": "calendar", "date": st.strftime("%Y.%m.%d"), "year": st.year, "who": "Uk Sim", "raw": s})
            continue
        if TALK.search(s) and not NOT_TALK.search(s):
            talks.append({"src": "calendar", "date": st.strftime("%Y.%m.%d"), "year": st.year, "month": st.month, "raw": s})
    out_cls = []
    for c in classes.values():
        slots = sorted(c.pop("slots").items(), key=lambda x: -x[1])
        c["when"] = slots[0][0] if slots else ""
        out_cls.append(c)
    return talks, roles, out_cls


def clean_talk(raw):
    """Calendar wording → a short public line ('욱 한밭대 초청강의' → '한밭대 초청강의')."""
    s = ME.sub(" ", raw)
    s = re.sub(r"\[[^\]]*\]", " ", s)
    s = re.sub(r"\s*/\s*(오전|오후).*$", "", s)
    return re.sub(r"\s+", " ", s).strip(" /,")


# ---------------------------------------------------------------- 3. SAINT news
NEWS_HIT = re.compile(r"심욱|Uk\s*Sim|NEEL|닐\s*사이언스", re.I)


def saint_news(pages=2):
    found = []
    for p in range(1, pages + 1):
        t = get("https://saint.skku.edu/05_01?page=%d" % p).decode("utf-8", "replace")
        for num, label in re.findall(r'<a[^>]+href="https://saint\.skku\.edu/05_01/(\d+)[^"]*"[^>]*>([\s\S]*?)</a>', t):
            title = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", label))).strip()
            if title and NEWS_HIT.search(title) and not any(f["url"].endswith("/" + num) for f in found):
                found.append({"src": "saint", "title": title, "url": "https://saint.skku.edu/05_01/" + num})
    for f in found:  # post date from the article page
        try:
            a = get(f["url"]).decode("utf-8", "replace")
            m = re.search(r"Date\s*</strong>\s*<strong[^>]*>\s*(\d\d)-(\d\d)-(\d\d)", a) or re.search(r"(\d\d)-(\d\d)-(\d\d)\s+\d\d:\d\d", a)
            f["date"] = "20%s-%s-%s" % m.groups() if m else ""
        except Exception as e:
            f["date"] = ""
            log("   ! saint article", f["url"], e)
    log("   saint news: %d" % len(found))
    return found


# ---------------------------------------------------------------- main
def main():
    old = {}
    if os.path.exists(FEED):
        try:
            old = json.load(open(FEED, encoding="utf-8"))
        except Exception:
            old = {}
    seed = json.load(open(SEED, encoding="utf-8")) if os.path.exists(SEED) else {}
    feed = {"updated": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%MZ"), "sources": {}}

    try:
        pres = read_sheet()
        if pres is None:
            raise RuntimeError("sheet unreadable")
        feed["sheet"] = pres
        feed["sources"]["sheet"] = "ok"
    except Exception as e:
        log("   ! sheet failed, keeping last data:", e)
        feed["sheet"] = old.get("sheet", [])
        feed["sources"]["sheet"] = "kept (%s)" % e

    ics = os.environ.get("NEEL_CALENDAR_ICS", "").strip()
    cal = seed.get("calendar", {})
    if ics:
        try:
            talks, roles, classes = from_calendar(parse_ics(get(ics).decode("utf-8", "replace")))
            known = {o["raw"] for o in cal.get("talks", []) if o.get("raw")}
            new, held = [], []
            for t in talks:
                if t["raw"] in known:
                    continue  # hand-checked already (kept wording, or skip)
                if INVITED.search(t["raw"]):  # an explicit invited talk goes on the site by itself
                    new.append(dict(t, text="Uk Sim, %s, %s" % (clean_talk(t["raw"]), t["date"]), type="Invited Seminar"))
                else:  # "욱 발표", "욱 강의" … could be internal: a person adds it to feed_seed.json
                    held.append(t)
            have = {(c["term"], c["name"]) for c in classes}
            cal = dict(cal, talks=cal.get("talks", []) + new,
                       classes=classes + [c for c in cal.get("classes", []) if (c["term"], c["name"]) not in have])
            # held items are only counted: the repo and its CI logs are public, the calendar is not
            feed["sources"]["calendar"] = ("ics: %d new invited talks, %d classes; %d talk-like and %d chair/judge entries not published "
                                           "(add them to sync/feed_seed.json to publish)" % (len(new), len(classes), len(held), len(roles)))
        except Exception as e:
            log("   ! calendar failed, using seed:", e)
            feed["sources"]["calendar"] = "seed (%s)" % e
    else:
        feed["sources"]["calendar"] = "seed (no NEEL_CALENDAR_ICS secret)"
    feed["calendar"] = cal

    try:
        feed["saint"] = saint_news()
        feed["sources"]["saint"] = "ok"
    except Exception as e:
        log("   ! SAINT news failed, keeping last data:", e)
        feed["saint"] = old.get("saint", [])
        feed["sources"]["saint"] = "kept (%s)" % e

    feed["additions"] = seed.get("additions", {})
    json.dump(feed, open(FEED, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    log("feed →", FEED, json.dumps(feed["sources"], ensure_ascii=False))
    return 0  # a source that is down keeps its last data; it never stops the site sync


if __name__ == "__main__":
    sys.exit(main())
