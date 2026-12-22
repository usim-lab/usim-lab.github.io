#!/usr/bin/env python3
"""
NEEL lab feed — what the Google Site does not list yet, from the lab's own records.

Sources (each optional; a failing source keeps its last good data in sync/feed.json):
  1. Lab shared Google Sheet, tab "NEEL-학회발표" (link-shared → xlsx export, no login; id in env LAB_SHEET_ID):
     every conference presentation since 2022 + award remarks (Best Poster Award …) + session-chair notes.
  2. NEEL Google Calendar: the calendar's private iCal address in env NEEL_CALENDAR_ICS
     (owner: Calendar settings → "iCal 형식의 비공개 주소"; stored as a GitHub secret).
     The address is an Apps Script web app in a lab member's Google account ("NEEL 홈페이지 캘린더 연동",
     read-only) that already exports only the professor's own talks / chair / judge lines and class entries.
     Every seminar, lecture or talk of the professor ("욱 … 세미나/강연/강의/발표") goes on the site by itself;
     project evaluations (발표평가), kick-offs, checks, hosting, info sessions and internal workshops do not.
     Conference session-chair / poster-judge lines go to the chair box; thesis and project reviews do not.
     Leave, meetings, deadlines and hosted seminars never leave the calendar.
     Hand-checked wording for past entries lives in sync/feed_seed.json, keyed by rkey() = a hash of the calendar line,
     so no calendar text is ever committed.
  3. SAINT news board (saint.skku.edu/05_01): posts whose title names the professor or the lab.
  4. sync/feed_seed.json "additions": hand-checked items with a source (e.g. a TSQE result).
  5. the same sheet's '진행 학회 리스트' tab (conflist.py): the professor's invited talks written there
     ("심욱 (Invited)", "invited speaker: 심욱", "심욱 (초청강연)"; not when 취소).
  6. 'NEEL 메일 수집' sheet (env NEEL_INBOX_URL): rows a person ticked '게시' after the private neel-inbox job
     read them from NAVER WORKS mail. Talks, chair/judge roles and awards; nothing unticked leaves the sheet.

Output: sync/feed.json — merged into data/content.json by sync_site.py (merge_feed).

usage: python3 sync/lab_feed.py            (CI runs it before sync_site.py)
"""
import datetime as dt
import hashlib
import html
import io
import json
import os
import re
import sys
import urllib.request

import conflist

HERE = os.path.dirname(os.path.abspath(__file__))
FEED = os.path.join(HERE, "feed.json")
SEED = os.path.join(HERE, "feed_seed.json")
# the lab sheet is shared by link and holds much more than presentations: its id never goes in this public repo
SHEET_ID = os.environ.get("LAB_SHEET_ID", "").strip()
SHEET_TAB = "NEEL-학회발표"
UA = "Mozilla/5.0 (NEEL lab site sync; +https://usim-lab.github.io)"


