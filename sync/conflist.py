#!/usr/bin/env python3
"""The lab sheet's '진행 학회 리스트' tab → conferences with dates, deadlines and the professor's invited talks.

The tab is kept by hand: year sections ("2026", "2027", … then "지난 학회 정보" with the year in column B of a
year's first row), and columns 구분 | Conference | Attendee | (note) | Abstract deadline | Pre-registration |
Date | Location | Activities | Registration Price | Topic Title | Link. Dates are written many ways:
"8/23~27", "10/31~11/5", "12/14-18", "5/20 ~ 22", "7.23 ~ 28", "26.03.30", "~24/02/23 17시 (제출완료)",
"~2/14 (~2/19 연장)", "Oral: 3/16 … / Poster: 5/5", real date cells. Anything that cannot be read is left out
(never guessed); the raw cell text always goes along in the event description.

Used by lab_feed.py for two things:
  - the professor's invited talks (Attendee/Activities say 심욱 + invited/초청, not 취소) → homepage presentations
  - every conference, abstract deadline and pre-registration deadline → the 'NEEL 학회 일정' calendar
    (through the NEEL 메일 수집 Apps Script; nothing of this list is written to this public repo).
"""
import datetime as dt
import hashlib
import re

TAB = "진행 학회 리스트"
HEAD = {"구분": "scope", "Conference": "name", "Attendee": "attendee", "Abstract deadline": "abstract",
        "Pre-registration": "prereg", "Date": "date", "Location": "location", "Activities": "activities",
        "Topic Title": "topic", "Link or URL": "link"}
PROF = re.compile(r"심\s*욱|Uk\s*Sim", re.I)
INVITED = re.compile(r"invited|초청|keynote|plenary|기조", re.I)
CANCEL = re.compile(r"취소|cancel", re.I)
ORGANIZER = re.compile(r"(심\s*욱|Uk\s*Sim)\s*\(\s*(organi[sz]er|오거나이저)[^)]*\)\s*(?:/\s*)?([^/\n]*)", re.I)
ATTENDED_BY = re.compile(r"참석자\s*:?\s*([^\n/]*)")  # "invited speaker: 심욱 (초청일 …), 참석자 홍길동": someone else went


def s(v):
    if v is None:
        return ""
    if isinstance(v, float) and v.is_integer():
        v = int(v)
    return str(v).strip()


def _date(y, m, d):
    try:
        return dt.date(y, m, d)
    except ValueError:
        return None


def event_range(cell, year):
    """'8/23~27' → (2026-08-23, 2026-08-27); '10/31~11/5'; '11/29~12/4'; '12/28~1/3' crosses the year."""
    if isinstance(cell, (dt.datetime, dt.date)):
        # a "2/27" typed into the sheet becomes a date of the year it was typed in: keep month/day, take the section's year
        a = _date(year, cell.month, cell.day) if year else None
        return (a, a) if a else None
    t = s(cell).replace("–", "-").replace("〜", "~").split("\n")[0]  # "4/22~26\nVirtual: 5/7~9": the meeting itself
    t = re.sub(r"^\s*(\d{1,2})-(\d{1,2})\s*~", r"\1/\2~", t)  # "3-30~31"
    m = re.match(r"^\s*(\d{1,2})\s*[/.]\s*(\d{1,2})\s*(?:[~\-]\s*(?:(\d{1,2})\s*[/.]\s*)?(\d{1,2}))?\s*$", t)
    if not m or not year:
        return None
    m1, d1 = int(m.group(1)), int(m.group(2))
    a = _date(year, m1, d1)
    if not a:
        return None
    if not m.group(4):
        return a, a
    m2 = int(m.group(3)) if m.group(3) else m1
    b = _date(year + (1 if m2 < m1 else 0), m2, int(m.group(4)))
    if not b or b < a or (b - a).days > 31:  # "10/26~25": a typo — keep the first day only
        return a, a
    return a, b


