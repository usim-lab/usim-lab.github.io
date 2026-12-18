#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
NEEL Lab website · JCR Impact Factor 가져오기 → data/jcr.js
===========================================================
JCR(Journal Citation Reports, Clarivate)은 무료 API 가 없어 1년에 한 번(6월 말 발표 뒤) 이렇게 갱신합니다.

1) 학교 계정으로 https://jcr.clarivate.com 에 들어가 저널 목록을 내보냅니다 (CSV 또는 XLSX).
   - 분야(Category) 목록을 통째로 내보내면 분야 순위(예: 1/46)까지 계산됩니다.
     예: Browse categories → ELECTROCHEMISTRY → Journals → Export
   - 또는 즐겨찾기(My Favorites) 목록·검색 결과를 내보내도 됩니다 (그 파일에 Rank/Percentile 열이 있으면 그대로 씀).
2) python3 sync/jcr_import.py 내려받은/파일들.csv ...
   → data/jcr.js 에서 NEEL 논문·심사 저널(ISSN 이 같은 것)만 갱신합니다. 원본 파일은 저장소에 올리지 마세요
     (Clarivate 데이터 전체를 공개 저장소에 올리면 재배포가 됩니다). 기본으로 무엇이 바뀌는지만 보여 주고,
     --write 를 붙이면 저장합니다.

한 저널만 손으로 고칠 때 (예: 출판사 저널 페이지에서 본 값):
  python3 sync/jcr_import.py --set "Electrochemical Energy Reviews" 2025 50.7 --jif5 38.9 \\
      --cat ELECTROCHEMISTRY --rank 1/46 --src "Springer journal page" --write