def safe_err(e):
    """An error for feed.json (public): its type and HTTP status only. A message can hold a secret URL."""
    code = getattr(e, "code", None)
    return type(e).__name__ + (" %s" % code if isinstance(code, int) else "")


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
CONFS = None  # conflist.parse() of the '진행 학회 리스트' tab, filled by read_sheet()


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
    global CONFS
    try:  # the '진행 학회 리스트' tab of the same workbook (the professor's invited talks; see conflist.py)
        CONFS = conflist.parse(wb)
    except Exception as e:
        log("   ! conference list unreadable:", e)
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
# a talk-like line that is not a talk: proposal evaluations, kick-offs, checks, hosting, info sessions, MOUs …
NOT_PUBLIC = re.compile(r"평가|킥오프|kick.?off|점검|설명회|사회|진행|mou|섭외|신입생|대학발전|테스트|\btest\b|\?", re.I)
WORKSHOP = re.compile(r"워크샵|워크숍|workshop", re.I)  # project workshops; an invited workshop talk still counts
CONF_ROLE = re.compile(r"좌장|session\s*chair|포스터\s*심사", re.I)
NOT_CONF_ROLE = re.compile(r"디펜스|박사|석사|논자시|학위|과제|장비|기획|나노소재단|평가|심사위원회", re.I)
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
            name, style = cm.group(2).strip(), (cm.group(3) or "").strip()
            pm = re.match(r"(.+?)\s*\(([^()]*수업)\)$", name)  # "나노공학인공지능(오프라인수업)" → name + style
            if pm:
                name, style = pm.group(1).strip(), style or pm.group(2).strip()
            key = (term, name)
            c = classes.setdefault(key, {"term": term, "level": "UG" if cm.group(1) == "학부" else "G", "name": name,
                                         "style": style, "slots": {}})
            if not e["allday"]:
                slot = "%s %02d:%02d" % ("MON TUE WED THU FRI SAT SUN".split()[st.weekday()], st.hour, st.minute)
                c["slots"][slot] = c["slots"].get(slot, 0) + 1
            continue
        if not ME.search(s):
            continue
        if re.search(r"좌장|session chair|심사", s, re.I) and not NOT_TALK.search(s):
            roles.append({"src": "calendar", "date": st.strftime("%Y.%m.%d"), "year": st.year, "who": "Uk Sim", "raw": s,
                          "public": bool(CONF_ROLE.search(s)) and not NOT_CONF_ROLE.search(s)})
            continue
        if TALK.search(s) and not NOT_TALK.search(s):
            talks.append({"src": "calendar", "date": st.strftime("%Y.%m.%d"), "year": st.year, "month": st.month, "raw": s,
                          "public": public_talk(s)})
    out_cls = []
    for c in classes.values():
        slots = sorted(c.pop("slots").items(), key=lambda x: -x[1])
        c["when"] = slots[0][0] if slots else ""
        out_cls.append(c)
    return talks, roles, out_cls


def rkey(raw, date=""):
    """A calendar line is matched by this hash, never by its text: the repo and its CI logs are public, the calendar is not
    (its lines name other people, rooms and talks that stay internal). date "" = the same line on any day."""
    return hashlib.sha256(("%s|%s" % (str(date or "")[:10], re.sub(r"\s+", " ", raw).strip())).encode("utf-8")).hexdigest()[:16]


def public_talk(raw):
    """Is this calendar line one of the professor's own talks that may go on the site?"""
    if NOT_PUBLIC.search(raw):
        return False
    return bool(INVITED.search(raw)) or not WORKSHOP.search(raw)


def talk_type(raw):
    if re.search(r"강의|lecture", raw, re.I):
        return "Invited Lecture"
    if re.search(r"세미나|seminar|강연|talk|초청|invited|keynote|plenary|기조", raw, re.I):
        return "Invited Seminar"
    return "Presentation"


def clean_talk(raw):
    """Calendar wording → a short public line ('욱 ○○대 세미나 /온라인 홍길동교수' → '○○대 세미나')."""
    s = re.sub(r"\(([^()]*)\)", lambda m: "(" + m.group(1).replace("/", "·") + ")", raw)  # "(저장/이송)" stays whole
    s = re.sub(r"^[가-힣]{3}(\s+[가-힣]{3})+\s+(?=(욱|심욱)\s)", " ", s)  # "홍길동 김철수 욱 …": co-speakers' names
    s = re.sub(r"[가-힣]{2,4}\s*교수(님)?", " ", s)  # "홍길동교수" — the host, not the talk
    s = re.sub(r"\s+from\s+[가-힣]{2,4}\s*초청", " ", s)  # "… from 홍길동초청" — the host again
    s = ME.sub(" ", s)
    s = re.sub(r"\[[^\]]*\]", " ", s)
    s = re.sub(r"(오전|오후)\s*", " ", s)
    s = re.sub(r"\d{1,2}:\d{2}(\s*[-~]\s*\d{1,2}:\d{2})?", " ", s)  # times
    s = re.sub(r"\brm\s*\d+\b", " ", s, flags=re.I)  # rooms
    s = s.split("/")[0] if s.split("/")[0].strip() else s.replace("/", " ")  # what follows "/" is a place or a person
    return re.sub(r"\s+", " ", s).strip(" /,&")


