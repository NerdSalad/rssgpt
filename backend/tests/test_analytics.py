"""Product analytics and the Meta Pixel / Conversions API (services/analytics_service.py, api/v1/analytics.py)."""
from __future__ import annotations

import json

import mongomock
import pytest
from bson import ObjectId
from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.services import analytics_service as an


@pytest.fixture()
def db(monkeypatch):
    d = mongomock.MongoClient().db
    d["analytics_events"].create_index("event_id", unique=True)
    monkeypatch.setattr(an, "_db", lambda: d)
    monkeypatch.delenv("ANALYTICS_ADMINS", raising=False)
    monkeypatch.delenv("META_CAPI_ACCESS_TOKEN", raising=False)
    return d


def ev(name="page_view", event_id="evt_00000001", **extra):
    body = {"name": name, "event_id": event_id, "anon_id": "anon_00000001", "session_id": "sess_00000001",
            "path": "/write?token=secret&email=a@b.c", "referrer": "https://l.instagram.com/x?y=1",
            "page_url": "https://rssgpt.in/write?utm_source=ig&email=a@b.c#frag",
            "utm": {"utm_source": "reel_12", "utm_medium": "social"}, "consent": {"analytics": True, "ads": False}}
    body.update(extra)
    return body


def meta_on(db, monkeypatch):
    db["analytics_config"].insert_one({"_id": "meta", "enabled": True, "pixel_id": "1234567890", "dataset_id": "1234567890"})
    monkeypatch.setenv("META_CAPI_ACCESS_TOKEN", "EAAB-secret-token")
    calls = []

    def post(url, payload):
        calls.append((url, payload))
        return 200, {"events_received": 1, "fbtrace_id": "abc"}

    monkeypatch.setattr(an, "_post_graph", post)
    return calls


def test_an_event_without_consent_or_with_unknown_name_or_bad_ids_is_dropped(db):
    assert an.ingest(ev(consent={"analytics": False}), user_id=None, ip="1.2.3.4", user_agent="UA")["stored"] is False
    assert an.ingest(ev(name="read_private_chat"), user_id=None, ip="1.2.3.4", user_agent="UA")["stored"] is False
    assert an.ingest(ev(event_id="x"), user_id=None, ip="1.2.3.4", user_agent="UA")["stored"] is False
    assert db["analytics_events"].count_documents({}) == 0


def test_an_event_is_stored_once_with_its_address_cleaned(db):
    assert an.ingest(ev(), user_id=None, ip="1.2.3.4", user_agent="UA", site_host="rssgpt.in")["stored"] is True
    assert an.ingest(ev(), user_id=None, ip="1.2.3.4", user_agent="UA")["reason"] == "duplicate"
    doc = db["analytics_events"].find_one()
    assert db["analytics_events"].count_documents({}) == 1
    assert doc["path"] == "/write"  # no query string, no token, no email
    assert doc["source"] == "reel_12" and doc["utm"]["utm_medium"] == "social"
    assert "ip" not in doc and "1.2.3.4" not in json.dumps(doc, default=str)


def test_only_allowed_params_are_kept():
    assert an.clean_params("image_download", {"template": "banner", "size": "insta", "email": "a@b.c"}) == {"template": "banner", "size": "insta"}
    assert an.clean_params("session_end", {"seconds": 999999}) == {"seconds": 86400.0}
    assert an.clean_path("/posts/6b05d969982e1e3d5e3d3821/edit") == "/posts/:id/edit"


