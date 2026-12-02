"""
/analytics: the site's own events in, the dashboard's numbers out, and the
Meta Pixel / Conversions API settings (services/analytics_service.py).

POST /event takes the browser's event (JSON, sent as text/plain so a beacon needs
no preflight); everything else needs a signed-in account, and the dashboard and
settings check the account's role on every call.
"""
from __future__ import annotations

import json
import time
from collections import defaultdict
from threading import Lock
from typing import Literal

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, Response, status
from pydantic import BaseModel, Field

from backend.core.dependencies import get_current_user_id
from backend.services import analytics_service as an
from backend.services.activity_service import client_ip

router = APIRouter(prefix="/analytics", tags=["analytics"])

_WINDOW, _LIMIT = 60, 120  # events a minute from one address
_seen: dict[str, list[float]] = defaultdict(list)
_lock = Lock()


def _allowed(ip: str) -> bool:
    now = time.time()
    with _lock:
        recent = [t for t in _seen[ip] if now - t < _WINDOW]
        ok = len(recent) < _LIMIT
        if ok:
            recent.append(now)
        _seen[ip] = recent
        return ok


def _user(user_id: str) -> dict:
    from backend.repositories.users_repo import UsersRepository

    user = UsersRepository().find_by_id(user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Account not found.")
    user["id"] = str(user["_id"])
    return user


def current_user(user_id: str = Depends(get_current_user_id)) -> dict:
    return _user(user_id)


def viewer(user: dict = Depends(current_user)) -> dict:
    if an.role_of(user) not in ("admin", "viewer"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You have no access to analytics.")
    return user


def admin(user: dict = Depends(current_user)) -> dict:
    if an.role_of(user) != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only an analytics admin can do this.")
    return user


@router.get("/public-config")
def public_config(response: Response) -> dict:
    """Whether the Meta Pixel is on, and its id. Never a token."""
    response.headers["Cache-Control"] = "public, max-age=60"
    return an.public_config()


@router.post("/event", status_code=status.HTTP_204_NO_CONTENT)
async def event(request: Request, authorization: str = Header(default="")) -> Response:
    ip = client_ip(request)
    if not _allowed(ip):
        return Response(status_code=status.HTTP_204_NO_CONTENT)
    try:
        body = json.loads((await request.body())[:6000] or b"{}")
    except ValueError:
        body = {}
    if not isinstance(body, dict):
        body = {}
    user_id = None
    if authorization:
        try:
            user_id = get_current_user_id(authorization)
        except HTTPException:
            user_id = None
    host = (request.headers.get("origin") or "").split("//")[-1].split(":")[0].removeprefix("www.")
    an.ingest(body, user_id=user_id, ip=ip, user_agent=request.headers.get("user-agent", ""), site_host=host)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/me")
def me(user: dict = Depends(current_user)) -> dict:
    """The account's own role, privacy choice and recent events."""
    return {"role": an.role_of(user), "opt_out": bool(user.get("tracking_opt_out")), "events": an.my_events(user["id"])}


class PrivacyIn(BaseModel):
    opt_out: bool


@router.put("/me/privacy")
def privacy(payload: PrivacyIn, user: dict = Depends(current_user)) -> dict:
    an.set_opt_out(user["id"], payload.opt_out)
    return {"opt_out": payload.opt_out}


@router.get("/summary")
def summary(days: int = Query(30, ge=1, le=400), group: Literal["day", "week", "month"] = "day", _: dict = Depends(viewer)) -> dict:
    return an.summary(days, group)


class ConfigIn(BaseModel):
    enabled: bool | None = None
    pixel_id: str | None = Field(default=None, max_length=24)
    dataset_id: str | None = Field(default=None, max_length=24)
    test_event_code: str | None = Field(default=None, max_length=40)
    access_token: str | None = Field(default=None, max_length=600)
    clear_token: bool = False


@router.get("/config")
def get_config(_: dict = Depends(admin)) -> dict:
    return an.config_for_admin()


@router.put("/config")
def put_config(payload: ConfigIn, user: dict = Depends(admin)) -> dict:
    try:
        return an.save_config(payload.model_dump(), user)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.post("/meta/verify")
def meta_verify(user: dict = Depends(admin)) -> dict:
    return an.verify_meta(user)


@router.post("/meta/test")
def meta_test(request: Request, user: dict = Depends(admin)) -> dict:
    return an.test_meta(user, ip=client_ip(request), user_agent=request.headers.get("user-agent", ""))


@router.get("/meta/status")
def meta_status(_: dict = Depends(viewer)) -> dict:
    return an.meta_status()


class GrantIn(BaseModel):
    identifier: str = Field(min_length=3, max_length=120)
    role: Literal["viewer", "admin"] = "viewer"


@router.get("/access")
def access(_: dict = Depends(admin)) -> list[dict]:
    return an.list_access()


@router.post("/access")
def grant(payload: GrantIn, user: dict = Depends(admin)) -> dict:
    try:
        return an.grant(payload.identifier, payload.role, user)
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.delete("/access/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def revoke(user_id: str, user: dict = Depends(admin)) -> Response:
    if user_id == user["id"]:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You cannot remove your own access.")
    if not an.revoke(user_id, user):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No such grant.")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/audit")
def audit(_: dict = Depends(admin)) -> list[dict]:
    return an.audit_log()
