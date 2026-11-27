"""Hide duplicate Sangh stories (same quote, or nearly the same headline), keeping the one
with the longest summary. Dry run by default; --apply sets hidden_from_ui. Run after
build_sangh_news:  python -m backend.scripts.dedupe_sangh_news --apply
"""
import re
import sys
from collections import defaultdict

from backend.db.mongo import db

APPLY = "--apply" in sys.argv
col = db["sangh_news"]
docs = list(col.find({"hidden_from_ui": {"$ne": True}}, {"headline": 1, "quote": 1, "summary": 1, "published_at": 1, "news_id": 1, "video_id": 1}))


def toks(t):
    return {w for w in re.findall(r"[ऀ-ॿ\w]+", (t or "").lower()) if len(w) > 1}


def norm_quote(q):
    return re.sub(r"[^ऀ-ॿ\w]", "", (q or ""))[:120]


# 1) the same quote (first 120 letters) twice
by_quote = defaultdict(list)
for d in docs:
    q = norm_quote(d.get("quote"))
    if len(q) >= 40:
        by_quote[q].append(d)
pairs = []
for q, g in by_quote.items():
    if len(g) > 1:
        pairs.append(("quote", g))

# 2) near-identical headlines (most words shared)
seen = set()
for i, a in enumerate(docs):
    ta = toks(a["headline"])
    for b in docs[i + 1:]:
        tb = toks(b["headline"])
        if not ta or not tb:
            continue
        sim = len(ta & tb) / min(len(ta), len(tb))
        if sim >= 0.8 and len(ta & tb) >= 4:
            key = tuple(sorted((str(a["_id"]), str(b["_id"]))))
            if key not in seen:
                seen.add(key)
                pairs.append(("headline", [a, b]))

hide = {}
for why, g in pairs:
    # keep the one with the longest summary; hide the rest
    g = sorted(g, key=lambda d: -len(d.get("summary") or ""))
    for d in g[1:]:
        if d["_id"] not in hide:
            hide[d["_id"]] = (why, g[0]["headline"], d["headline"])
print(len(docs), "visible;", len(pairs), "duplicate groups;", len(hide), "to hide")
for _id, (why, kept, gone) in list(hide.items())[:40]:
    print(f"  [{why}] KEEP {kept[:60]}\n          HIDE {gone[:60]}")
if APPLY and hide:
    r = col.update_many({"_id": {"$in": list(hide)}}, {"$set": {"hidden_from_ui": True, "hidden_reason": "duplicate"}})
    print("hidden", r.modified_count)
if APPLY:
    from backend.services import sangh_brief

    print("feed list rebuilt:", sangh_brief.rebuild(), "stories")
