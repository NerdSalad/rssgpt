from __future__ import annotations

from datetime import datetime, timedelta, timezone
import logging
from typing import Any, Optional

from bson import ObjectId
from pymongo.errors import OperationFailure

from backend.db.mongo import db as rssgpt_db
from backend.db.mongo import news_db as db

logger = logging.getLogger(__name__)


def _language_clause(language: str) -> dict:
    """Match the requested language, plus documents with no language tag."""
    return {
        "$or": [
            {"language": language},
            {"language": None},
            {"language": {"$exists": False}},
        ]
    }


# How long a party story stays in the feed, and which tenants it applies to.
# Kept together so widening the window or adding a tenant is one edit.
FRESH_WINDOW = timedelta(days=3)
FRESH_WINDOW_TENANTS = ("congress", "samajwadi", "bjp")


# Fields a listing leaves behind. A story's research brief is for writing a
# post about it, not for showing it in a list.
# The topic's transcript lines and AmbedkarGPT's frames are read only when a
# post is written (by id), not by the feed.
LIST_PROJECTION = {"research": 0, "topic_flow.transcript_lines": 0, "topic_flow.narrative_frames": 0}


def _carded_clause(since: datetime | None = None) -> dict:
    """
    A topic-flow story (AmbedkarGPT's card per topic of a party video) is
    written for Congress and the SP. RSS-GPT shows it only once its own card
    exists (services/topic_flow.py, rssgpt.topic_cards); every other story
    passes.
    """
    query = {"published_at": {"$gte": since - timedelta(days=1)}} if since else {}
    ids = [c["news_oid"] for c in rssgpt_db["topic_cards"].find(query, {"news_oid": 1})]
    return {"$or": [{"topic_flow.version": {"$exists": False}}, {"_id": {"$in": ids}}]}


def apply_topic_cards(docs: list[dict]) -> list[dict]:
    """RSS-GPT's own headline and summary on topic-flow stories, in place."""
    ids = [d["_id"] for d in docs if (d.get("topic_flow") or {}).get("version")]
    if not ids:
        return docs
    cards = {c["news_oid"]: c for c in rssgpt_db["topic_cards"].find({"news_oid": {"$in": ids}})}
    for d in docs:
        card = cards.get(d["_id"])
        if card:
            d["headline"] = card["headline"]
            d["summary"] = d["description"] = card["summary"]
            d["rss_card"] = card
            # A state channel's video found to be national news (topic_flow.national_on_state_channel).
            if card.get("scope") == "national":
                d["scope"] = "national"
                d["region"] = None
    return docs