def deadline(cell, start):
    """The last date in a deadline cell that is not after the conference start (extensions come later)."""
    if not start:
        return None
    if isinstance(cell, (dt.datetime, dt.date)):  # same typed-date year issue: the latest such day not after the start
        for y in (start.year, start.year - 1):
            x = _date(y, cell.month, cell.day)
            if x and x <= start:
                return x
        return None
    t = s(cell)
    if not t:
        return None
    found = []
    # 26.03.30 / 24/02/23 / 2026-09-16 (two- or four-digit year first)
    for m in re.finditer(r"(?<!\d)((?:20)?\d{2})\s*[./\-]\s*(\d{1,2})\s*[./\-]\s*(\d{1,2})(?!\d)", t):
        y = int(m.group(1))
        found.append(_date(y + 2000 if y < 100 else y, int(m.group(2)), int(m.group(3))))
    rest = re.sub(r"(?<!\d)((?:20)?\d{2})\s*[./\-]\s*(\d{1,2})\s*[./\-]\s*(\d{1,2})(?!\d)", " ", t)
    rest = re.sub(r"\d{1,2}\s*:\s*\d{2}", " ", rest)  # times
    for m in re.finditer(r"(?<![\d.])(\d{1,2})\s*[/.]\s*(\d{1,2})(?![\d.])", rest):  # 2/14, 4.14 (no year)
        mo, d = int(m.group(1)), int(m.group(2))
        x = _date(start.year, mo, d)
        if x and x > start:
            x = _date(start.year - 1, mo, d)
        found.append(x)
    found = [x for x in found if x and x <= start and (start - x).days <= 400]
    return max(found) if found else None


def parse(wb):
    """Rows of the tab → list of conferences (dicts). wb: an openpyxl workbook (data_only)."""
    if TAB not in wb.sheetnames:
        return None
    ws = wb[TAB]
    col, year, out = None, None, []
    for r in ws.iter_rows(values_only=True):
        r = list(r)
        cells = [s(c) for c in r]
        if "Conference" in cells and "Date" in cells:  # a header row (repeated per section)
            col = {HEAD[c]: i for i, c in enumerate(cells) if c in HEAD}
            continue
        if col is None:
            continue
        b = cells[1] if len(cells) > 1 else ""
        my = re.match(r"^(20\d\d)(\.0)?$", b)
        if my:
            year = int(my.group(1))
        name = cells[col["name"]] if col.get("name") is not None and col["name"] < len(cells) else ""
        if not name:
            continue
        get = lambda k: r[col[k]] if col.get(k) is not None and col[k] < len(r) else None
        rng = event_range(get("date"), year)
        start, end = rng if rng else (None, None)
        att, act = s(get("attendee")), s(get("activities"))
        prof_text = " ".join(x for x in (att, act) if PROF.search(x))
        went = ATTENDED_BY.search(att)
        org = ORGANIZER.search(att + "\n" + act)
        out.append({
            "year": year, "scope": next((x for x in cells[1:4] if x in ("국내", "국제")), ""),
            "name": re.sub(r"\s+", " ", name), "attendee": att, "activities": act,
            "location": re.sub(r"\s+", " ", s(get("location"))), "link": s(get("link")),
            "date_raw": s(get("date")), "start": start, "end": end,
            "abstract_raw": s(get("abstract")), "abstract": deadline(get("abstract"), start),
            "prereg_raw": s(get("prereg")), "prereg": deadline(get("prereg"), start),
            "important": "중요" in att,
            # the professor's own invited talk: invited, not cancelled, and not "참석자 <someone else>"
            "prof_invited": bool(prof_text and INVITED.search(prof_text) and not CANCEL.search(prof_text)
                                 and not (went and not PROF.search(went.group(1)))),
            "prof_organizer": org.group(3).strip(" ,") if org else None,
        })
    return out


def key(c, kind):
    return hashlib.sha256(("%s|%s|%s" % (kind, c["start"], c["name"].lower())).encode("utf-8")).hexdigest()[:16]


SYMPOSIUM_TAB = "Symposium"


def symposiums(wb):
    """The 'Symposium' tab: "2025 3rd quarter Neel symposium (25.09.26)" titles → (date, title, talks text)."""
    if SYMPOSIUM_TAB not in wb.sheetnames:
        return []
    out, cur = [], None
    for r in wb[SYMPOSIUM_TAB].iter_rows(values_only=True):
        cells = [s(c) for c in r]
        line = " ".join(c for c in cells if c)
        m = re.search(r"(.*symposium.*?)\(\s*(\d{2})\s*\.\s*(\d{1,2})\s*\.\s*(\d{1,2})\s*\)", line, re.I)
        if m:
            d = _date(2000 + int(m.group(2)), int(m.group(3)), int(m.group(4)))
            cur = {"date": d, "title": re.sub(r"\s+", " ", m.group(1)).strip(), "lines": []} if d else None
            if cur:
                out.append(cur)
            continue
        if cur and len(cells) > 4 and re.match(r"^\d+(\.0)?$", cells[1]) and cells[3]:
            cur["lines"].append("%s %s%s" % (cells[2], cells[3], (" — " + cells[4][:80]) if cells[4] else ""))
    return out


