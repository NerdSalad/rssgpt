"""
The party feed, kept ready (rssgpt.feed_snapshot).

Reading the news for the feed from AmbedkarGPT's database takes some 13 s on
a cold Lambda over the slow link. The topic-card task (every 30 min, on this
PC) builds the feed's list once and keeps it here as one gzipped blob; the API
sends it as long as it is fresh, and builds the list itself only when it is
not.
"""
from __future__ import annotations

import gzip
import json
from datetime import datetime, timedelta, timezone

from bson import Binary

from backend.db.mongo import db

COLLECTION = "feed_snapshot"
MAX_AGE = timedelta(minutes=45)
# The one call the app makes for the feed (frontend/src/api/index.js _getStories).
FEED_QUERY = {"limit": 400, "skip": 0, "include_summary": True, "language": None, "tenant": "bjp",
              "include_general": True, "include_opposition": True}
_cache: dict = {"at": None, "rows": None}


def build() -> int:
    from backend.services.news_service import NewsService

    rows = [r.model_dump(mode="json") for r in NewsService().list(**FEED_QUERY)]
    blob = gzip.compress(json.dumps(rows, ensure_ascii=False).encode("utf-8"), 6)
    db[COLLECTION].update_one({"_id": "feed"}, {"$set": {"built_at": datetime.now(timezone.utc), "count": len(rows), "gz": Binary(blob)}}, upsert=True)
    return len(rows)


def read() -> list[dict] | None:
    """The feed's rows when a fresh snapshot exists, else None."""
    meta = db[COLLECTION].find_one({"_id": "feed"}, {"built_at": 1})
    if not meta or not meta.get("built_at"):
        return None
    built = meta["built_at"] if meta["built_at"].tzinfo else meta["built_at"].replace(tzinfo=timezone.utc)
    if datetime.now(timezone.utc) - built > MAX_AGE:
        return None
    if _cache["rows"] is None or _cache["at"] != meta["built_at"]:
        doc = db[COLLECTION].find_one({"_id": "feed"}, {"gz": 1, "built_at": 1}) or {}
        if not doc.get("gz"):
            return None
        _cache["rows"] = json.loads(gzip.decompress(bytes(doc["gz"])).decode("utf-8"))
        _cache["at"] = doc["built_at"]
    return _cache["rows"]