def test_meta_gets_a_conversion_only_with_advertising_consent_and_only_once(db, monkeypatch):
    calls = meta_on(db, monkeypatch)
    an.ingest(ev(name="sign_up", event_id="evt_00000002"), user_id=None, ip="1.2.3.4", user_agent="UA")
    assert calls == []  # analytics consent only: nothing to Meta
    an.ingest(ev(name="login", event_id="evt_00000003", consent={"analytics": True, "ads": True}), user_id=None, ip="1.2.3.4", user_agent="UA")
    assert calls == []  # a login is internal, never sent to Meta
    r = an.ingest(ev(name="sign_up", event_id="evt_00000004", consent={"analytics": True, "ads": True}, fbp="fb.1.1.2"),
                  user_id="u1", ip="1.2.3.4", user_agent="UA")
    assert r["meta"] == "sent" and len(calls) == 1
    url, payload = calls[0]
    event = payload["data"][0]
    assert url.endswith("/1234567890/events")
    assert event["event_name"] == "CompleteRegistration" and event["event_id"] == "evt_00000004"
    assert event["event_source_url"] == "https://rssgpt.in/write"  # no query string, no email
    assert set(event["user_data"]) <= {"client_ip_address", "client_user_agent", "fbp", "fbc"}
    assert "u1" not in json.dumps(payload)
    # The same event id again: Meta is not called twice.
    cfg = an.get_config()
    assert an.send_meta(cfg, "CompleteRegistration", event_id="evt_00000004", page_url="", ip="", user_agent="")["status"] == "duplicate"
    assert len(calls) == 1
    assert db["meta_status"].find_one({"_id": "status"})["last_success_event"] == "CompleteRegistration"


def test_a_meta_failure_is_recorded_and_may_be_retried(db, monkeypatch):
    meta_on(db, monkeypatch)
    monkeypatch.setattr(an, "_post_graph", lambda url, payload: (400, {"error": {"message": "Invalid OAuth access token."}}))
    r = an.ingest(ev(name="lead", event_id="evt_00000005", consent={"analytics": True, "ads": True}), user_id=None, ip="1.2.3.4", user_agent="UA")
    assert r["meta"] == "failed"
    assert db["meta_errors"].find_one()["error"] == "Invalid OAuth access token."
    assert db["meta_sent"].count_documents({"_id": "evt_00000005"}) == 0


def test_meta_switched_off_sends_nothing(db, monkeypatch):
    calls = meta_on(db, monkeypatch)
    db["analytics_config"].update_one({"_id": "meta"}, {"$set": {"enabled": False}})
    an.ingest(ev(name="lead", event_id="evt_00000006", consent={"analytics": True, "ads": True}), user_id=None, ip="1.2.3.4", user_agent="UA")
    assert calls == [] and an.public_config() == {"meta_enabled": False, "pixel_id": ""}


def test_an_opted_out_account_is_not_tracked(db):
    uid = str(db["users"].insert_one({"email": "x@y.z", "tracking_opt_out": True}).inserted_id)
    assert an.ingest(ev(), user_id=uid, ip="1.2.3.4", user_agent="UA")["reason"] == "opted out"


def test_roles_grants_revokes_and_the_audit_log(db, monkeypatch):
    monkeypatch.setenv("ANALYTICS_ADMINS", "boss@rssgpt.in, +91 98765 43210")
    boss = {"_id": ObjectId(), "email": "boss@rssgpt.in"}
    by_phone = {"_id": ObjectId(), "phone": "+919876543210"}
    writer = {"_id": ObjectId(), "email": "w@x.in", "username": "writer1", "full_name": "W"}
    db["users"].insert_many([boss, by_phone, writer])
    assert an.role_of(boss) == "admin" and an.role_of(by_phone) == "admin"
    assert an.role_of(writer) == "user" and an.role_of({"is_guest": True, "email": "boss@rssgpt.in"}) == "user"

    class Repo:
        def find_by_identifier(self, ident):
            return db["users"].find_one({"$or": [{"email": ident}, {"username": ident}]})

    monkeypatch.setattr("backend.repositories.users_repo.UsersRepository", Repo)
    actor = {"id": str(boss["_id"]), "email": "boss@rssgpt.in"}
    an.grant("w@x.in", "viewer", actor)
    assert an.role_of(writer) == "viewer"
    assert an.revoke(str(writer["_id"]), actor) is True
    assert an.role_of(writer) == "user"
    assert sorted(a["action"] for a in an.audit_log()) == ["access_granted", "access_revoked"]