def calendar_events(confs, since, deadlines_since=None, symp=()):
    """Conferences from `since` on, abstract / pre-registration deadlines from `deadlines_since` on, NEEL symposiums."""
    ev, keys = [], set()
    deadlines_since = deadlines_since or since
    for sy in symp:
        if sy["date"] >= since:
            k = hashlib.sha256(("symposium|%s" % sy["date"]).encode()).hexdigest()[:16]
            ev.append({"key": k, "title": "[NEEL 심포지엄] %s" % sy["title"], "start": sy["date"].isoformat(), "end": sy["date"].isoformat(),
                       "location": "", "description": "\n".join(sy["lines"] + ["출처: NEEL 공용 시트 '%s' 탭 (자동)" % SYMPOSIUM_TAB])})
    for c in confs:
        if not c["start"] or c["end"] < since:
            continue
        star = "★ " if c["important"] else ""
        desc = "\n".join(x for x in [
            ("구분: " + c["scope"]) if c["scope"] else "",
            ("참석: " + c["attendee"]) if c["attendee"] else "",
            ("일정(원문): " + c["date_raw"]),
            ("초록 마감(원문): " + c["abstract_raw"]) if c["abstract_raw"] else "",
            ("사전등록(원문): " + c["prereg_raw"]) if c["prereg_raw"] else "",
            ("활동: " + c["activities"]) if c["activities"] else "",
            c["link"], "출처: NEEL 공용 시트 '%s' 탭 (자동)" % TAB] if x)
        if key(c, "conf") in keys:  # the same conference written twice
            continue
        keys.add(key(c, "conf"))
        ev.append({"key": key(c, "conf"), "title": "%s[학회] %s" % (star, c["name"]), "start": c["start"].isoformat(),
                   "end": c["end"].isoformat(), "location": c["location"], "description": desc})
        for kind, label in (("abstract", "초록 마감"), ("prereg", "사전등록 마감")):
            d = c[kind]
            if d and d >= deadlines_since:
                ev.append({"key": key(c, kind), "title": "%s[%s] %s" % (star, label, c["name"]), "start": d.isoformat(),
                           "end": d.isoformat(), "location": "", "description": desc})
    return ev


def invited_talks(confs, name_en=None):
    """The professor's invited talks → lab_feed calendar-style talks (src 'conflist').
    name_en(name, year, month) gives the homepage's English conference name (Korean society names)."""
    talks = []
    for c in confs:
        if not c["prof_invited"] or not c["start"]:
            continue
        a, b = c["start"], c["end"]
        date = a.strftime("%Y.%m.%d") + ("" if a == b else "-" + (b.strftime("%d") if (a.year, a.month) == (b.year, b.month) else b.strftime("%m.%d")))
        name = re.sub(r"\s*\(.*?\)\s*$", "", c["name"]).strip()  # "… (에너지재료 분과)" → conference name only
        ko = name
        if name_en:
            name = name_en(name, a.year, a.month)
        place = c["location"] if re.search(r"[A-Za-z]", c["location"]) else ""
        text = "Uk Sim, Invited Talk, %s%s, %s" % (name, (", " + place) if place else "", date)
        talks.append({"src": "conflist", "date": date, "year": a.year, "month": a.month, "invited": True,
                      "type": "Invited Conference Presentation", "text": text, "text_ko": "%s 초청강연" % ko})
    return talks


def roles(confs, name_en=None):
    """'심욱 (Organizer) / <symposium>' → the professor's organizer roles, in lab_feed's role shape."""
    out = []
    for c in confs:
        if c["prof_organizer"] is None or not c["start"]:
            continue
        a = c["start"]
        name = re.sub(r"\s*\(.*?\)\s*$", "", c["name"]).strip()
        if name_en:
            name = name_en(name, a.year, a.month)
        sym = c["prof_organizer"]
        out.append({"src": "conflist", "date": a.strftime("%Y.%m.%d"), "year": a.year, "who": "Uk Sim", "role": "Symposium Organizer",
                    "event": ("Symposium \u201c%s\u201d, %s" % (sym, name)) if sym else name})
    return out