data/jcr.js 를 직접 고쳐도 됩니다 (한 줄 = 한 저널).
"""
import argparse
import csv
import datetime as dt
import io
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import metrics  # noqa: E402

TODAY = dt.date.today().isoformat()


def norm_issn(s):
    s = str(s or "").strip().upper()
    m = re.search(r"(\d{4})-?(\d{3}[\dX])", s)
    return "%s-%s" % (m.group(1), m.group(2)) if m else ""


def num(s):
    s = str(s or "").replace(",", "").strip()
    if s in ("", "N/A", "n/a", "-", "Not Available"):
        return None
    m = re.match(r"^-?\d+(\.\d+)?", s)
    return float(m.group(0)) if m else None


def rows_of(path):
    """all rows of a CSV / TSV / XLSX export (lists of strings)"""
    if path.lower().endswith((".xlsx", ".xlsm")):
        try:
            import openpyxl
        except ImportError:
            sys.exit("XLSX 를 읽으려면 openpyxl 이 필요합니다 (pip install openpyxl) — 또는 CSV 로 내보내 주세요.")
        wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
        out = []
        for ws in wb.worksheets:
            for r in ws.iter_rows(values_only=True):
                out.append(["" if v is None else str(v) for v in r])
        return out
    raw = open(path, "rb").read()
    for enc in ("utf-8-sig", "utf-16", "cp949", "latin-1"):
        try:
            text = raw.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    dialect = "excel-tab" if text.count("\t") > text.count(",") else "excel"
    return [r for r in csv.reader(io.StringIO(text), dialect=dialect)]


COLS = {  # column → header patterns (lower-case)
    "name": [r"^journal name$", r"^full journal title$", r"^journal title$", r"^journal$", r"^title$"],
    "issn": [r"^issn$", r"^print issn$"],
    "eissn": [r"^eissn$", r"^e-issn$", r"^online issn$"],
    "cat": [r"^category$", r"^categories$", r"^web of science categor", r"^jcr categor"],
    "jif": [r"^(\d{4} )?jif$", r"^journal impact factor$", r"^(\d{4} )?journal impact factor$", r"^impact factor$"],
    "jif5": [r"^5[- ]year (jif|impact factor)", r"^five year"],
    "q": [r"^jif quartile$", r"^quartile$"],
    "pct": [r"^jif percentile$", r"^percentile$"],
    "rank": [r"^jif rank$", r"^rank$", r"^rank by jif$"],
}


def find_header(rows):
    for i, r in enumerate(rows[:30]):
        low = [c.strip().lower() for c in r]
        has = lambda key: any(any(re.search(p, c) for p in COLS[key]) for c in low)
        if (has("issn") or has("eissn") or has("name")) and has("jif"):
            cols = {}
            for key, pats in COLS.items():
                for j, c in enumerate(low):
                    if j not in cols.values() and any(re.search(p, c) for p in pats):
                        cols[key] = j
                        break
            year = None
            for c in r:
                m = re.match(r"^\s*(20\d\d)\s+jif\s*$", c, re.I)
                if m:
                    year = int(m.group(1))
            if not year:
                for rr in rows[:i]:
                    m = re.search(r"JCR Year:\s*(20\d\d)", " ".join(rr), re.I)
                    if m:
                        year = int(m.group(1))
            pre_cat = ""
            for rr in rows[:i]:
                m = re.search(r"Selected Categor(?:y|ies):\s*'?([^']+?)'?\s*(Selected|$)", " ".join(rr), re.I)
                if m:
                    pre_cat = m.group(1).strip()
            return i, cols, year, pre_cat
    return None, None, None, ""


def parse_file(path, year_arg):
    rows = rows_of(path)
    hi, cols, year, pre_cat = find_header(rows)
    if hi is None:
        print("  ! %s: JCR 표 머리줄(ISSN·JIF 열)을 찾지 못했습니다" % os.path.basename(path))
        return []
    year = year_arg or year
    if not year:
        m = re.search(r"(20\d\d)", os.path.basename(path))
        year = int(m.group(1)) if m else None
    if not year:
        sys.exit("%s: JCR 연도를 알 수 없습니다 — --year 2025 처럼 알려 주세요" % path)
    out = []
    get = lambda r, k: (r[cols[k]].strip() if k in cols and cols[k] < len(r) else "")
    for r in rows[hi + 1:]:
        if not any(c.strip() for c in r):
            continue
        jif = num(get(r, "jif"))
        name = get(r, "name")
        if jif is None and not name:
            continue
        cats = get(r, "cat") or pre_cat
        out.append({"name": name, "issn": norm_issn(get(r, "issn")), "eissn": norm_issn(get(r, "eissn")),
                    "cats": [c.strip() for c in re.split(r";|\|", cats) if c.strip()] if cats else [],
                    "jif": jif, "jif5": num(get(r, "jif5")), "q": get(r, "q").upper()[:2] or None,
                    "pct": num(get(r, "pct")), "rank": get(r, "rank"), "year": year, "file": os.path.basename(path)})
    print("  %s: JCR %s, %d journals%s" % (os.path.basename(path), year, len(out), " (category: %s)" % pre_cat if pre_cat else ""))
    return out


def strip_edition(cat):
    return re.sub(r"\s*[-–(]\s*(SCIE|SSCI|ESCI|AHCI)\)?\s*$", "", cat or "", flags=re.I).strip()


def top_pct(rank, pct):
    """'상위 %' (JCR JIF percentile basis): 100 - percentile, or (rank - 0.5) / n"""
    if pct is not None:
        return round(100 - pct, 1)
    m = re.match(r"^\s*(\d+)\s*/\s*(\d+)\s*$", str(rank or ""))
    if m and int(m.group(2)):
        return round((int(m.group(1)) - 0.5) / int(m.group(2)) * 100, 1)
    return None


def quartile(rank):
    m = re.match(r"^\s*(\d+)\s*/\s*(\d+)\s*$", str(rank or ""))
    if not m or not int(m.group(2)):
        return None
    f = int(m.group(1)) / int(m.group(2))
    return "Q1" if f <= .25 else "Q2" if f <= .5 else "Q3" if f <= .75 else "Q4"


def ranks_in_files(recs, full_category):
    """rank within a category, computed from a file that holds a whole category (sorted by JIF)"""
    by = {}
    for r in recs:
        if r["rank"] or len(r["cats"]) != 1 or r["jif"] is None:
            continue
        by.setdefault((r["file"], strip_edition(r["cats"][0]), r["year"]), []).append(r)
    for (f, cat, y), lst in by.items():
        if not full_category and len(lst) < 8:
            continue  # a short list is probably not the whole category
        lst.sort(key=lambda r: -r["jif"])
        n = len(lst)
        for r in lst:
            r["rank"] = "%d/%d" % (1 + sum(1 for x in lst if x["jif"] > r["jif"]), n)  # ties share a rank


def apply_record(e, rec, src):
    """write one JCR record into a data/jcr.js entry (old year → hist)"""
    if e.get("jif") is not None and e.get("y") and e["y"] != rec["y"]:
        e.setdefault("hist", {})[str(e["y"])] = e["jif"]
    if rec["y"] and e.get("y") and rec["y"] < e["y"]:
        e.setdefault("hist", {})[str(rec["y"])] = rec["jif"]  # an older year than what we have: keep as history only
        return
    for k in ("cat", "rank", "pct", "q", "jif5"):
        e.pop(k, None)
    e["y"], e["jif"] = rec["y"], rec["jif"]
    for k in ("jif5", "cat", "rank", "pct", "q"):
        if rec.get(k) not in (None, ""):
            e[k] = rec[k]
    if not e.get("q"):
        q = quartile(e.get("rank"))
        if q:
            e["q"] = q
    e["src"] = src
    if e.get("hist"):
        e["hist"] = dict(sorted(e["hist"].items()))


def main():
    ap = argparse.ArgumentParser(description="JCR export → data/jcr.js (only the NEEL journals)")
    ap.add_argument("files", nargs="*")
    ap.add_argument("--year", type=int, help="JCR year if the file does not say (2026년 6월 발표 = 2025)")
    ap.add_argument("--full-category", action="store_true", help="every file is a whole JCR category: compute ranks even for short lists")
    ap.add_argument("--set", nargs=3, metavar=("JOURNAL_OR_ISSN", "YEAR", "JIF"), help="set one journal by hand")
    ap.add_argument("--jif5", type=float)
    ap.add_argument("--cat")
    ap.add_argument("--rank", help='"1/46"')
    ap.add_argument("--pct", type=float, help="JIF percentile from JCR")
    ap.add_argument("--q")
    ap.add_argument("--src", default="")
    ap.add_argument("--write", action="store_true", help="save data/jcr.js (default: only show what would change)")
    ap.add_argument("--issns", action="store_true", help="print every ISSN in data/jcr.js, to paste into JCR → Journals → Filter → ISSN/eISSN")
    args = ap.parse_args()

    doc = metrics.read_js(metrics.JCR_JS)
    if not doc:
        sys.exit("data/jcr.js 가 없습니다 — 먼저 python3 sync/metrics.py 를 실행하세요")
    J = doc["journals"]
    if args.issns:
        seen = []
        for k, e in J.items():
            for i in [k] + list(e.get("issn") or []):
                i = norm_issn(i)
                if i and i not in seen:
                    seen.append(i)
        print(", ".join(seen))
        print("(%d ISSNs of %d journals — JCR accepts up to 600)" % (len(seen), len(J)), file=sys.stderr)
        return
    byissn = {}
    for k, e in J.items():
        for i in [k] + list(e.get("issn") or []):
            byissn[norm_issn(i)] = k
    byname = {metrics.name_key(e.get("name")): k for k, e in J.items()}
    changes = []

    if args.set:
        who, year, jif = args.set
        k = byissn.get(norm_issn(who)) or byname.get(metrics.name_key(who))
        if not k:
            sys.exit("data/jcr.js 에 '%s' 저널이 없습니다 (이름 또는 ISSN 을 확인하세요)" % who)
        rec = {"y": int(year), "jif": float(jif), "jif5": args.jif5, "cat": args.cat, "rank": args.rank, "pct": args.pct,
               "q": (args.q or "").upper() or None}
        before = dict(J[k])
        apply_record(J[k], rec, "%s (%s)" % (args.src or "typed by hand", TODAY))
        changes.append((k, before, J[k]))
    else:
        if not args.files:
            ap.print_help()
            return
        recs = []
        for f in args.files:
            recs += parse_file(f, args.year)
        ranks_in_files(recs, args.full_category)
        best = {}
        for r in recs:
            k = byissn.get(r["issn"]) or byissn.get(r["eissn"]) or (byname.get(metrics.name_key(r["name"])) if r["name"] else None)
            if not k or r["jif"] is None:
                continue
            for cat in (r["cats"] or [""]):
                c = {"y": r["year"], "jif": r["jif"], "jif5": r["jif5"], "cat": strip_edition(cat) or None,
                     "rank": r["rank"] if (r["rank"] and len(r["cats"]) <= 1) else None, "pct": r["pct"], "q": r["q"],
                     "file": r["file"]}
                c["top"] = top_pct(c["rank"], c["pct"])
                o = best.get(k)
                # newest year first, then the category where the journal ranks highest
                if not o or (c["y"], -(c["top"] if c["top"] is not None else 999)) > (o["y"], -(o["top"] if o["top"] is not None else 999)):
                    best[k] = c
        # one journal, two OpenAlex sources (e.g. a society journal that moved to Springer with new ISSNs):
        # an entry the file did not match gets the record of a matched entry with the same name
        names = {}
        for k in best:
            names.setdefault(metrics.name_key(J[k].get("name")), k)
        for k, e in J.items():
            twin = names.get(metrics.name_key(e.get("name")))
            if k not in best and twin:
                best[k] = best[twin]
        for k, c in sorted(best.items(), key=lambda kv: J[kv[0]].get("name") or ""):
            before = dict(J[k])
            apply_record(J[k], c, "JCR %s export (%s)" % (c["y"], TODAY))
            if before != J[k]:
                changes.append((k, before, J[k]))
        missing = [e["name"] for k, e in J.items() if k not in best]
        print("matched %d of %d NEEL journals; not in these files: %d" % (len(best), len(J), len(missing)))
        if missing:
            print("   " + "; ".join(sorted(missing)[:40]) + (" …" if len(missing) > 40 else ""))

    for k, b, a in changes:
        print("  %-45s %s → IF %s (JCR %s)%s%s" % ((a.get("name") or k)[:45], ("IF %s (%s)" % (b.get("jif"), b.get("y"))) if b.get("jif") is not None else "—",
                                              a.get("jif"), a.get("y"), (" · %s %s" % (a.get("cat") or "", a.get("rank") or "")) if a.get("cat") or a.get("rank") else "",
                                              (" · top %s%%" % top_pct(a.get("rank"), a.get("pct"))) if top_pct(a.get("rank"), a.get("pct")) is not None else ""))
    if not changes:
        print("no changes")
        return
    if args.write:
        metrics.write_jcr(doc)
        print("saved data/jcr.js (%d journals changed). Commit it — the site shows the new values right away." % len(changes))
    else:
        print("(dry run — add --write to save data/jcr.js)")


if __name__ == "__main__":
    main()
