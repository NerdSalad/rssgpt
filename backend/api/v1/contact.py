import time
from collections import defaultdict
from threading import Lock

from fastapi import APIRouter, Header, HTTPException, Request, status

from backend.schemas.common import ErrorResponse
from backend.schemas.contact import ContactMessageResponse, RssContactRequest
from backend.services.auth_service import AuthService
from backend.services.contact_service import send_rss_contact

# The public forms (Contact, Join, Donate) and the role-change request in
# Settings. Each submission is emailed to CONTACT_RECIPIENT_EMAIL.
router = APIRouter(prefix="/contact", tags=["contact"])
auth = AuthService()

# A form is filled by a person: a few per IP in ten minutes is plenty, and the
# cap keeps a script from filling the inbox (in-process, like auth's limiter).
_rate_store: dict[str, list[float]] = defaultdict(list)
_rate_lock = Lock()
_RATE_LIMIT = 5
_RATE_WINDOW = 600


def _check_rate_limit(ip: str) -> None:
    now = time.time()
    with _rate_lock:
        recent = [t for t in _rate_store[ip] if now - t < _RATE_WINDOW]
        if len(recent) >= _RATE_LIMIT:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many messages. Please try again in a few minutes.",
            )
        recent.append(now)
        _rate_store[ip] = recent


def _user_id(authorization: str) -> str | None:
    """The signed-in sender's id, so a role-change request names the account."""
    if not authorization.startswith("Bearer "):
        return None
    try:
        return str(auth.me(authorization.replace("Bearer ", "", 1).strip()).id)
    except Exception:  # noqa: BLE001 - an expired session still sends the message
        return None


@router.post("", response_model=ContactMessageResponse, responses={429: {"model": ErrorResponse}, 503: {"model": ErrorResponse}})
def send_message(payload: RssContactRequest, request: Request, authorization: str = Header(default="")) -> ContactMessageResponse:
    _check_rate_limit(request.client.host if request.client else "unknown")
    send_rss_contact(payload, _user_id(authorization))
    return ContactMessageResponse(message="Thank you. We will get back to you soon.")
