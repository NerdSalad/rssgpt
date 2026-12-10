"""The writer's photo: its person marked on the server (services/cutout_service.py)."""
from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status

from backend.core.dependencies import get_current_user_id
from backend.services import cutout_service

router = APIRouter(prefix="/photo", tags=["photo"])
log = logging.getLogger(__name__)
MAX_BYTES = 4 * 1024 * 1024  # under Lambda's 6 MB request limit


def _db():
    import backend.db.mongo as mongo

    return mongo.db


@router.post("/mask", responses={200: {"content": {"image/png": {}}}})
async def photo_mask(request: Request, user_id: str = Depends(get_current_user_id)) -> Response:
    """The photo's bytes in the body (image/jpeg, png or webp) -> the person's mask as a greyscale PNG."""
    body = await request.body()
    if not body:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "No photo was sent.")
    if len(body) > MAX_BYTES:
        raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "The photo is too large.")
    try:
        cutout_service.count_use(_db(), user_id)
    except cutout_service.TooMany:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Too many photos today. Please try again tomorrow.")
    try:
        png = cutout_service.person_mask(body)
    except ValueError:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "That is not a photo.")
    except cutout_service.CutoutUnavailable:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Not available here.")
    return Response(content=png, media_type="image/png", headers={"Cache-Control": "no-store"})
