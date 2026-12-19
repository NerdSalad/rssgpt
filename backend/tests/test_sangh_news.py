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


def test_sangh_brief_lite_is_only_what_the_cards_and_their_order_need(monkeypatch):
    from backend.api.v1 import news as news_api
    from backend.services import sangh_brief

    rows = [{"id": "a", "headline": "H1", "summary": "long summary", "tags": ["x"], "published_at": "2026-11-01T00:00:00", "featured": True}]
    monkeypatch.setattr(sangh_brief, "read", lambda limit: rows[:limit])
    app = FastAPI()
    app.include_router(news_api.router)
    client = TestClient(app)

    lite = client.get("/news/sangh/brief?lite=true")
    assert lite.json() == [{"id": "a", "headline": "H1", "published_at": "2026-11-01T00:00:00", "featured": True}]
    assert "max-age=60" in lite.headers["cache-control"]
    full = client.get("/news/sangh/brief")
    assert full.json()[0]["summary"] == "long summary" and full.json()[0]["tags"] == ["x"]


def test_rewrite_check_catches_names_not_common_words():
    from backend.scripts.anonymize_sangh_news import leaks

    def out(text):
        return {"headline": text, "description": "", "summary": ""}

    # Still names the speaker or Dr Bhagwat: rejected.
    assert leaks(out("मोहन भागवत ने परिवार पर बात की"), "सरसंघचालक डॉ. मोहन भागवत", False)
    assert leaks(out("कन्हैया लाल जैन का आभार"), "कन्हैया लाल जैन", False)
    # The scripture, a word that only contains a name, or the idea itself in the loose pass: kept.
    assert not leaks(out("श्रीमद्भागवत और भागवत कथा जीवन सिखाती है"), "भक्ति वेदांत वन महाराज", False)
    assert not leaks(out("साहस से समाज बदलता है"), "स्वामी कृष्ण साह", False)
    assert not leaks(out("परिवर्तन भाषणों से नहीं, आचरण से आता है"), "अरुण कुमार", True)
    assert not leaks(out("स्थानीय बाज़ार में रौनक है"), "स्थानीय व्यापारी", True)
