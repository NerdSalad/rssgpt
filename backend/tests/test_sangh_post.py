"""A swayamsevak's post on a Sangh story: its own writer, never political."""
from datetime import datetime, timezone

import mongomock
import pytest
from bson import ObjectId
from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.pipeline import sangh_post


def _setup(monkeypatch):
    import backend.services.posts_service as ps
    from backend.repositories.posts_repo import PostsRepository

    fake = mongomock.MongoClient().rssgpt
    monkeypatch.setattr(ps, "db", fake)
    uid = fake.users.insert_one({"name": "Swayamsevak", "state": "Maharashtra"}).inserted_id
    sid = fake.sangh_news.insert_one({
        "news_id": "sangh_x_01", "headline": "पंच परिवर्तन आचरण में उतरे", "description": "d", "summary": "s",
        "speaker": "सरसंघचालक डॉ. मोहन भागवत", "quote": "कृति से आदत बनती है।", "context": "…कृति से आदत बनती है…",
        "published_at": datetime(2026, 10, 20, tzinfo=timezone.utc),
        "created_at": datetime.now(timezone.utc), "updated_at": datetime.now(timezone.utc),
    }).inserted_id
    svc = ps.PostsService.__new__(ps.PostsService)
    svc.repo = PostsRepository.__new__(PostsRepository)
    svc.repo.collection = fake.posts
    svc.news_repo = type("N", (), {"get_by_id": lambda self, i: None})()
    monkeypatch.setattr(svc, "_is_test_account", lambda uid: True)
    monkeypatch.setattr(svc, "_fit_platform", lambda text, platform: text)
    monkeypatch.setattr(ps.settings, "deepseek_api_key", "test-key")
    return ps, svc, fake, str(uid), str(sid)


def test_a_sangh_story_goes_to_the_sangh_writer_not_the_party_one(monkeypatch):
    ps, svc, fake, uid, sid = _setup(monkeypatch)
    seen = {}

    def fake_writer(**kw):
        seen.update(kw)
        return "शीर्षक\n\nपोस्ट\n\n#सेवा"

    monkeypatch.setattr(sangh_post, "generate_sangh_post", fake_writer)
    monkeypatch.setattr(svc, "_rag_stack", lambda *a, **k: pytest.fail("party corpus used for a Sangh post"))
    res = svc.generate_post_for_news(user_id=uid, news_id=sid, tone="inspiring", platform="x")
    assert res.post.content.startswith("शीर्षक")
    stored = fake.posts.find_one({})
    assert stored["generation_meta"]["sangh"] is True
    profile = seen["profile"]
    assert "political_party" not in profile and "party_position" not in profile
    assert seen["story"]["context"]


def test_refining_a_sangh_post_stays_on_the_sangh_writer(monkeypatch):
    ps, svc, fake, uid, sid = _setup(monkeypatch)
    calls = []
    monkeypatch.setattr(sangh_post, "generate_sangh_post", lambda **kw: calls.append(kw) or f"मसौदा {len(calls)}")
    first = svc.generate_post_for_news(user_id=uid, news_id=sid, platform="facebook")
    req = ps.PostRegenerateRequest(refinement_note="छोटा करो", language="hi")
    out = svc.regenerate_from_snapshot(source_post_id=first.post.id, current_user_id=uid, payload=req)
    assert out.post.content == "मसौदा 2"
    assert calls[1]["refinement_note"] == "छोटा करो"
    assert calls[1]["previous_post"] == "मसौदा 1"


class _Client:
    """Returns the drafts in order, like a model asked again."""

    def __init__(self, drafts):
        self.drafts = list(drafts)
        self.chat = self
        self.completions = self

    def create(self, **kw):
        text = self.drafts.pop(0)
        msg = type("M", (), {"content": text})()
        return type("R", (), {"choices": [type("C", (), {"message": msg})()]})()


def _write(drafts, tmp_path):
    (tmp_path / sangh_post.PROMPT_NAME).write_text("prompt", encoding="utf-8")
    return sangh_post.generate_sangh_post(
        client=_Client(drafts), model="m", prompts_dir=tmp_path,
        story={"headline": "h", "context": "c"}, profile={"target_platform": "Facebook"}, language="hi",
    )


def test_a_draft_naming_a_party_is_asked_again(tmp_path):
    out = _write(["भाजपा की सरकार ने किया\n\n#भाजपा", "समाज संगठित हो।\n\n#सेवा"], tmp_path)
    assert out.startswith("समाज संगठित हो")


def test_two_political_drafts_give_nothing(tmp_path):
    assert _write(["कांग्रेस ने रोका", "चुनाव में वोट दें"], tmp_path) == ""


