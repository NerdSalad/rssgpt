from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.core.http import register_http_layer


def test_a_crash_still_carries_the_cors_headers(monkeypatch):
    # Without them the browser hides the 500 and reports "could not reach the server".
    monkeypatch.setenv("CORS_ORIGINS", "https://rssgpt.vercel.app")
    app = FastAPI()
    register_http_layer(app)

    @app.post("/boom")
    def boom():
        raise ValueError("missing api key")

    res = TestClient(app, raise_server_exceptions=False).post("/boom", headers={"Origin": "https://rssgpt.vercel.app"})
    assert res.status_code == 500
    assert res.json()["detail"] == "Internal server error."
    assert res.headers.get("access-control-allow-origin") == "https://rssgpt.vercel.app"
