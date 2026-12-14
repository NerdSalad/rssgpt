import logging

from fastapi import APIRouter, Query, Response

from backend.rssgpt import OWN_PARTY_SLUG
from backend.schemas.news import NewsResponse
from backend.services.news_service import NewsService


# Read-only: news is written by AmbedkarGPT's pipeline into its own database,
# so RSS-GPT exposes no create or update route for it.
router = APIRouter(prefix="/news", tags=["news"])
service = NewsService()


@router.get("/tenants")
def list_tenants() -> dict:
    """Tenant registry, so the client can label a story's source."""
    from backend.tenants import load_tenants

    return {
        "tenants": [
            {
                "tenant_id": t.tenant_id,
                "slug": t.slug,
                "name": t.name,
                "is_general": t.is_general,
                "is_opposition": t.is_opposition,
                "is_own_party": t.slug == OWN_PARTY_SLUG,
            }
            for t in load_tenants()
        ]
    }


import time as _time

_LIST_CACHE: dict = {}
_LIST_TTL = 120
logger = logging.getLogger(__name__)


@router.get("/", response_model=list[NewsResponse])
def list_news(
    limit: int = Query(default=100, ge=1, le=1000),
    skip: int = Query(default=0, ge=0),
    include_summary: bool = Query(default=True),
    language: str | None = Query(default=None),
    tenant: str | None = Query(
        default=OWN_PARTY_SLUG,
        description="Tenant id or slug. Defaults to the own party's feed.",
    ),
    include_general: bool = Query(default=True),
    include_opposition: bool = Query(default=True),
) -> list[NewsResponse]:
    # Kept two minutes in this Lambda: the news changes every quarter hour, and
    # the database's bandwidth, not the query, is what makes a read slow.
    key = (limit, skip, include_summary, language, tenant, include_general, include_opposition)
    from backend.services import feed_snapshot

    is_feed_query = dict(zip(("limit", "skip", "include_summary", "language", "tenant", "include_general", "include_opposition"), key)) == feed_snapshot.FEED_QUERY
    hit = _LIST_CACHE.get(key)
    if hit and _time.monotonic() - hit[0] < _LIST_TTL:
        return hit[1]
    if is_feed_query:
        rows = feed_snapshot.read()
        if rows is not None:
            return rows
    result = service.list(
        limit=limit,
        skip=skip,
        include_summary=include_summary,
        language=language,
        tenant=tenant,
        include_general=include_general,
        include_opposition=include_opposition,
    )
    if is_feed_query:
        # The shared feed snapshot normally comes from the topic-card task.
        # If that task is offline or its snapshot expired, save this successful
        # response so the next browser and Lambda instance do not repeat the
        # slow cross-cluster news query.
        try:
            feed_snapshot.write(result)
        except Exception:  # noqa: BLE001 - serving the feed must not depend on cache writes
            logger.warning("Could not refresh the shared party feed snapshot", exc_info=True)
    if len(_LIST_CACHE) > 64:
        _LIST_CACHE.clear()
    _LIST_CACHE[key] = (_time.monotonic(), result)
    return result


@router.get("/topics")
def list_topics() -> list[dict]:
    """The Topics page (local trial): hot stories of the last three days grouped by issue (scripts/build_topics.py)."""
    from backend.db.mongo import db

    return list(db["topics"].find({}, {"_id": 0, "side": 1, "name": 1, "ids": 1, "count": 1, "heat": 1, "regions": 1}).sort([("heat", -1), ("count", -1)]))


@router.get("/sangh/brief/count")
def sangh_brief_count() -> dict[str, int]:
    """Total stories in the Sangh feed, without downloading their content."""
    from backend.services import sangh_brief

    return {"count": sangh_brief.count()}


_LITE_FIELDS = ("id", "headline", "published_at", "featured")


@router.get("/sangh/brief")
def list_sangh_brief(
    response: Response,
    limit: int = Query(default=6000, ge=1, le=10000),
    lite: bool = Query(default=False),
) -> list[dict]:
    """
    The swayamsevak feed's list. `lite` is only what the cards and their order
    need (id, headline, date, pinned): all of the stories at about a third of the
    size, so the feed can paint, in its final order, from one small request. The
    summary and tags (for the search and the topic filter) come with the full list.
    """
    rows = _sangh_rows(limit)
    # The list changes every quarter hour at most: a browser may reuse it a minute
    # and show a stale one for five more while it fetches a fresh one.
    response.headers["Cache-Control"] = "public, max-age=60, stale-while-revalidate=300"
    if lite:
        return [{k: r.get(k) for k in _LITE_FIELDS} for r in rows]
    return rows


def _sangh_rows(limit: int) -> list[dict]:
    """
    Every Sangh story, newest first, with only what the feed shows and filters on
    (the headline, the start of the summary, the tags). Small enough that the
    whole store fits Lambda's 6 MB response limit; a story opens in full through
    /{news_id}.
    """
    from backend.db.mongo import db
    from backend.pipeline.text_clean import no_dashes
    from backend.services import sangh_brief

    # The small copy kept for the feed (services/sangh_brief.py); the store
    # itself only until that copy is first built.
    brief = sangh_brief.read(limit)
    if brief is not None:
        return brief

    docs = (
        db["sangh_news"]
        .find(
            {"hidden_from_ui": {"$ne": True}},
            {"headline": 1, "summary": 1, "description": 1, "tags": 1, "published_at": 1, "featured": 1},
        )
        .sort("published_at", -1)
        .limit(limit)
    )
    return [
        {
            "id": str(d["_id"]),
            "headline": no_dashes(d["headline"]),
            "summary": no_dashes(d.get("summary") or d.get("description") or "")[:100],
            "tags": d.get("tags", [])[:5],
            "published_at": d.get("published_at"),
            "featured": bool(d.get("featured")),
        }
        for d in docs
    ]


@router.get("/sangh", response_model=list[NewsResponse])
def list_sangh_news(limit: int = Query(default=500, ge=1, le=1000)) -> list[NewsResponse]:
    """
    Stories made from Sangh speeches, for a swayamsevak's feed.

    RSS-GPT's own store (rssgpt.sangh_news), written by its own pipeline, never
    AmbedkarGPT's news database. All of it, archive included (no day window,
    unlike the party feed), newest first. Declared before /{news_id} so "sangh"
    is not read as an id.
    """
    from backend.db.mongo import db

    docs = (
        db["sangh_news"]
        .find({"hidden_from_ui": {"$ne": True}}, {"research": 0, "context": 0})
        .sort("published_at", -1)
        .limit(limit)
    )
    return [service._to_response(d) for d in docs]


@router.get("/by-news-id/{news_id}", response_model=NewsResponse)
def get_news_by_custom_news_id(news_id: str) -> NewsResponse:
    return service.get_by_custom_news_id(news_id)


@router.get("/{news_id}", response_model=NewsResponse)
def get_news(news_id: str) -> NewsResponse:
    return service.get(news_id)
