"""
The Scheduler's collections:

    scheduler_subscriptions  one per user: the form, the plan, the payment state, the times
    scheduler_deliveries     one per send (a slot of a day, a channel), what went and whether it arrived
    scheduler_photos         the writer's cut-out photo for the cards (the app keeps it on the phone only)
    scheduler_captions       a story's caption and hashtags, written once and shared by every subscriber
    scheduler_events         the payment gateways' webhook ids already handled (each is handled once)
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Optional

from bson import ObjectId
from pymongo import ASCENDING, DESCENDING, ReturnDocument


def _now() -> datetime:
    return datetime.now(timezone.utc)


class SchedulerRepository:
    def __init__(self, database=None) -> None:
        if database is None:
            from backend.db.mongo import db as database
        self.db = database
        self.subs = database["scheduler_subscriptions"]
        self.deliveries = database["scheduler_deliveries"]
        self.photos = database["scheduler_photos"]
        self.captions = database["scheduler_captions"]
        self.events = database["scheduler_events"]

    # ── subscriptions ──────────────────────────────────────────────────────
    def get(self, user_id: str) -> Optional[dict]:
        return self.subs.find_one({"user_id": user_id})

    def save_form(self, user_id: str, form: dict[str, Any]) -> dict:
        """Saves the form; a new one starts as a draft. The payment state is never touched here."""
        return self.subs.find_one_and_update(
            {"user_id": user_id},
            {"$set": {**form, "updated_at": _now()}, "$setOnInsert": {"user_id": user_id, "status": "draft", "created_at": _now()}},
            upsert=True,
            return_document=ReturnDocument.AFTER,
        )

    def update(self, user_id: str, fields: dict[str, Any], unset: list[str] | None = None) -> Optional[dict]:
        change: dict[str, Any] = {"$set": {**fields, "updated_at": _now()}}
        if unset:
            change["$unset"] = {k: "" for k in unset}
        return self.subs.find_one_and_update({"user_id": user_id}, change, return_document=ReturnDocument.AFTER)

    def by_provider_id(self, provider: str, provider_sub_id: str) -> Optional[dict]:
        return self.subs.find_one({"provider": provider, "provider_sub_id": provider_sub_id})

    def sendable(self) -> list[dict]:
        """Every schedule that may send now: active, paused (to check its end), or in its grace days."""
        return list(self.subs.find({"status": {"$in": ["active", "paused", "past_due", "cancelled"]}}))

    # ── deliveries ─────────────────────────────────────────────────────────
    def has_delivery(self, sub_id: ObjectId, slot_date: str, slot_time: str, channel: str) -> bool:
        return self.deliveries.count_documents(
            {"sub_id": sub_id, "slot_date": slot_date, "slot_time": slot_time, "channel": channel, "test": {"$ne": True}}, limit=1
        ) > 0

    def add_delivery(self, doc: dict[str, Any]) -> ObjectId:
        return self.deliveries.insert_one({**doc, "created_at": _now()}).inserted_id

    def set_delivery(self, delivery_id: ObjectId, fields: dict[str, Any]) -> None:
        self.deliveries.update_one({"_id": delivery_id}, {"$set": {**fields, "updated_at": _now()}})

    def set_delivery_by_message(self, message_id: str, fields: dict[str, Any]) -> None:
        self.deliveries.update_one({"message_ids": message_id}, {"$set": {**fields, "updated_at": _now()}})

    def recent_deliveries(self, user_id: str, limit: int = 30) -> list[dict]:
        return list(self.deliveries.find({"user_id": user_id}).sort("created_at", DESCENDING).limit(limit))

    def sent_story_ids(self, sub_id: ObjectId, since: datetime) -> set[str]:
        """Stories this schedule already sent lately, so a story is never sent twice."""
        out: set[str] = set()
        for d in self.deliveries.find({"sub_id": sub_id, "created_at": {"$gte": since}, "test": {"$ne": True}}, {"story_ids": 1}):
            out.update(d.get("story_ids") or [])
        return out

    # ── photos, captions, events ───────────────────────────────────────────
    def save_photo(self, user_id: str, data_url: str) -> None:
        self.photos.update_one({"user_id": user_id}, {"$set": {"data_url": data_url, "updated_at": _now()}}, upsert=True)

    def photo(self, user_id: str) -> str:
        doc = self.photos.find_one({"user_id": user_id}, {"data_url": 1})
        return (doc or {}).get("data_url") or ""

    def delete_photo(self, user_id: str) -> None:
        self.photos.delete_one({"user_id": user_id})

    def caption(self, story_id: str, lang: str) -> Optional[dict]:
        return self.captions.find_one({"story_id": story_id, "lang": lang})

    def save_caption(self, story_id: str, lang: str, caption: str, hashtags: list[str]) -> None:
        self.captions.update_one(
            {"story_id": story_id, "lang": lang},
            {"$set": {"caption": caption, "hashtags": hashtags, "updated_at": _now()}},
            upsert=True,
        )

    def first_time_event(self, provider: str, event_id: str) -> bool:
        """True the first time a webhook event is seen; False for a gateway's retry of it."""
        from pymongo.errors import DuplicateKeyError

        try:
            self.events.insert_one({"_id": f"{provider}:{event_id}", "at": _now()})
            return True
        except DuplicateKeyError:
            return False


def ensure_scheduler_indexes(database=None) -> None:
    repo = SchedulerRepository(database)
    repo.subs.create_index([("user_id", ASCENDING)], unique=True, name="uq_sched_user")
    repo.subs.create_index([("provider", ASCENDING), ("provider_sub_id", ASCENDING)], name="idx_sched_provider")
    repo.subs.create_index([("status", ASCENDING)], name="idx_sched_status")
    repo.deliveries.create_index(
        [("sub_id", ASCENDING), ("slot_date", ASCENDING), ("slot_time", ASCENDING), ("channel", ASCENDING)], name="idx_sched_slot"
    )
    repo.deliveries.create_index([("user_id", ASCENDING), ("created_at", DESCENDING)], name="idx_sched_user_created")
    repo.deliveries.create_index([("message_ids", ASCENDING)], name="idx_sched_message")
    repo.photos.create_index([("user_id", ASCENDING)], unique=True, name="uq_sched_photo_user")
    repo.captions.create_index([("story_id", ASCENDING), ("lang", ASCENDING)], unique=True, name="uq_sched_caption")
    repo.events.create_index([("at", ASCENDING)], expireAfterSeconds=60 * 86400, name="ttl_sched_events")
