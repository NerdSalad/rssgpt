from datetime import datetime, timedelta, timezone

import mongomock
from bson import ObjectId
from fastapi import FastAPI
from fastapi.testclient import TestClient


def test_sangh_feed_is_all_of_rssgpts_own_store_newest_first(monkeypatch):
    import backend.db.mongo as mongo
    from backend.api.v1 import news as news_api

    fake = mongomock.MongoClient().rssgpt
    now = datetime.now(timezone.utc)
    base = {"description": "d", "created_at": now, "updated_at": now, "tenant_slug": "rss", "scope": "national"}
    fake.sangh_news.insert_many([
        {**base, "_id": ObjectId(), "news_id": "s1", "headline": "Fresh speech", "published_at": now - timedelta(hours=5)},
        {**base, "_id": ObjectId(), "news_id": "s2", "headline": "Old speech", "published_at": now - timedelta(days=6)},
    ])
    monkeypatch.setattr(mongo, "db", fake)
    app = FastAPI()
    app.include_router(news_api.router)
    rows = TestClient(app).get("/news/sangh").json()
    assert [r["headline"] for r in rows] == ["Fresh speech", "Old speech"]