def test_the_token_is_never_shown_and_ids_must_be_digits(db, monkeypatch):
    monkeypatch.setenv("META_CAPI_ACCESS_TOKEN", "EAAB-secret-token")
    cfg = an.config_for_admin()
    assert cfg["token_set"] is True and cfg["token_source"] == "environment"
    assert "EAAB" not in json.dumps(cfg, default=str)
    with pytest.raises(ValueError):
        an.save_config({"pixel_id": "12ab"}, {"id": "a"})


def test_the_summary_counts_real_events(db):
    for i, (name, src) in enumerate([("page_view", "reel_12"), ("page_view", "reel_12"), ("sign_up", "reel_12"), ("page_view", "")]):
        an.ingest(ev(name=name, event_id=f"evt_1000000{i}", anon_id=f"anon_000000{i % 2 + 1}", session_id=f"sess_000000{i % 2 + 1}",
                     utm={"utm_source": src} if src else {}, referrer=""), user_id=None, ip="", user_agent="UA")
    s = an.summary(7)["internal"]
    assert s["page_views"] == 3 and s["visitors"] == 2 and s["signups"] == 1
    assert s["signup_rate"] == 50.0
    assert s["sources"][0]["source"] == "reel_12"


# ── The API's permission boundaries ──

def _app(db, monkeypatch, user):
    from backend.api.v1 import analytics as api

    app = FastAPI()
    app.include_router(api.router)
    app.dependency_overrides[api.current_user] = lambda: user
    monkeypatch.setattr(api, "get_current_user_id", lambda auth: (_ for _ in ()).throw(__import__("fastapi").HTTPException(401)))
    return TestClient(app)


def test_a_regular_user_sees_only_their_own(db, monkeypatch):
    user = {"_id": ObjectId(), "id": "u1", "email": "w@x.in"}
    c = _app(db, monkeypatch, user)
    assert c.get("/analytics/summary").status_code == 403
    assert c.get("/analytics/config").status_code == 403
    assert c.put("/analytics/config", json={"enabled": True}).status_code == 403
    assert c.post("/analytics/access", json={"identifier": "x@y.z"}).status_code == 403
    me = c.get("/analytics/me").json()
    assert me["role"] == "user" and me["events"] == []
    assert c.get("/analytics/public-config").json() == {"meta_enabled": False, "pixel_id": ""}


def test_a_viewer_reads_but_cannot_configure(db, monkeypatch):
    uid = ObjectId()
    db["analytics_access"].insert_one({"user_id": str(uid), "role": "viewer"})
    c = _app(db, monkeypatch, {"_id": uid, "id": str(uid), "email": "v@x.in"})
    assert c.get("/analytics/summary?days=30&group=week").status_code == 200
    assert c.get("/analytics/config").status_code == 403
    assert c.get("/analytics/audit").status_code == 403


def test_an_admin_configures_and_the_event_endpoint_takes_a_beacon(db, monkeypatch):
    monkeypatch.setenv("ANALYTICS_ADMINS", "boss@rssgpt.in")
    uid = ObjectId()
    c = _app(db, monkeypatch, {"_id": uid, "id": str(uid), "email": "boss@rssgpt.in"})
    r = c.put("/analytics/config", json={"enabled": True, "pixel_id": "1234567890", "test_event_code": "TEST123"})
    assert r.status_code == 200 and r.json()["pixel_id"] == "1234567890"
    assert c.get("/analytics/public-config").json() == {"meta_enabled": True, "pixel_id": "1234567890"}
    assert c.post("/analytics/event", content=json.dumps(ev()), headers={"Content-Type": "text/plain"}).status_code == 204
    assert db["analytics_events"].count_documents({}) == 1
    assert [a["action"] for a in c.get("/analytics/audit").json()] == ["meta_settings_saved"]
