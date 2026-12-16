# -*- coding: utf-8 -*-
"""DOI map shared by sync_site.py and citations.py.

Some papers on the Google Site have no DOI. sync/citations.py looks each one up (publisher links, Crossref)
and stores the confirmed DOIs in sync/doi_map.json. sync_site.py fills them into the paper list on every
sync, so the site shows a DOI link for them and the citation data can use them.

sync/doi_map.json can be edited by hand:
  "doi": ""       → this paper has no DOI (it is not looked up again until "tried" is 30 days old)
  "lock": true    → never change this entry automatically
A DOI typed on the Google Site always wins over this file.
"""
import json
import os
import re
import unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
MAP_PATH = os.path.join(HERE, "doi_map.json")


def tkey(title):
    """Stable key for a paper: its title, lower-case letters and digits only."""
    s = unicodedata.normalize("NFKD", str(title or "")).lower()
    return re.sub(r"[^a-z0-9]", "", s)[:90]


def load(path=MAP_PATH):
    try:
        with open(path, encoding="utf-8") as f:
            d = json.load(f)
        return d.get("items", {}) if isinstance(d, dict) else {}
    except (OSError, ValueError):
        return {}


def save(items, path=MAP_PATH):
    doc = {"_about": "DOIs for papers that have none on the Google Site (sync/citations.py). "
                     "Edit by hand: doi \"\" = no DOI, lock true = keep as is. A DOI on the Google Site wins.",
           "items": dict(sorted(items.items(), key=lambda kv: -int(kv[1].get("num") or 0)))}
    with open(path, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, indent=1)
        f.write("\n")


def apply(items, dmap=None):
    """Fill it["doi"] for papers without one. Returns the number filled."""
    dmap = load() if dmap is None else dmap
    n = 0
    for it in items or []:
        if it.get("doi"):
            continue
        e = dmap.get(tkey(it.get("title")))
        if e and e.get("doi"):
            it["doi"] = "https://doi.org/" + e["doi"]
            it["doi_auto"] = True
            n += 1
    return n
