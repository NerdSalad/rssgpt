"""The writer's photo, its person marked on the server: the mask's shape, the day's cap, the route."""
import io

import mongomock
import numpy as np
import pytest
from fastapi.testclient import TestClient
from PIL import Image

from backend.api.v1 import photo as photo_api
from backend.core.dependencies import get_current_user_id
from backend.main import app
from backend.services import cutout_service as cs


def _jpeg(w=300, h=500):
    out = io.BytesIO()
    Image.new("RGB", (w, h), (200, 120, 60)).save(out, format="JPEG")
    return out.getvalue()


def _person_in_the_middle(x):
    # logits: high in the middle third (the person), low elsewhere
    n = x.shape[-1]
    z = np.full((1, 1, n, n), -8.0, dtype=np.float32)
    z[:, :, n // 3 : 2 * n // 3, n // 3 : 2 * n // 3] = 8.0
    return z


def test_the_mask_is_the_photos_size_and_marks_the_person():
    png = cs.person_mask(_jpeg(300, 500), run=_person_in_the_middle)
    m = Image.open(io.BytesIO(png))
    assert m.mode == "L" and m.size == (300, 500)
    assert m.getpixel((150, 250)) > 240 and m.getpixel((10, 10)) < 15


def test_a_large_photo_is_shrunk_and_a_non_photo_refused():
    m = Image.open(io.BytesIO(cs.person_mask(_jpeg(3200, 2000), run=_person_in_the_middle)))
    assert max(m.size) == cs.MAX_SIDE
    with pytest.raises(ValueError):
        cs.person_mask(b"not an image", run=_person_in_the_middle)


def test_the_days_cap(monkeypatch):
    db = mongomock.MongoClient().db
    monkeypatch.setattr(cs, "DAILY_CAP", 2)
    assert cs.count_use(db, "u1") == 1
    assert cs.count_use(db, "u1") == 2
    with pytest.raises(cs.TooMany):
        cs.count_use(db, "u1")
    assert cs.count_use(db, "u2") == 1  # each account its own


def test_the_route(monkeypatch):
    db = mongomock.MongoClient().db
    monkeypatch.setattr(photo_api, "_db", lambda: db)
    monkeypatch.setattr(cs, "person_mask", lambda b: b"PNG" if b else b"")
    client = TestClient(app)
    assert client.post("/api/v1/photo/mask", content=_jpeg(), headers={"Content-Type": "image/jpeg"}).status_code == 401
    app.dependency_overrides[get_current_user_id] = lambda: "u1"
    try:
        r = client.post("/api/v1/photo/mask", content=_jpeg(), headers={"Content-Type": "image/jpeg"})
        assert r.status_code == 200 and r.headers["content-type"] == "image/png" and r.content == b"PNG"
        assert client.post("/api/v1/photo/mask", content=b"").status_code == 400

        def missing(_):
            raise cs.CutoutUnavailable("no model")

        monkeypatch.setattr(cs, "person_mask", missing)
        assert client.post("/api/v1/photo/mask", content=_jpeg()).status_code == 503
    finally:
        app.dependency_overrides.pop(get_current_user_id, None)