def role_line(raw):
    """'ENGE 좌장 1 / 심욱' → ('Session Chair', 'ENGE'); None when no event is named."""
    role = "Poster Judge" if re.search(r"포스터\s*심사", raw) else "Session Chair"
    if re.search(r"좌장", raw) and re.search(r"심사", raw):
        role = "Session Chair & Judge"
    s = re.sub(r"[가-힣]{2,4}\s*교수님?\s*->.*?변경|[가-힣]{2,4}\s*교수님?", " ", raw)  # "홍길동 교수님-> 심욱 변경"
    s = re.sub(r"(^|[\s\[/(])(욱|심욱|Uk)(?=[\s\]/),&]|$)", " ", s)
    s = re.sub(r"좌장|포스터\s*심사위원|포스터\s*심사|심사위원|심사|session\s*chair|교수님|->.*?변경|(오전|오후)", " ", s, flags=re.I)
    s = re.sub(r"\d{1,2}:\d{2}(\s*[-~]\s*\d{1,2}:\d{2})?|\brm\s*\d+\b|\b\d+(-\d+)?\b", " ", s, flags=re.I)
    s = re.sub(r"\s+", " ", s.replace("/", " ").replace("&", " ")).strip(" ,")
    return (role, s) if re.search(r"[A-Za-z가-힣]{2,}", s) else None


# ---------------------------------------------------------------- 3. SAINT news
NEWS_HIT = re.compile(r"심욱|Uk\s*Sim|NEEL|닐\s*사이언스", re.I)


SAINT_BOARDS = [("05_01", 2), ("03_02", 1)]  # News + Updates (2 pages), Research Highlight (1 page)


def lab_names():
    """Current members' full English names (from the site data) — an article naming one is about the lab."""
    try:
        d = json.load(open(os.path.join(HERE, "..", "data", "content.json"), encoding="utf-8"))
    except Exception:
        return []
    out = set()
    for g in d.get("members", []):
        if re.search(r"alumni", str(g.get("title", "")), re.I):
            continue
        for m in re.finditer(r'"name(?:_en)?":\s*"(?:Dr\.\s*)?([A-Z][A-Za-z]+(?:[\s\-][A-Z][A-Za-z]+)+)', json.dumps(g, ensure_ascii=False)):
            out.add(m.group(1))
    return sorted(out)


def saint_news(checked=()):
    """SAINT articles about the lab: the title names the professor / NEEL, or (read once per article) the text names
    the professor, NEEL or a current member. Returns (found, checked URLs that were not about the lab)."""
    names = lab_names()
    hit_text = re.compile(NEWS_HIT.pattern + "".join("|" + re.escape(n) for n in names), re.I)
    found, miss, checked = [], [], set(checked)
    for board, pages in SAINT_BOARDS:
        for p in range(1, pages + 1):
            t = get("https://saint.skku.edu/%s?page=%d" % (board, p)).decode("utf-8", "replace")
            for num, label in re.findall(r'<a[^>]+href="https://saint\.skku\.edu/%s/(\d+)[^"]*"[^>]*>([\s\S]*?)</a>' % board, t):
                url = "https://saint.skku.edu/%s/%s" % (board, num)
                title = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", label))).strip()
                if not title or any(f["url"] == url for f in found) or url in miss:
                    continue
                if not NEWS_HIT.search(title) and url in checked:
                    miss.append(url)
                    continue
                try:
                    a = get(url).decode("utf-8", "replace")
                except Exception as e:
                    log("   ! saint article", url, safe_err(e))
                    continue
                # the article body only: the page also lists the previous / next posts' titles
                art = re.search(r'id="bo_v_con"[^>]*>([\s\S]*?)(?:id="bo_v_share"|class="bo_v_nb|id="bo_vc"|$)', a)
                main = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", re.sub(r"<script[\s\S]*?</script>|<style[\s\S]*?</style>", "",
                                                                                       art.group(1) if art else ""))))[:20000]
                if not (NEWS_HIT.search(title) or hit_text.search(main)):
                    miss.append(url)
                    continue
                full = re.search(r"<title>\s*([^<]*?)\s*&gt;[^<]*</title>|<title>\s*([^<>]*?)\s*>[^<]*</title>", a)
                if full and (full.group(1) or full.group(2)):
                    title = html.unescape(full.group(1) or full.group(2)).strip()  # the list cuts long titles with "…"
                m = re.search(r"Date\s*</strong>\s*<strong[^>]*>\s*(\d\d)-(\d\d)-(\d\d)", a) or re.search(r"(\d\d)-(\d\d)-(\d\d)\s+\d\d:\d\d", a)
                found.append({"src": "saint", "title": title, "url": url, "date": "20%s-%s-%s" % m.groups() if m else ""})
    log("   saint news: %d about the lab, %d other articles skipped (%d names matched)" % (len(found), len(miss), len(names)))
    return found, sorted(set(miss) | (checked - {f["url"] for f in found}))


