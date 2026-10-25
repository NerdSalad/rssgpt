import time
from collections import defaultdict
from threading import Lock

from fastapi import APIRouter, Header, HTTPException, Request, status

from backend.schemas.auth import (
    AuthResponse,
    GoogleSigninRequest,
    LogoutRequest,
    MessageResponse,
    RefreshRequest,
    SendCodeRequest,
    SendCodeResponse,
    UpdateProfileRequestRss,
    UserPublic,
    VerifyCodeRequest,
)
from backend.schemas.common import ErrorResponse
from backend.services.auth_service import AuthService


# RSS-GPT is passwordless: a code by SMS or email, or Google. AmbedkarGPT's
# password, signup and send-phone-otp routes are not ported; send-phone-otp
# issued a session before the code was checked.
router = APIRouter(prefix="/auth", tags=["auth"])
service = AuthService()

# Simple in-process rate limiter: max 10 attempts per IP per 60 seconds
_rate_store: dict[str, list[float]] = defaultdict(list)
_rate_lock = Lock()
_RATE_LIMIT = 10
_RATE_WINDOW = 60


def _check_rate_limit(ip: str, endpoint: str) -> None:
    key = f"{ip}:{endpoint}"
    now = time.time()
    with _rate_lock:
        timestamps = [t for t in _rate_store[key] if now - t < _RATE_WINDOW]
        if len(timestamps) >= _RATE_LIMIT:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many attempts. Please wait 60 seconds before trying again.",
            )
        timestamps.append(now)
        _rate_store[key] = timestamps


def _ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


def _bearer(authorization: str) -> str:
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing bearer token.")
    return authorization.replace("Bearer ", "", 1).strip()


@router.post("/otp/send", response_model=SendCodeResponse, responses={404: {"model": ErrorResponse}, 409: {"model": ErrorResponse}})
def send_code(payload: SendCodeRequest, request: Request) -> SendCodeResponse:
    _check_rate_limit(_ip(request), "otp-send")
    return SendCodeResponse(**service.send_code(payload.channel, payload.target, payload.purpose))


@router.post("/otp/verify", response_model=AuthResponse, responses={400: {"model": ErrorResponse}})
def verify_code(payload: VerifyCodeRequest, request: Request) -> AuthResponse:
    _check_rate_limit(_ip(request), "otp-verify")
    return service.verify_code(payload.channel, payload.target, payload.otp_code, payload.purpose)


@router.post("/google", response_model=AuthResponse, responses={401: {"model": ErrorResponse}})
def google(payload: GoogleSigninRequest, request: Request) -> AuthResponse:
    _check_rate_limit(_ip(request), "google")
    return service.google_signin(payload.credential, payload.access_token)


@router.post("/refresh", response_model=AuthResponse, responses={401: {"model": ErrorResponse}})
def refresh(payload: RefreshRequest, request: Request) -> AuthResponse:
    _check_rate_limit(_ip(request), "refresh")
    return service.refresh(payload.refresh_token)


@router.post("/logout", response_model=MessageResponse, responses={404: {"model": ErrorResponse}})
def logout(payload: LogoutRequest) -> MessageResponse:
    return MessageResponse(**service.logout(payload.refresh_token))


@router.get("/me", response_model=UserPublic, responses={401: {"model": ErrorResponse}})
def me(authorization: str = Header(default="")) -> UserPublic:
    return service.me(_bearer(authorization))


@router.patch("/me", response_model=UserPublic, responses={401: {"model": ErrorResponse}, 409: {"model": ErrorResponse}})
def update_profile(payload: UpdateProfileRequestRss, authorization: str = Header(default="")) -> UserPublic:
    return service.update_profile(
        _bearer(authorization),
        payload.full_name,
        payload.username,
        payload.political_party,
        payload.party_position,
        payload.email,
        payload.phone,
        payload.state,
        payload.city,
        payload.date_of_birth,
        extra={
            "party_level": payload.party_level,
            "morcha_post": payload.morcha_post,
            "area": payload.area,
            "ui_lang": payload.ui_lang,
        },
    )
