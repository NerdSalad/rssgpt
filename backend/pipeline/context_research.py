"""
Extra context for an RSS-GPT post, gathered beside AmbedkarGPT's claim research.

Three sources, each optional and best-effort (any failure yields nothing, never
an error, so a search outage cannot cost a user their post):

  historical_context  The historical record behind the story, from a live web
                      search. Every fact must be quoted verbatim from a page
                      that was actually fetched, or it is dropped.
  opposition_record   What the opposition party itself has said before on this
                      subject, from its transcript corpus and knowledge graph
                      (copied from AmbedkarGPT), so a post can hold them to it.
  ambedkar_reference  Passages from Dr. Ambedkar's Writings and Speeches on the
                      Memgraph knowledge graph, when MEMGRAPH_URI is configured.
"""

from __future__ import annotations

import json
import logging
import re
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from pathlib import Path
from typing import Any

from backend.pipeline.web_research import _norm_for_match, fetch_documents, search_urls

logger = logging.getLogger(__name__)

_BACKEND = Path(__file__).resolve().parent.parent
_OPPOSITION_CORPORA = {
    "congress": ("Indian National Congress", _BACKEND / "data/semrag/congress"),
    "samajwadi": ("Samajwadi Party", _BACKEND / "data/semrag/samajwadi"),
}
_PARTY_WORDS = {
    "congress": ("congress", "कांग्रेस", "काँग्रेस", "राहुल", "rahul gandhi", "खड़गे", "खरगे", "kharge"),
    "samajwadi": ("samajwadi", "समाजवादी", "सपा", "अखिलेश", "akhilesh"),
}

# Function words that make unrelated Hindi/English passages look alike.
_STOP = set("""
के की का है हैं में और को से पर ने भी यह वह ये वो एक कि तो जो था थी थे हो रहा रही रहे गया गई कर करने किया
लिए साथ नहीं अब जब तक बहुत सब हम आप उन इस उस इन कोई कुछ हर क्या क्यों कैसे सकता सकते होगा होगी जी
the and for that this with are was were from have has not but they their you our will been into about
""".split())

MAX_QUERIES = 3
MAX_FACTS = 5
_DOC_CHARS = 9000


# ─── Opposition record (local corpus + knowledge graph) ──────────────────

def parties_in_story(story_text: str, tenant_slug: str) -> list[str]:
    """The opposition parties a story is from or talks about."""
    found = [tenant_slug] if tenant_slug in _OPPOSITION_CORPORA else []
    hay = (story_text or "").lower()
    for slug, words in _PARTY_WORDS.items():
        if slug not in found and any(w in hay for w in words):
            found.append(slug)
    return found


@lru_cache(maxsize=4)
def _load(slug: str) -> tuple[tuple[dict, ...], tuple[dict, ...], dict]:
    _, folder = _OPPOSITION_CORPORA[slug]
    chunks: tuple[dict, ...] = ()
    relations: tuple[dict, ...] = ()
    names: dict = {}
    try:
        raw = json.loads((folder / "semrag_chunks.json").read_text(encoding="utf-8"))
        raw = raw.get("chunks", raw) if isinstance(raw, dict) else raw
        chunks = tuple(c for c in raw if isinstance(c, dict))
    except (OSError, ValueError):
        pass
    try:
        graph = json.loads((folder / "semrag_graph.json").read_text(encoding="utf-8"))
        relations = tuple(graph.get("relations") or [])
        names = {e["entity_id"]: e.get("canonical_name", "") for e in graph.get("entities") or []}
    except (OSError, ValueError):
        pass
    return chunks, relations, names


def opposition_record(story_text: str, tenant_slug: str, *, per_party: int = 2) -> list[dict[str, Any]]:
    from backend.pipeline.multi_rag import _tokenize, lexical_rank

    out: list[dict[str, Any]] = []
    query_tokens = set(_tokenize(story_text)) - _STOP
    for slug in parties_in_story(story_text, tenant_slug):
        party, _ = _OPPOSITION_CORPORA[slug]
        chunks, relations, names = _load(slug)
        for c in lexical_rank(chunks, story_text, per_party):
            if c.get("retrieval_score", 0) < 0.15:
                continue
            out.append({
                "party": party,
                "kind": "statement",
                "video_title": c.get("video_title", ""),
                "video_link": c.get("video_link", ""),
                "text": (c.get("chunk_text") or "")[:900],
            })
        scored = []
        for rel in relations:
            ev = rel.get("evidence_text") or ""
            overlap = len(query_tokens & (set(_tokenize(ev)) - _STOP))
            if overlap >= 4:
                scored.append((overlap, rel))
        for _, rel in sorted(scored, key=lambda x: -x[0])[:3]:
            head, tail = names.get(rel.get("head_entity_id"), ""), names.get(rel.get("tail_entity_id"), "")
            out.append({
                "party": party,
                "kind": "graph_fact",
                "fact": f"{head} --{rel.get('relation')}--> {tail}",
                "text": rel.get("evidence_text", ""),
            })
    return out


# ─── Historical record (live web search) ─────────────────────────────────

def _read(prompts_dir: Path, name: str) -> str:
    return (prompts_dir / name).read_text(encoding="utf-8")


def _json_from(text: str) -> Any:
    text = (text or "").strip()
    m = re.search(r"```(?:json)?\s*(.*?)```", text, re.S)
    if m:
        text = m.group(1)
    start = min([i for i in (text.find("{"), text.find("[")) if i >= 0], default=-1)
    if start < 0:
        return None
    try:
        return json.loads(text[start:])
    except ValueError:
        try:
            return json.loads(text[start:text.rfind("}" if text[start] == "{" else "]") + 1])
        except ValueError:
            return None


