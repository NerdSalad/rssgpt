import time

from backend.pipeline import web_research
from backend.pipeline.web_research import SearchResult, fetch_documents


def test_a_slow_page_falls_back_to_its_snippet_within_the_budget(monkeypatch):
    # One site that never answers must not hold the post: the others are used,
    # the slow one by its search snippet.
    def fake_extract(result, timeout):
        if "slow" in result.url:
            time.sleep(3)
            return "never used"
        return "Full text of the fast page. " * 20

    monkeypatch.setattr(web_research, "_extract_one", fake_extract)
    results = [
        SearchResult(title="Fast", url="https://fast.example/a", snippet="fast snippet"),
        SearchResult(title="Slow", url="https://slow.example/b", snippet="slow snippet"),
    ]
    started = time.perf_counter()
    out = fetch_documents(results, budget=0.5)
    assert time.perf_counter() - started < 1.5
    assert "Full text of the fast page." in out
    assert "slow snippet" in out
    assert "never used" not in out
