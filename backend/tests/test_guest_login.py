"""Continue as a BJP guest: the account, its limits, and what it cannot do."""
import mongomock
import pytest
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient

from backend.services import guest_service as gs


class FakeAnswers:
    def __init__(self):
        self.rows = {}

    def upsert_answer(self, user_id, question_id, answer, source):
        self.rows[(user_id, question_id)] = (answer, source)


def _svc():
    users = mongomock.MongoClient().db.users
    answers = FakeAnswers()
    return gs.GuestService(users, answers), users, answers


def test_a_guest_is_a_bjp_spokesperson_with_the_demo_preferences():
    svc, _users, answers = _svc()
    user = svc.find_or_create("device-aaaa1111", "1.2.3.4")
    assert user["is_guest"] is True
    assert user["political_party"] == "Bharatiya Janata Party"
    assert user["party_position"] == "rashtriya_pravakta"
    uid = str(user["_id"])
    assert answers.rows[(uid, "party_bjp_q9")] == ("A counter-attack on the opposition's role", "guest_default")
    assert len([k for k in answers.rows if k[0] == uid]) == 15


def test_the_same_browser_gets_the_same_account_back():
    svc, users, _ = _svc()
    a = svc.find_or_create("device-aaaa1111", "1.2.3.4")
    b = svc.find_or_create("device-aaaa1111", "5.6.7.8")
    assert a["_id"] == b["_id"]
    assert users.count_documents({}) == 1
    # Stored only as keyed hashes.
    assert "device-aaaa1111" not in str(a) and "1.2.3.4" not in str(a)


def test_one_address_makes_five_guest_accounts_a_day():
    svc, _, _ = _svc()
    for i in range(gs.GUEST_ACCOUNTS_PER_IP_PER_DAY):
        svc.find_or_create(f"device-{i:08d}", "9.9.9.9")
    with pytest.raises(HTTPException) as e:
        svc.find_or_create("device-99999999", "9.9.9.9")
    assert e.value.status_code == 429
    assert e.value.detail["code"] == "guest_limit"


def test_a_guest_writes_five_posts_a_day(monkeypatch):
    from backend.services.posts_service import PostsService

    monkeypatch.setattr(gs, "is_guest_account", lambda uid: True)
    svc = PostsService.__new__(PostsService)
    svc.repo = type("R", (), {"count_today": lambda self, uid: 4})()
    svc._check_guest_limit("u1")  # the fifth is allowed
    svc.repo = type("R", (), {"count_today": lambda self, uid: 5})()
    with pytest.raises(HTTPException) as e:
        svc._check_guest_limit("u1")
    assert e.value.status_code == 429


def test_a_signed_up_account_has_no_guest_cap(monkeypatch):
    from backend.services.posts_service import PostsService

    monkeypatch.setattr(gs, "is_guest_account", lambda uid: False)
    svc = PostsService.__new__(PostsService)
    svc.repo = type("R", (), {"count_today": lambda self, uid: 50})()
    svc._check_guest_limit("u1")


@pytest.mark.parametrize("guest, code", [(True, 403), (False, 200)])
def test_translate_is_refused_to_a_guest_before_the_service(monkeypatch, guest, code):
    from backend.api.v1 import posts as posts_api
    from backend.core.dependencies import get_current_user_id

    monkeypatch.setattr(gs, "is_guest_account", lambda uid: guest)
    monkeypatch.setattr(posts_api.service, "translate_post", lambda **kw: {"translated_content": "x", "target_language": "en"})
    app = FastAPI()
    app.include_router(posts_api.router)
    app.dependency_overrides[get_current_user_id] = lambda: "u1"
    r = TestClient(app).post("/posts/p1/translate", json={"target_language": "en"})
    assert r.status_code == code
    if guest:
        assert r.json()["detail"]["code"] == "guest_locked"
