"""
A visit to the website, sent once per browser tab by the app (see
frontend/src/analytics/visitBeacon.js), for the activity reports: where people
come from (the address, and the page that sent them, such as Instagram).

The body is JSON sent as text/plain: navigator.sendBeacon can send that across
origins without a preflight. Nothing is returned that the page needs.
"""
import base64
import json
import time
from datetime import datetime, timezone
from collections import defaultdict
from threading import Lock
from typing import Literal

from bson import ObjectId
from fastapi import APIRouter, Header, HTTPException, Request, Response, status
from pydantic import BaseModel, Field

from backend.core.dependencies import get_current_user_id
from backend.services.activity_service import client_ip, record

router = APIRouter(prefix="/track", tags=["track"])

# A visit is one per tab; more than this from one address in a minute is not
# people arriving from a link.
_WINDOW, _LIMIT = 60, 20
_seen: dict[str, list[float]] = defaultdict(list)
_lock = Lock()


def _allowed(ip: str) -> bool:
    now = time.time()
    with _lock:
        recent = [t for t in _seen[ip] if now - t < _WINDOW]
        if len(recent) >= _LIMIT:
            _seen[ip] = recent
            return False
        recent.append(now)
        _seen[ip] = recent
        return True


@router.post("/visit", status_code=status.HTTP_204_NO_CONTENT)
async def visit(request: Request) -> Response:
    if _allowed(client_ip(request)):
        try:
            body = json.loads((await request.body())[:4000] or b"{}")
            if not isinstance(body, dict):
                body = {}
        except ValueError:
            body = {}
        extra = {k: body.get(k) for k in ("path", "referrer", "utm_source", "utm_medium", "utm_campaign", "lang")}
        record("visit", request, None, extra)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


class ImageEvent(BaseModel):
    """What a signed-in writer did with the image card: opened it, saved it, shared it."""

    action: Literal["open", "download", "share"]
    post_id: str = Field(default="", max_length=40)
    look: str = Field(default="", max_length=12)
    template: str = Field(default="", max_length=20)
    party: str = Field(default="", max_length=12)
    size: str = Field(default="", max_length=10)
    platform: str = Field(default="", max_length=20)
    # Small JPEG previews (base64) of the card and its slides, sent when it is saved or shared, for the team's
    # monitor: what the writer actually made. At most three, about 40 KB each.
    images: list[str] = Field(default_factory=list, max_length=3)


MAX_PREVIEW_B64 = 160_000  # characters; a 480 px JPEG is about a third of this


def _store_previews(mongo_db, user_id: str, post_id: str, images: list[str]) -> list[str]:
    """Keep the JPEG previews (checked: really a JPEG, small); the ids go on the event."""
    ids: list[str] = []
    for raw in images[:3]:
        try:
            data = base64.b64decode(raw.split(",", 1)[-1], validate=False) if len(raw) <= MAX_PREVIEW_B64 else b""
        except ValueError:
            continue
        if not data.startswith(b"\xff\xd8\xff"):
            continue
        res = mongo_db["card_images"].insert_one(
            {"user_id": user_id, "post_id": post_id, "created_at": datetime.now(timezone.utc), "data": data}
        )
        ids.append(str(res.inserted_id))
    return ids


@router.post("/image", status_code=status.HTTP_204_NO_CONTENT)
def image(payload: ImageEvent, request: Request, authorization: str = Header(default="")) -> Response:
    """
    One image event for the activity log (who, which post, which look, how big, where
    shared). Nothing is returned that the page needs, and the page is never failed over it.
    """
    try:
        user_id = get_current_user_id(authorization)
    except HTTPException:
        return Response(status_code=status.HTTP_204_NO_CONTENT)
    if _allowed(client_ip(request)):
        import backend.db.mongo as mongo

        user = mongo.db["users"].find_one({"_id": ObjectId(user_id)}) if ObjectId.is_valid(user_id) else None
        extra = payload.model_dump(exclude={"images"})
        if payload.images and payload.action in ("download", "share"):
            ids = _store_previews(mongo.db, str(user_id), payload.post_id, payload.images)
            if ids:
                extra["image_ids"] = ",".join(ids)
        record("image", request, user or {"id": user_id}, extra)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