FULL = "सर्दी पराए देश की, पर जोश हिंदुस्तान का।\nहर मन में है सपना एक, हर सांस में अभियान का।\n\nसमाज संगठित हो।\n\n#सेवा"


def test_a_bare_slogan_couplet_is_asked_again_once(tmp_path):
    thin = "सत्य पर टिके रहें,\nधर्म पर टिके रहें।\n\nसमाज संगठित हो।\n\n#सेवा"
    assert sangh_post.thin_couplet(thin) and not sangh_post.thin_couplet(FULL)
    assert _write([thin, FULL], tmp_path) == FULL
    # A full couplet the first time is kept, with no second call.
    assert _write([FULL], tmp_path) == FULL


def test_national_questions_are_allowed_parties_and_politicians_are_not():
    assert sangh_post.political_words("देश की सुरक्षा और जनसंख्या संतुलन पर सरकार की नीति") == []
    assert sangh_post.political_words("मोदी जी और विपक्ष") == ["मोदी", "विपक्ष"]
    assert sangh_post.political_words("#BJP #Congress") == ["BJP", "Congress"]


def test_a_sangh_story_opens_by_id(monkeypatch):
    import backend.db.mongo as mongo
    from backend.api.v1 import news as news_api

    fake = mongomock.MongoClient().rssgpt
    now = datetime.now(timezone.utc)
    sid = fake.sangh_news.insert_one({
        "news_id": "sangh_x_01", "headline": "Speech story", "description": "d", "context": "secret transcript",
        "created_at": now, "updated_at": now,
    }).inserted_id
    monkeypatch.setattr(mongo, "db", fake)
    monkeypatch.setattr(news_api.service.repo, "get_by_id", lambda i: None)
    app = FastAPI()
    app.include_router(news_api.router)
    body = TestClient(app).get(f"/news/{sid}").json()
    assert body["headline"] == "Speech story"
    assert "secret transcript" not in str(body)
    assert TestClient(app).get(f"/news/{ObjectId()}").status_code == 404


def test_sangh_parts_split_the_tags_off_and_suggest_sangh_ones():
    from backend.services.posts_service import PostsService
    from backend.services.topic_flow import compose

    svc = PostsService.__new__(PostsService)
    text = "पहली पंक्ति,\nदूसरी पंक्ति।\n\nसंदेश का भाग।\n\n#हिंदुत्व #संघ_शक्ति"
    parts = svc._sangh_parts(text, {"tags": ["पंच परिवर्तन"], "speaker": "डॉ. मोहन भागवत"})
    assert parts["couplet"] == "पहली पंक्ति,\nदूसरी पंक्ति।"
    assert parts["post"] == "संदेश का भाग।"
    assert parts["suggested_hashtags"][0] == "#पंच_परिवर्तन"
    assert "#मोहन_भागवत" not in parts["suggested_hashtags"]
    assert not any(t in parts["suggested_hashtags"] for t in ("#BJP", "#भाजपा"))
    assert compose(parts, ["#RSS"]).endswith("संदेश का भाग।\n\n#RSS")


BODY = ("ओसाका के विश्व मंच पर भारत के पवेलियन को लाखों लोगों ने देखा और उसके डिज़ाइन को सम्मान भी मिला। "
        "यह हमारी सांस्कृतिक विरासत और वैश्विक प्रतिष्ठा का प्रमाण है।")


def test_a_couplet_split_by_a_blank_line_stays_whole():
    """7 Dec mail: the couplet's second line ended up in the words, and the card showed half."""
    from backend.services.posts_service import PostsService

    svc = PostsService.__new__(PostsService)
    text = f"भारत की संस्कृति, विश्व की शान\n\nहमारी विरासत, सबका अभिमान।\n\n{BODY}\n\n#हिंदुत्व #संघ_शताब्दी"
    parts = svc._sangh_parts(text, {})
    assert parts["couplet"] == "भारत की संस्कृति, विश्व की शान\nहमारी विरासत, सबका अभिमान।"
    assert parts["post"] == BODY
    assert sangh_post.join_couplet(text).startswith("भारत की संस्कृति, विश्व की शान\nहमारी विरासत, सबका अभिमान।\n\nओसाका")


def test_a_whole_couplet_and_a_one_line_title_are_left_as_they_are():
    whole = f"पहली पंक्ति,\nदूसरी पंक्ति।\n\n{BODY}\n\n#संघ"
    assert sangh_post.join_couplet(whole) == whole
    # A long first paragraph is the words, not a couplet line.
    assert sangh_post.join_couplet(f"{BODY}\n\nदूसरा अनुच्छेद।\n\n#संघ").startswith(BODY + "\n\n")
