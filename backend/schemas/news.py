from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field


class NewsCreateRequest(BaseModel):
    news_id: Optional[str] = None
    headline: str = Field(min_length=3, max_length=500)
    description: str = Field(min_length=3)
    summary: Optional[str] = None
    source_name: Optional[str] = None
    source_url: Optional[str] = None
    published_at: Optional[datetime] = None
    language: Optional[str] = None
    tags: list[str] = Field(default_factory=list)
    embedding_ref: Optional[str] = None


class NewsUpdateRequest(BaseModel):
    headline: Optional[str] = Field(default=None, min_length=3, max_length=500)
    description: Optional[str] = Field(default=None, min_length=3)
    summary: Optional[str] = Field(default=None, min_length=3)
    source_name: Optional[str] = None
    source_url: Optional[str] = None
    published_at: Optional[datetime] = None
    language: Optional[str] = None
    tags: Optional[list[str]] = None
    embedding_ref: Optional[str] = None


class NewsResponse(BaseModel):
    id: str
    news_id: str
    headline: str
    description: str
    summary: str
    source_name: Optional[str]
    source_url: Optional[str]
    published_at: Optional[datetime]
    language: Optional[str]
    tags: list[str]
    embedding_ref: Optional[str]
    # Tenant segmentation: 0/"general" is neutral news shown to every user.
    tenant_id: int = 0
    tenant_slug: str = "general"
    # "press_conference" (livestreamed briefing) or "news" (regular upload)
    content_type: str = "news"
    # Level of politics, written by AmbedkarGPT's pipeline from the channel:
    # "national" (central channels, and everything stored before levels
    # existed) or "state" (a state unit), with the state's name in region.
    scope: str = "national"
    region: Optional[str] = None
    legacy_source: Optional[str] = None
    original_sort_timestamp: Optional[float] = None
    # Who held the press conference or gave the speech (the main one, when
    # several spoke), from RSS-GPT's topic card: {"hi": ..., "en": ...}.
    speaker: Optional[dict] = None
    # How controversial a party story is (0 to 3, rssgpt.topic_cards): the feed's top story is the hottest.
    heat: Optional[int] = None
    # A Sangh story the team put at the top of the feed (above the shuffled rest).
    featured: bool = False
    created_at: datetime
    updated_at: datetime