def _chat(client, model: str, system: str, user: str, max_tokens: int = 6000) -> str:
    resp = client.chat.completions.create(
        model=model,
        messages=[{"role": "system", "content": system}, {"role": "user", "content": user}],
        temperature=0.2,
        max_tokens=max_tokens,
    )
    return resp.choices[0].message.content or ""


def history_research(
    client,
    model: str,
    *,
    story: str,
    transcript: str,
    story_side: str,
    prompts_dir: Path,
    searxng_url: str,
) -> list[dict[str, Any]]:
    """
    Plan a few history searches for this story, run them, and keep only the
    facts that can be quoted from a fetched page.

    story_side: "own" (BJP channel), "opposition" (Congress / Samajwadi
    channel) or "general".
    """
    plan = _json_from(_chat(
        client, model,
        _read(prompts_dir, "history_queries_system.txt"),
        _read(prompts_dir, "history_queries_user.txt")
        .replace("{story_side}", story_side)
        .replace("{story}", story[:3000])
        .replace("{transcript}", (transcript or "")[:3000]),
        max_tokens=3000,
    ))
    queries = [q for q in (plan or {}).get("queries", []) if isinstance(q, dict) and q.get("query")][:MAX_QUERIES]
    logger.info("[history] %d search(es) planned", len(queries))
    if not queries:
        return []

    def run(q: dict) -> tuple[dict, str]:
        try:
            results = search_urls(q["query"], base_url=searxng_url, top_k=5)
            return q, fetch_documents(results[:4])[:_DOC_CHARS]
        except Exception as exc:  # noqa: BLE001 - best effort
            logger.warning("[history] search failed for %r: %s", q.get("query"), exc)
            return q, ""

    with ThreadPoolExecutor(max_workers=MAX_QUERIES) as pool:
        searched = [(q, docs) for q, docs in pool.map(run, queries) if docs]
    if not searched:
        return []

    blocks = "\n\n".join(
        f"=== SEARCH {i + 1}: {q.get('angle', '')}\nQUERY: {q['query']}\n\n{docs}"
        for i, (q, docs) in enumerate(searched)
    )
    found = _json_from(_chat(
        client, model,
        _read(prompts_dir, "history_facts_system.txt"),
        _read(prompts_dir, "history_facts_user.txt")
        .replace("{story_side}", story_side)
        .replace("{story}", story[:2000])
        .replace("{documents}", blocks),
    ))
    facts = (found or {}).get("facts", []) if isinstance(found, dict) else []

    # A fact stays only if its quote is really on the page it cites.
    corpus = {}
    for _, docs in searched:
        for block in docs.split("--- SOURCE: ")[1:]:
            m = re.search(r"^URL: (\S+)", block, re.M)
            if m:
                corpus[m.group(1)] = _norm_for_match(block)
    kept: list[dict[str, Any]] = []
    for f in facts:
        if not isinstance(f, dict):
            continue
        quote, url = _norm_for_match(f.get("quote", "")), (f.get("source_url") or "").strip()
        page = corpus.get(url, "")
        if quote and len(quote) >= 20 and page and quote in page:
            kept.append({
                "fact": f.get("fact", ""),
                "year": f.get("year", ""),
                "use_as": f.get("use_as", ""),
                "quote": f.get("quote", ""),
                "source_url": url,
                "outlet": f.get("outlet", ""),
            })
        if len(kept) >= MAX_FACTS:
            break
    logger.info("[history] %d fact(s) proposed, %d verified against their pages", len(facts), len(kept))
    return kept


# ─── Ambedkar's writings (Memgraph, optional) ────────────────────────────

def ambedkar_reference(story: str) -> list[dict[str, Any]]:
    import os

    if not os.getenv("MEMGRAPH_URI"):
        return []
    try:
        from backend.semrag.memgraph_retriever import query_semrag

        res = query_semrag(story[:1500], top_chunks=3)
    except Exception as exc:  # noqa: BLE001 - best effort
        logger.warning("[ambedkar] graph unavailable: %s", exc)
        return []
    out = []
    for c in res.get("chunks", []):
        text = (c.get("text") or "").strip()
        if text:
            out.append({
                "source": f"Dr. B. R. Ambedkar, Writings and Speeches, Vol. {c.get('volume', 1)}",
                "text": text[:1200],
            })
    return out


# ─── Entry point ─────────────────────────────────────────────────────────

def gather_context(
    *,
    client,
    model: str,
    article: dict[str, Any],
    transcript: str,
    story_side: str,
    prompts_dir: Path,
    searxng_url: str,
    with_history: bool = True,
) -> dict[str, Any]:
    story = "\n".join(str(article.get(k) or "") for k in ("title", "description", "content")).strip()
    tenant = str(article.get("tenant_slug") or "")
    ctx: dict[str, Any] = {"historical_context": [], "opposition_record": [], "ambedkar_reference": []}
    with ThreadPoolExecutor(max_workers=3) as pool:
        fut_hist = pool.submit(
            history_research, client, model, story=story, transcript=transcript, story_side=story_side,
            prompts_dir=prompts_dir, searxng_url=searxng_url,
        ) if with_history and client is not None else None
        fut_opp = pool.submit(opposition_record, f"{story}\n{transcript[:2000]}", tenant)
        fut_amb = pool.submit(ambedkar_reference, story)
        for key, fut in (("historical_context", fut_hist), ("opposition_record", fut_opp), ("ambedkar_reference", fut_amb)):
            if fut is None:
                continue
            try:
                ctx[key] = fut.result(timeout=90)
            except Exception as exc:  # noqa: BLE001 - best effort
                logger.warning("[context] %s failed: %s", key, exc)
    return ctx