class NewsRepository:
    def __init__(self) -> None:
        self.collection = db["news"]

    def create(self, payload: dict[str, Any]) -> dict:
        now = datetime.now(timezone.utc)
        doc = {
            "news_id": payload.get("news_id"),
            "headline": payload["headline"],
            "description": payload["description"],
            "summary": payload.get("summary"),
            "source_name": payload.get("source_name"),
            "source_url": payload.get("source_url"),
            "published_at": payload.get("published_at"),
            "language": payload.get("language"),
            "tags": payload.get("tags", []),
            "embedding_ref": payload.get("embedding_ref"),
            "legacy_source": payload.get("legacy_source"),
            "original_sort_timestamp": payload.get("original_sort_timestamp"),
            "created_at": now,
            "updated_at": now,
        }
        doc = {k: v for k, v in doc.items() if v is not None}
        result = self.collection.insert_one(doc)
        doc["_id"] = result.inserted_id
        return doc

    def list(
        self,
        limit: int = 100,
        skip: int = 0,
        language: str | None = None,
        tenant_ids: list[int] | None = None,
    ) -> list[dict]:
        clauses: list[dict] = []
        if language:
            # Untagged documents always match. The publish path deliberately
            # stores language=None (a real value would clash with Mongo's text
            # index language override), so an exact match on any language other
            # than "en" hid every item we publish.
            clauses.append(_language_clause(language))
        if tenant_ids is not None:
            tenant_clause: dict = {"tenant_id": {"$in": tenant_ids}}
            # Documents published before tenants existed carry no tenant_id and
            # are treated as general news (tenant 0).
            if 0 in tenant_ids:
                tenant_clause = {"$or": [tenant_clause, {"tenant_id": {"$exists": False}}]}
            clauses.append(tenant_clause)

        # Retired from the feed, kept in the database.
        #
        # Superseded stories still matter: the knowledge graph is built from
        # them, and a later story that refers back to one has to be able to
        # reach it. So they are flagged rather than deleted, and only this
        # listing filters them out. Anything reading by id still finds them.
        #
        # Absent means visible, so nothing already stored changes meaning.
        clauses.append({"hidden_from_ui": {"$ne": True}})

        # Show stories from the rolling fresh window. When a feed bucket (party,
        # scope, region) has gone quiet for the whole window, keep its newest
        # older story until a newer one arrives. Older rows stay in the source
        # database; this only decides what RSS-GPT lists.
        import os as _os

        cutoff = datetime.now(timezone.utc) - timedelta(days=int(_os.getenv("RSSGPT_NEWS_DAYS") or 3))
        recent_clause = {
            "$or": [
                {"published_at": {"$gte": cutoff}},
                {"published_at": None, "created_at": {"$gte": cutoff}},
            ]
        }
        recent_clauses = [*clauses, recent_clause, _carded_clause(cutoff)]
        recent_query: dict = {"$and": recent_clauses} if len(recent_clauses) > 1 else recent_clauses[0]
        # Newest news first. Order by when the story was published, not when the
        # row was written — a bulk import gives every row the same created_at,
        # which would leave the feed in arbitrary order. created_at is the
        # tiebreaker for the few documents with no published_at.
        # Without the research brief: about 21 KB a story that the feed never
        # shows. Sending it made a page of 100 stories ~2 MB, and the feed took
        # 23 s to load; the brief is still read with the story by id, where
        # posts are written.
        sort_order = [("published_at", -1), ("created_at", -1)]
        recent = list(
            self.collection.find(recent_query, LIST_PROJECTION)
            .sort(sort_order)
            .limit(limit + skip)
        )

        # Keep one latest older story for each feed (tenant + scope + region)
        # only when that feed has gone quiet for the whole fresh window. As soon
        # as a new story lands in that feed, the stale fallback drops away.
        recent_groups = {
            (d.get("tenant_id", 0), d.get("scope") or "national", d.get("region"))
            for d in self.collection.find(recent_query, {"tenant_id": 1, "scope": 1, "region": 1})
        }
        stale_clause = {
            "$or": [
                {"published_at": {"$lt": cutoff}},
                {"published_at": None, "created_at": {"$lt": cutoff}},
            ]
        }
        stale_clauses = [*clauses, stale_clause, _carded_clause()]
        stale_query = {"$and": stale_clauses}
        stale_pipeline = [
            {"$match": stale_query},
            {"$sort": {"published_at": -1, "created_at": -1}},
            {"$group": {
                "_id": {"tenant": {"$ifNull": ["$tenant_id", 0]}, "scope": {"$ifNull": ["$scope", "national"]}, "region": "$region"},
                "story": {"$first": "$$ROOT"},
            }},
            {"$replaceRoot": {"newRoot": "$story"}},
            {"$project": {**LIST_PROJECTION, "research": 0}},
        ]
        stale = []
        # The stale fallback can include years of archived stories. Mongo's
        # in-memory sort cap is 32 MB, which the pre-group sort can exceed on
        # the production news collection. Permit Mongo to spill this sort to
        # disk so a large archive does not turn the entire feed into a 500.
        try:
            for d in self.collection.aggregate(stale_pipeline, allowDiskUse=True):
                group = (d.get("tenant_id", 0), d.get("scope") or "national", d.get("region"))
                if group not in recent_groups:
                    stale.append(d)
        except OperationFailure as exc:
            if exc.code != 292:
                raise
            # Some MongoDB deployments cannot spill this collection's archive
            # sort even with allowDiskUse. Keep the recent feed available; only
            # the quiet-bucket stale fallback is omitted for this request.
            logger.warning("Skipping stale feed fallback after MongoDB sort memory limit")

        combined = [*recent, *stale]
        def timestamp(value: datetime | None) -> datetime:
            value = value or datetime.min.replace(tzinfo=timezone.utc)
            return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value

        combined.sort(key=lambda d: (timestamp(d.get("published_at") or d.get("created_at")), timestamp(d.get("created_at"))), reverse=True)
        return apply_topic_cards(combined[skip:skip + limit])

    def count(self, language: str | None = None, tenant_ids: list[int] | None = None) -> int:
        """Total matching documents — used for paginated listings."""
        clauses: list[dict] = []
        if language:
            clauses.append(_language_clause(language))
        if tenant_ids is not None:
            tenant_clause: dict = {"tenant_id": {"$in": tenant_ids}}
            if 0 in tenant_ids:
                tenant_clause = {"$or": [tenant_clause, {"tenant_id": {"$exists": False}}]}
            clauses.append(tenant_clause)
        clauses.append(_carded_clause())
        query: dict = {"$and": clauses} if len(clauses) > 1 else (clauses[0] if clauses else {})
        return self.collection.count_documents(query)

    def get_by_id(self, news_id: str) -> Optional[dict]:
        doc = self.collection.find_one({"_id": ObjectId(news_id)})
        return apply_topic_cards([doc])[0] if doc else None

    def get_by_custom_news_id(self, news_id: str) -> Optional[dict]:
        return self.collection.find_one({"news_id": news_id})

    def get_by_source_url(self, source_url: str) -> Optional[dict]:
        return self.collection.find_one({"source_url": source_url})

    def get_latest_news_id(self) -> str | None:
        latest = self.collection.find_one(
            {"news_id": {"$regex": r"^news_\d+$"}},
            {"news_id": 1},
            sort=[("news_id", -1)],
        )
        return latest.get("news_id") if latest else None

    def update(self, news_id: str, updates: dict[str, Any]) -> Optional[dict]:
        updates = {k: v for k, v in updates.items() if v is not None}
        if not updates:
            return self.get_by_id(news_id)
        updates["updated_at"] = datetime.now(timezone.utc)
        self.collection.update_one({"_id": ObjectId(news_id)}, {"$set": updates})
        return self.get_by_id(news_id)

    def upsert_by_source_url(self, source_url: str, doc: dict[str, Any]) -> tuple[dict, bool]:
        now = datetime.now(timezone.utc)
        payload = {
            "news_id": doc["news_id"],
            "headline": doc["headline"],
            "description": doc["description"],
            "summary": doc.get("summary"),
            "source_name": doc.get("source_name"),
            "source_url": source_url,
            "published_at": doc.get("published_at"),
            "language": doc.get("language"),
            "tags": doc.get("tags", []),
            "embedding_ref": doc.get("embedding_ref"),
            # Tenant stamp drives party vs general segmentation in the API.
            "tenant_id": doc.get("tenant_id", 0),
            "tenant_slug": doc.get("tenant_slug", "general"),
            "content_type": doc.get("content_type", "news"),
            "legacy_source": doc.get("legacy_source"),
            "original_sort_timestamp": doc.get("original_sort_timestamp"),
            "updated_at": now,
        }
        payload = {k: v for k, v in payload.items() if v is not None}
        result = self.collection.update_one(
            {"source_url": source_url},
            {"$set": payload, "$setOnInsert": {"created_at": now}},
            upsert=True,
        )
        saved = self.get_by_source_url(source_url)
        return saved, bool(result.upserted_id)
