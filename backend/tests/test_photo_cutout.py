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
    monkeypatch.setattr(cs, "mask_for", lambda b: b"PNG" if b else b"")
    client = TestClient(app)
    assert client.post("/api/v1/photo/mask", content=_jpeg(), headers={"Content-Type": "image/jpeg"}).status_code == 401
    app.dependency_overrides[get_current_user_id] = lambda: "u1"
    try:
        r = client.post("/api/v1/photo/mask", content=_jpeg(), headers={"Content-Type": "image/jpeg"})
        assert r.status_code == 200 and r.headers["content-type"] == "image/png" and r.content == b"PNG"
        assert client.post("/api/v1/photo/mask", content=b"").status_code == 400

        def missing(_):
            raise cs.CutoutUnavailable("no model")

        monkeypatch.setattr(cs, "mask_for", missing)
        assert client.post("/api/v1/photo/mask", content=_jpeg()).status_code == 503
    finally:
        app.dependency_overrides.pop(get_current_user_id, None)


def test_the_api_passes_the_photo_to_the_cutout_lambda_and_back():
    import base64

    seen = {}

    def lam(req):
        seen["photo"] = base64.b64decode(req["image_b64"])
        return {"mask_b64": base64.b64encode(b"MASK").decode()}

    assert cs.mask_for(b"PHOTO", invoke=lam) == b"MASK" and seen["photo"] == b"PHOTO"
    with pytest.raises(ValueError):
        cs.mask_for(b"x", invoke=lambda r: {"error": "not_image"})
    with pytest.raises(cs.CutoutUnavailable):
        cs.mask_for(b"x", invoke=lambda r: {})


def test_the_cutout_lambdas_own_entry(monkeypatch):
    import base64

    from backend.services import cutout_lambda

    monkeypatch.setattr(cs, "person_mask", lambda b: b"M" if b == b"P" else (_ for _ in ()).throw(ValueError("no")))
    assert cutout_lambda.handler({"image_b64": base64.b64encode(b"P").decode()}, None) == {"mask_b64": base64.b64encode(b"M").decode()}
    assert cutout_lambda.handler({"image_b64": base64.b64encode(b"Q").decode()}, None) == {"error": "not_image"}
