from datetime import datetime, timezone

from bson import ObjectId

from backend.services.news_service import NewsService


def _doc(**extra):
    now = datetime.now(timezone.utc)
    return {"_id": ObjectId(), "news_id": "news_000001", "headline": "Headline", "description": "Body",
            "created_at": now, "updated_at": now, "tenant_slug": "bjp", "tenant_id": 1, **extra}


def test_state_story_carries_its_level_and_state():
    r = NewsService.__new__(NewsService)._to_response(_doc(scope="state", region="Madhya Pradesh"))
    assert r.scope == "state"
    assert r.region == "Madhya Pradesh"


def test_story_without_a_level_is_national():
    # Everything stored before levels existed has no scope field.
    r = NewsService.__new__(NewsService)._to_response(_doc())
    assert r.scope == "national"
    assert r.region is None


def test_akhilesh_yadavs_channel_stays_under_uttar_pradesh(monkeypatch):
    """A state channel's Parliament speech moves to national, except on Akhilesh Yadav's own channel (the SP's UP feed)."""
    import mongomock
    from backend.scripts import build_topic_cards as b

    monkeypatch.setattr(b, "video_titles", lambda: {})
    cards = mongomock.MongoClient().db["topic_cards"]
    title = "दिल्ली में संसद से LIVE भाषण"
    docs = [
        {"_id": 1, "scope": "state", "region": "Uttar Pradesh", "tenant_slug": "congress", "video_title": title},
        {"_id": 2, "scope": "state", "region": "Uttar Pradesh", "tenant_slug": "samajwadi", "video_title": title},
    ]
    cards.insert_many([{"news_oid": 1}, {"news_oid": 2, "scope": "national"}])
    b.add_scopes(cards, docs)
    assert cards.find_one({"news_oid": 1}).get("scope") == "national"
    assert "scope" not in cards.find_one({"news_oid": 2})
