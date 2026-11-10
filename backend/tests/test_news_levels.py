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