# ---------------------------------------------------------------- 5. mail inbox (NEEL 메일 수집 sheet)
def read_inbox():
    """Rows ticked '게시' in the 'NEEL 메일 수집' sheet (filled from NAVER WORKS mail by the private neel-inbox job).
    Only public fields come back (kind, dates, event, place, who, homepage lines); None without the secret."""
    url = os.environ.get("NEEL_INBOX_URL", "").strip()
    if not url:
        return None
    out = json.loads(get(url + ("&" if "?" in url else "?") + "action=published").decode("utf-8"))
    if not isinstance(out, dict) or "rows" not in out:
        raise RuntimeError((out or {}).get("error") if isinstance(out, dict) else "bad answer")
    return out["rows"]


def inbox_items(rows):
    """Ticked rows → the same shapes as calendar talks / roles and hand-checked award additions."""
    talks, roles, awards = [], [], []
    for r in rows:
        m = re.match(r"(\d{4})-(\d{2})-(\d{2})$", (r.get("date") or "").strip())
        if not m:
            continue
        y, mo = int(m.group(1)), int(m.group(2))
        date = "%s.%s.%s" % m.groups()
        e = re.match(r"(\d{4})-(\d{2})-(\d{2})$", (r.get("date_end") or "").strip())
        if e and e.group(0) > r["date"] and e.group(1, 2) == m.group(1, 2):
            date += "-" + e.group(3)
        kind, title = r.get("kind"), (r.get("title") or "").strip()
        en, ko = (r.get("text_en") or "").strip(), (r.get("text_ko") or "").strip()
        if kind in ("invited_talk", "conference_talk"):
            invited = kind == "invited_talk"
            talks.append({"src": "mail", "date": date, "year": y, "month": mo, "invited": invited,
                          "type": "Invited Seminar" if invited else "Conference Presentation",
                          "text": en or "Uk Sim, %s, %s" % (title, date), "text_ko": ko or title})
        elif kind in ("session_chair", "judge"):
            roles.append({"src": "mail", "date": date, "year": y, "who": (r.get("who") or "Uk Sim").strip(),
                          "role": "Session Chair" if kind == "session_chair" else "Judge", "event": title or en})
        elif kind == "award":
            awards.append({"src": "mail", "year": y, "date": date[:7], "recipient": (r.get("who") or "").strip(),
                           "category": "", "headline": en or title, "headline_ko": ko})
    return {"talks": talks, "roles": roles, "awards": awards}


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
        log("   ! sheet failed, keeping last data:", safe_err(e))
        feed["sheet"] = old.get("sheet", [])
        feed["sources"]["sheet"] = "kept (%s)" % safe_err(e)

    ics = os.environ.get("NEEL_CALENDAR_ICS", "").strip()
    cal = seed.get("calendar", {})
    if ics:
        try:
            talks, roles, classes = from_calendar(parse_ics(get(ics).decode("utf-8", "replace")))
            # hand-checked lines (kept wording, or skip) are matched by rkey(raw calendar text, date):
            # the same wording on another day is a new talk; a seed key made without a date matches any day
            known = {o["key"] for o in cal.get("talks", []) if o.get("key")}
            known_roles = {k for o in cal.get("roles", []) for k in o.get("keys", [])}
            new, held = [], 0
            for t in talks:
                raw = t.pop("raw")
                if rkey(raw, t["date"]) in known or rkey(raw) in known:
                    continue
                if not t.pop("public"):
                    held += 1  # an evaluation, kick-off, hosting … stays in the calendar
                    continue
                line = clean_talk(raw)
                new.append(dict(t, key=rkey(raw, t["date"]), text="Uk Sim, %s, %s" % (line, t["date"]), text_ko=line, type=talk_type(raw)))
            new_roles, by_event = [], {}
            for r in roles:
                raw = r.pop("raw")
                if rkey(raw, r["date"]) in known_roles or not r.pop("public"):
                    continue
                rl = role_line(raw)
                if not rl:
                    continue
                k = (r["date"][:7], rl[1].lower())  # several sessions of one meeting → one line
                if k in by_event:
                    if rl[0] != by_event[k]["role"]:
                        by_event[k]["role"] = "Session Chair & Judge"
                    by_event[k]["keys"].append(rkey(raw, r["date"]))
                    continue
                by_event[k] = dict(r, role=rl[0], event=rl[1], keys=[rkey(raw, r["date"])])
                new_roles.append(by_event[k])
            have = {(c["term"], c["name"]) for c in classes}
            cal = dict(cal, talks=cal.get("talks", []) + new, roles=cal.get("roles", []) + new_roles,
                       classes=classes + [c for c in cal.get("classes", []) if (c["term"], c["name"]) not in have])
            # only counts go to the log: the repo and its CI logs are public, the calendar is not
            feed["sources"]["calendar"] = ("calendar: %d new talks, %d new chair/judge lines, %d classes; %d evaluation-type lines left out"
                                           % (len(new), len(new_roles), len(classes), held))
        except Exception as e:
            log("   ! calendar failed, using seed:", safe_err(e))
            feed["sources"]["calendar"] = "seed (%s)" % safe_err(e)
    else:
        feed["sources"]["calendar"] = "seed (no NEEL_CALENDAR_ICS secret)"
    try:
        rows = read_inbox()
        if rows is None:
            feed["inbox"] = old.get("inbox", {})
            feed["sources"]["inbox"] = "kept (no NEEL_INBOX_URL secret)"
        else:
            feed["inbox"] = inbox_items(rows)
            feed["sources"]["inbox"] = "ok: %d ticked rows" % len(rows)
    except Exception as e:
        log("   ! mail inbox failed, keeping last data:", safe_err(e))
        feed["inbox"] = old.get("inbox", {})
        feed["sources"]["inbox"] = "kept (%s)" % safe_err(e)
    if CONFS is not None:
        feed["conflist"] = {"talks": conflist.invited_talks(CONFS, conf_en), "roles": conflist.roles(CONFS, conf_en)}
        feed["sources"]["conflist"] = "ok: %d conferences, %d invited talks and %d organizer roles of the professor" % (
            len(CONFS), len(feed["conflist"]["talks"]), len(feed["conflist"]["roles"]))
    else:
        feed["conflist"] = old.get("conflist", {})
        feed["sources"]["conflist"] = "kept"
    cl = feed.get("conflist") or {}
    cal = dict(cal, talks=cal.get("talks", []) + cl.get("talks", []), roles=cal.get("roles", []) + cl.get("roles", []))
    ib = feed.get("inbox") or {}
    cal = dict(cal, talks=cal.get("talks", []) + ib.get("talks", []), roles=cal.get("roles", []) + ib.get("roles", []))
    feed["calendar"] = cal

    try:
        feed["saint"], feed["saint_checked"] = saint_news(old.get("saint_checked", []))
        feed["sources"]["saint"] = "ok"
    except Exception as e:
        log("   ! SAINT news failed, keeping last data:", safe_err(e))
        feed["saint"] = old.get("saint", [])
        feed["saint_checked"] = old.get("saint_checked", [])
        feed["sources"]["saint"] = "kept (%s)" % safe_err(e)

    adds = dict(seed.get("additions", {}))
    adds["awards"] = list(adds.get("awards", [])) + list((feed.get("inbox") or {}).get("awards", []))
    feed["additions"] = adds
    json.dump(feed, open(FEED, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    log("feed →", FEED, json.dumps(feed["sources"], ensure_ascii=False))
    return 0  # a source that is down keeps its last data; it never stops the site sync


if __name__ == "__main__":
    sys.exit(main())
