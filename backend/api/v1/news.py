from fastapi import APIRouter, Query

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


@router.get("/", response_model=list[NewsResponse])
def list_news(
    limit: int = Query(default=100, ge=1, le=500),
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
    return service.list(
        limit=limit,
        skip=skip,
        include_summary=include_summary,
        language=language,
        tenant=tenant,
        include_general=include_general,
        include_opposition=include_opposition,
    )


@router.get("/by-news-id/{news_id}", response_model=NewsResponse)
def get_news_by_custom_news_id(news_id: str) -> NewsResponse:
    return service.get_by_custom_news_id(news_id)


@router.get("/{news_id}", response_model=NewsResponse)
def get_news(news_id: str) -> NewsResponse:
    return service.get(news_id)
