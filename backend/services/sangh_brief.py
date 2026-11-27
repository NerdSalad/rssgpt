"""
The swayamsevak feed's list, kept as its own small collection (rssgpt.sangh_brief).

A Sangh story carries its transcript context and its text before the rewrite,
so reading the whole store for the feed meant reading tens of megabytes on
every visit (some 18 s as it grew). The feed needs only the headline, the start
of the summary, the tags, the date and whether it is pinned: those are copied
here, one small document per visible story, and rebuilt whenever the stories
change (after a build, the dedupe and the anonymising rewrite).
"""
from __future__ import annotations

import gzip
import json
import time
from datetime import datetime, timezone

from bson import Binary

from backend.db.mongo import db

COLLECTION = "sangh_brief"
META = "sangh_brief_meta"
# This Lambda's copy of the list and the build it came from: checked at most
# once every _META_TTL seconds so warm requests don't pay a MongoDB round-trip.
_META_TTL = 120
_cache: dict = {"at": None, "rows": None, "checked_at": 0.0}


def _row(d: dict) -> dict:
    from backend.pipeline.text_clean import no_dashes

    return {
        "_id": d["_id"],
        "headline": no_dashes(d.get("headline") or ""),
        "summary": no_dashes(d.get("summary") or d.get("description") or "")[:100],
        "tags": (d.get("tags") or [])[:5],
        "published_at": d.get("published_at"),
        "featured": bool(d.get("featured")),
    }


def rebuild() -> int:
    """Copies every visible Sangh story's feed fields into sangh_brief; returns how many."""
    # In pages of 100 by _id: each read stays short on a slow link.
    proj = {"headline": 1, "summary": 1, "description": 1, "tags": 1, "published_at": 1, "featured": 1}
    rows, last = [], None
    while True:
        q = {"hidden_from_ui": {"$ne": True}, **({"_id": {"$gt": last}} if last else {})}
        page = list(db["sangh_news"].find(q, proj).sort("_id", 1).limit(100))
        if not page:
            break
        rows.extend(_row(d) for d in page)
        last = page[-1]["_id"]
    tmp = db[f"{COLLECTION}_tmp"]
    tmp.drop()
    if rows:
        tmp.insert_many(rows)
        tmp.create_index([("published_at", -1)])
        # Swapped in whole, so the feed never reads a half-built list.
        tmp.rename(COLLECTION, dropTarget=True)
    else:
        db[COLLECTION].drop()
    # The whole list also as one gzipped blob: some 120 KB to read instead of 750.
    feed = sorted((_out(r) for r in rows), key=lambda r: r["published_at"] or datetime.min, reverse=True)
    blob = gzip.compress(json.dumps(feed, ensure_ascii=False, default=_iso).encode("utf-8"), 6)
    db[META].update_one({"_id": "brief"}, {"$set": {"rebuilt_at": datetime.now(timezone.utc), "count": len(rows), "gz": Binary(blob)}}, upsert=True)
    return len(rows)


def _iso(v):
    return v.isoformat() if isinstance(v, datetime) else str(v)


def _out(r: dict) -> dict:
    return {"id": str(r["_id"]), "headline": r["headline"], "summary": r["summary"], "tags": r["tags"],
            "published_at": r.get("published_at"), "featured": r.get("featured", False)}


def read(limit: int) -> list[dict] | None:
    """The feed's list, newest first; None when it has not been built yet."""
    now = time.monotonic()
    if _cache["rows"] is not None and (now - _cache["checked_at"]) < _META_TTL:
        return _cache["rows"][:limit]
    if _cache["rows"] is None:
        # Cold read: fetch gz + rebuilt_at in a single round-trip.
        doc = db[META].find_one({"_id": "brief"}, {"gz": 1, "rebuilt_at": 1})
        if not doc or not doc.get("gz"):
            return None
        _cache["rows"] = json.loads(gzip.decompress(bytes(doc["gz"])).decode("utf-8"))
        _cache["at"] = doc.get("rebuilt_at")
        _cache["checked_at"] = now
        return _cache["rows"][:limit]
    meta = db[META].find_one({"_id": "brief"}, {"rebuilt_at": 1})
    if not meta:
        return None
    if _cache["at"] != meta.get("rebuilt_at"):
        doc = db[META].find_one({"_id": "brief"}, {"gz": 1, "rebuilt_at": 1}) or {}
        if not doc.get("gz"):
            return None
        _cache["rows"] = json.loads(gzip.decompress(bytes(doc["gz"])).decode("utf-8"))
        _cache["at"] = doc.get("rebuilt_at")
    _cache["checked_at"] = now
    return _cache["rows"][:limit]


def count() -> int:
    """Total visible stories in the latest rebuilt feed index."""
    doc = db[META].find_one({"_id": "brief"}, {"count": 1})
    if doc and doc.get("count") is not None:
        return int(doc["count"])
    return int(db["sangh_news"].count_documents({"hidden_from_ui": {"$ne": True}}))
