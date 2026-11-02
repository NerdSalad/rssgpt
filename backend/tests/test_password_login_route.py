from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.api.v1 import auth as auth_api


def _client(monkeypatch, seen):
    def fake_login(identifier, password):
        seen.append(identifier)
        from fastapi import HTTPException

        raise HTTPException(status_code=401, detail="Invalid credentials.")

    monkeypatch.setattr(auth_api.service, "login", fake_login)
    auth_api._rate_store.clear()
    auth_api._login_store.clear()
    app = FastAPI()
    app.include_router(auth_api.router)
    return TestClient(app)


def test_a_mobile_number_is_looked_up_as_stored(monkeypatch):
    seen = []
    client = _client(monkeypatch, seen)
    client.post("/auth/login", json={"identifier": "98765 43210", "password": "whatever-1"})
    client.post("/auth/login", json={"identifier": " SmartBhaujan@Gmail.com ", "password": "whatever-1"})
    assert seen == ["+919876543210", "smartbhaujan@gmail.com"]


def test_one_account_takes_at_most_ten_guesses(monkeypatch):
    client = _client(monkeypatch, [])
    codes = []
    for i in range(12):
        # Spread over addresses, so only the per-account limit can stop it.
        monkeypatch.setattr(auth_api, "_ip", lambda request, i=i: f"10.0.0.{i}")
        codes.append(client.post("/auth/login", json={"identifier": "a@b.com", "password": "guess-1234"}).status_code)
    assert codes[:10] == [401] * 10
    assert codes[10:] == [429, 429]
