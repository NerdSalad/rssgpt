"""
The Sentinel query endpoint: a wrong or missing key is refused, it is closed when no key is set,
it answers only from the cards it finds (none found: empty answer, no sources), a model failure is
503 "Source unavailable", and the 31st call in a minute is 429.
"""
import hashlib

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.api.v1 import sentinel as s

KEY = "snt_test_key"


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setenv("SENTINEL_API_KEY_SHA256", hashlib.sha256(KEY.encode()).hexdigest())
    s._calls.clear()
    app = FastAPI()
    app.include_router(s.router, prefix="/api/v1")
    return TestClient(app)


CARD = {"_id": 1, "headline": "योगी ही चेहरा", "summary": "पार्टी निर्णय लेती है", "speaker": {"en": "Nitin Nabin"},
        "published_at": "2026-12-07 08:21:04", "news_oid": 9}


def _stub(monkeypatch, cards, answer="Yogi stays the face [1]."):
    monkeypatch.setattr(s, "search_terms", lambda text: ["योगी", "Yogi"])
    monkeypatch.setattr(s, "find_cards", lambda terms: cards)
    monkeypatch.setattr(s, "_source", lambda c: s.Source(title=c["headline"], url="https://www.youtube.com/watch?v=x",
                                                         published_at=c["published_at"], channel="BJP", speaker="Nitin Nabin"))
    monkeypatch.setattr(s, "answer_from", lambda *a: answer)


def _ask(client, key=KEY, text="Yogi will be replaced"):
    return client.post("/api/v1/sentinel/query", json={"text": text, "language": "en"}, headers={"X-API-Key": key} if key else {})


def test_bad_or_missing_key_is_401(client, monkeypatch):
    _stub(monkeypatch, [CARD])
    assert _ask(client, key="wrong").status_code == 401
    assert _ask(client, key=None).status_code == 401


def test_closed_without_a_configured_key(client, monkeypatch):
    monkeypatch.delenv("SENTINEL_API_KEY_SHA256")
    assert _ask(client).status_code == 503


def test_answer_with_sources(client, monkeypatch):
    _stub(monkeypatch, [CARD])
    body = _ask(client).json()
    assert body["answer"].endswith("[1].") and body["sources"][0]["speaker"] == "Nitin Nabin"
    assert isinstance(body["latency_ms"], int)


def test_no_cards_means_empty_answer_and_no_model_call(client, monkeypatch):
    _stub(monkeypatch, [])
    monkeypatch.setattr(s, "answer_from", lambda *a: pytest.fail("no cards: the model must not be asked"))
    assert _ask(client).json() == {"answer": "", "sources": [], "latency_ms": _ask(client).json()["latency_ms"]}


def test_unrelated_cards_give_no_sources(client, monkeypatch):
    _stub(monkeypatch, [CARD], answer="")
    body = _ask(client).json()
    assert body["answer"] == "" and body["sources"] == []


def test_model_failure_is_503(client, monkeypatch):
    _stub(monkeypatch, [CARD])

    def boom(*a):
        raise TimeoutError("deepseek")
    monkeypatch.setattr(s, "answer_from", boom)
    r = _ask(client)
    assert r.status_code == 503 and r.json()["detail"] == "Source unavailable"


def test_rate_limit_is_429(client, monkeypatch):
    _stub(monkeypatch, [CARD])
    codes = [_ask(client).status_code for _ in range(s.RATE_PER_MIN + 1)]
    assert codes[-1] == 429 and set(codes[:-1]) == {200}
