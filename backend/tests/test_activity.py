"""
The activity log behind the reports: a visit is stored with its address and
link, a first session is a sign-up and a later one a login, a guest is a guest
login, and a failed write never reaches the caller.
"""
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

import mongomock

from backend.services import activity_service as act
from backend.services import report_service as rs


class Req:
    client = SimpleNamespace(host="49.36.10.20")
    headers = {"user-agent": "Mozilla/5.0 Instagram 300.0"}


def _user(age_seconds, guest=False):
    return SimpleNamespace(id="u1", username="u", full_name="Ram", email=None, phone="+911234567890",
                           political_party="BJP", is_guest=guest,
                           created_at=datetime.now(timezone.utc) - timedelta(seconds=age_seconds))


def _session(user, otp_required=False):
    return SimpleNamespace(user=user, tokens={"access_token": "a"}, otp_required=otp_required)


def _kinds(col):
    return [d["type"] for d in col.find()]


def test_visit_keeps_address_and_link(monkeypatch):
    col = mongomock.MongoClient().db["activity"]
    act.record("visit", Req(), None, {"path": "/", "utm_source": "instagram", "referrer": ""}, collection=col)
    doc = col.find_one()
    assert doc["ip"] == "49.36.10.20" and doc["utm_source"] == "instagram"
    assert rs.source_of(doc) == "Instagram"


def test_new_account_is_signup_old_is_login_guest_is_guest(monkeypatch):
    col = mongomock.MongoClient().db["activity"]
    monkeypatch.setattr("backend.db.mongo.db", {"activity": col})
    act.record_session("login", Req(), _session(_user(5)))
    act.record_session("login", Req(), _session(_user(86400 * 30)))
    act.record_session("guest_login", Req(), _session(_user(5, guest=True)))
    act.record_session("login", Req(), _session(_user(5), otp_required=True))   # code sent, no session yet
    assert _kinds(col) == ["signup", "login", "guest_login"]


def test_recording_never_raises():
    class Broken:
        def insert_one(self, _):
            raise RuntimeError("down")

    act.record("visit", Req(), None, None, collection=Broken())


def test_gather_counts_cumulative_window():
    db = mongomock.MongoClient().db
    start = datetime(2026, 11, 28, 4, 30, tzinfo=timezone.utc)
    at = lambda h: start + timedelta(hours=h)  # noqa: E731
    db["activity"].insert_many([
        {"type": "visit", "ip": "10.0.0.1", "created_at": at(1), "utm_source": "instagram"},
        {"type": "visit", "ip": "10.0.0.1", "created_at": at(2)},
        {"type": "visit", "ip": "10.0.0.1", "created_at": at(-1)},      # before the start
    ])
    db["users"].insert_many([
        {"created_at": at(1), "full_name": "A"}, {"created_at": at(2), "full_name": "B"},
        {"created_at": at(2), "is_guest": True}, {"created_at": at(-3), "full_name": "old"},
    ])
    data = rs.gather(db, start, at(3), fetch_places=lambda ips: [])
    assert data["visits"] == 2 and data["unique_visitors"] == 1
    assert [s["name"] for s in data["signups"]] == ["A", "B"] and data["new_guests"] == 1
    assert data["sources"][0] == ("Instagram", 1)


def test_an_image_event_keeps_who_which_post_and_how(monkeypatch):
    from bson import ObjectId
    from fastapi import FastAPI, HTTPException
    from fastapi.testclient import TestClient

    from backend.api.v1 import track

    uid = ObjectId("6b066c0901b684c04a31ddab")
    col = mongomock.MongoClient().db
    col["users"].insert_one({"_id": uid, "full_name": "Ram", "political_party": "BJP", "is_guest": False})
    monkeypatch.setattr("backend.db.mongo.db", col)
    monkeypatch.setattr(track, "get_current_user_id", lambda authorization: str(uid))
    app = FastAPI()
    app.include_router(track.router)
    client = TestClient(app)
    body = {"action": "download", "post_id": "p1", "look": "dark", "template": "ram", "party": "sangh", "size": "8k"}
    assert client.post("/track/image", json=body, headers={"authorization": "Bearer x"}).status_code == 204
    doc = col["activity"].find_one()
    assert doc["type"] == "image" and doc["full_name"] == "Ram"
    assert (doc["action"], doc["post_id"], doc["look"], doc["template"], doc["size"]) == ("download", "p1", "dark", "ram", "8k")
    # The previews of the saved card are kept apart (JPEGs only), and their ids go on the event, not the pictures.
    import base64

    jpeg = base64.b64encode(b"\xff\xd8\xff\xe0" + b"x" * 50).decode()
    body = {**body, "images": [jpeg, base64.b64encode(b"not a jpeg").decode()]}
    assert client.post("/track/image", json=body, headers={"authorization": "Bearer x"}).status_code == 204
    kept = list(col["card_images"].find())
    assert len(kept) == 1 and kept[0]["user_id"] == str(uid) and kept[0]["post_id"] == "p1"
    last = col["activity"].find_one(sort=[("created_at", -1)])
    assert last["image_ids"] == str(kept[0]["_id"]) and "images" not in last
    # An opened card stores no previews.
    assert client.post("/track/image", json={**body, "action": "open"}, headers={"authorization": "Bearer x"}).status_code == 204
    assert col["card_images"].count_documents({}) == 1
    col["activity"].delete_many({"image_ids": {"$exists": True}})
    col["activity"].delete_many({"action": "open"})
    # An unknown action is refused; a request with no valid session is a quiet no-op.
    assert client.post("/track/image", json={"action": "delete"}).status_code == 422

    def refuse(authorization):
        raise HTTPException(status_code=401)

    monkeypatch.setattr(track, "get_current_user_id", refuse)
    assert client.post("/track/image", json={"action": "open"}).status_code == 204
    assert col["activity"].count_documents({}) == 1
