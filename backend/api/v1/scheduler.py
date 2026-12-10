"""
The Scheduler's API: the plans, the writer's schedule (form, photo, payment, pause, cancel, a sample),
what was sent, and the payment and WhatsApp webhooks. See services/scheduler_service.py.
"""
from __future__ import annotations

import json
import logging

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, Response, status

from backend.core.config import settings
from backend.core.dependencies import get_current_user_id
from backend.schemas.scheduler import ConfirmIn, PauseIn, PhotoIn, ScheduleIn
from backend.services import payments, whatsapp_service
from backend.services.scheduler_plans import catalogue

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/scheduler", tags=["scheduler"])

_service = None


def service():
    global _service
    if _service is None:
        from backend.services.scheduler_service import SchedulerService
        _service = SchedulerService()
    return _service


def _not_guest(user_id: str) -> dict:
    from bson import ObjectId

    from backend.repositories.users_repo import UsersRepository

    user = UsersRepository().find_by_id(user_id) if ObjectId.is_valid(user_id) else None
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Sign in first.")
    if user.get("is_guest"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Sign up to start a schedule.")
    return user


def scheduler_user(user_id: str = Depends(get_current_user_id)) -> str:
    """Every /me route: while the Scheduler is not finished it is open to admins only (scheduler_open)."""
    from backend.services.scheduler_service import scheduler_open

    if not scheduler_open(_not_guest(user_id)):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="The Scheduler is not open yet.")
    return user_id


@router.get("/plans")
def plans() -> dict:
    return catalogue()


@router.get("/me")
def my_schedule(user_id: str = Depends(scheduler_user)) -> dict:
    return {"schedule": service().get(user_id)}


@router.put("/me")
def save_schedule(form: ScheduleIn, user_id: str = Depends(scheduler_user)) -> dict:
    return {"schedule": service().save(user_id, form)}


@router.put("/me/photo", status_code=status.HTTP_204_NO_CONTENT)
def save_photo(body: PhotoIn, user_id: str = Depends(scheduler_user)) -> Response:
    service().save_photo(user_id, body.data_url)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/me/photo")
def get_photo(user_id: str = Depends(scheduler_user)) -> dict:
    return {"data_url": service().repo.photo(user_id) or None}


@router.delete("/me/photo", status_code=status.HTTP_204_NO_CONTENT)
def delete_photo(user_id: str = Depends(scheduler_user)) -> Response:
    service().delete_photo(user_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/me/checkout")
def checkout(user_id: str = Depends(scheduler_user)) -> dict:
    from backend.services.scheduler_service import is_admin

    user = _not_guest(user_id)
    # An admin's schedule starts on "Pay" with no payment: the Scheduler is tried on admin accounts first.
    return service().checkout(user_id, user.get("email"), settings.frontend_base_url, admin=is_admin(user))


@router.post("/me/confirm")
def confirm(body: ConfirmIn, user_id: str = Depends(scheduler_user)) -> dict:
    return {"schedule": service().confirm(user_id, body)}


@router.post("/me/pause")
def pause(body: PauseIn, user_id: str = Depends(scheduler_user)) -> dict:
    return {"schedule": service().pause(user_id, body.days)}


@router.post("/me/resume")
def resume(user_id: str = Depends(scheduler_user)) -> dict:
    return {"schedule": service().resume(user_id)}


@router.post("/me/cancel")
def cancel(user_id: str = Depends(scheduler_user)) -> dict:
    return {"schedule": service().cancel(user_id)}


@router.put("/me/plan")
def change_plan(form: ScheduleIn, user_id: str = Depends(scheduler_user)) -> dict:
    return {"schedule": service().change_plan(user_id, form)}


@router.post("/me/test")
def send_sample(user_id: str = Depends(scheduler_user)) -> dict:
    return {"schedule": service().request_test(user_id)}


@router.get("/me/deliveries")
def deliveries(user_id: str = Depends(scheduler_user)) -> dict:
    return {"deliveries": service().deliveries(user_id)}


# ── webhooks ───────────────────────────────────────────────────────────────
@router.post("/webhooks/razorpay")
async def razorpay_webhook(request: Request, x_razorpay_signature: str = Header(default=""), x_razorpay_event_id: str = Header(default="")) -> dict:
    body = await request.body()
    if not payments.razorpay_webhook_is_genuine(body, x_razorpay_signature):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Bad signature.")
    svc = service()
    if x_razorpay_event_id and not svc.repo.first_time_event("razorpay", x_razorpay_event_id):
        return {"ok": True}
    svc.on_razorpay(json.loads(body))
    return {"ok": True}


@router.post("/webhooks/stripe")
async def stripe_webhook(request: Request, stripe_signature: str = Header(default="")) -> dict:
    body = await request.body()
    if not payments.stripe_webhook_is_genuine(body, stripe_signature):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Bad signature.")
    event = json.loads(body)
    svc = service()
    if event.get("id") and not svc.repo.first_time_event("stripe", event["id"]):
        return {"ok": True}
    svc.on_stripe(event)
    return {"ok": True}


@router.get("/webhooks/whatsapp")
def whatsapp_verify(
    mode: str = Query(default="", alias="hub.mode"),
    token: str = Query(default="", alias="hub.verify_token"),
    challenge: str = Query(default="", alias="hub.challenge"),
) -> Response:
    """Meta's check when the webhook is set up: echo the challenge if the token is ours."""
    if mode == "subscribe" and token and token == whatsapp_service.verify_token():
        return Response(content=challenge, media_type="text/plain")
    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Wrong verify token.")


@router.post("/webhooks/whatsapp")
async def whatsapp_webhook(request: Request, x_hub_signature_256: str = Header(default="")) -> dict:
    body = await request.body()
    if not whatsapp_service.webhook_is_genuine(body, x_hub_signature_256):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Bad signature.")
    payload = json.loads(body)
    svc = service()
    for s in whatsapp_service.statuses(payload):
        svc.on_whatsapp_status(s["id"], s["status"], s.get("error"))
    for number in whatsapp_service.stop_requests(payload):
        svc.pause_by_number(number)
    return {"ok": True}
