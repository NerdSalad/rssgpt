import time
from collections import defaultdict
from threading import Lock

from fastapi import APIRouter, Header, HTTPException, Request, status

from backend.schemas.auth import (
    AuthResponse,
    GoogleSigninRequest,
    GuestLoginRequest,
    LoginRequest,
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
from backend.services.activity_service import record_session
from backend.services.auth_service import AuthService


# RSS-GPT signs in with a code by SMS or email, or Google. A password works
# too, but only for an account someone gave one by hand (a shared demo
# account for testers without that Google account or inbox); there is no
# password sign-up. AmbedkarGPT's signup and send-phone-otp routes are not
# ported; send-phone-otp issued a session before the code was checked.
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
    result = service.verify_code(payload.channel, payload.target, payload.otp_code, payload.purpose)
    record_session("login", request, result)
    return result


# Password guesses: at most 10 a minute from one address (above) and 10 per
# account per 15 minutes, wherever they come from.
_LOGIN_ACCOUNT_LIMIT = 10
_LOGIN_ACCOUNT_WINDOW = 900
_login_store: dict[str, list[float]] = defaultdict(list)


def _check_account_attempts(identifier: str) -> None:
    now = time.time()
    with _rate_lock:
        recent = [t for t in _login_store[identifier] if now - t < _LOGIN_ACCOUNT_WINDOW]
        if len(recent) >= _LOGIN_ACCOUNT_LIMIT:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many attempts for this account. Please wait 15 minutes.",
            )
        recent.append(now)
        _login_store[identifier] = recent


@router.post("/login", response_model=AuthResponse, responses={401: {"model": ErrorResponse}, 429: {"model": ErrorResponse}})
def login(payload: LoginRequest, request: Request) -> AuthResponse:
    _check_rate_limit(_ip(request), "login")
    identifier = payload.identifier.strip().lower()
    # A ten-digit mobile is stored as +91 and the digits.
    digits = "".join(ch for ch in identifier if ch.isdigit())
    if "@" not in identifier and len(digits) in (10, 12):
        identifier = "+91" + digits[-10:]
    _check_account_attempts(identifier)
    result = service.login(identifier, payload.password)
    record_session("login", request, result)
    return result


@router.post("/google", response_model=AuthResponse, responses={401: {"model": ErrorResponse}})
def google(payload: GoogleSigninRequest, request: Request) -> AuthResponse:
    _check_rate_limit(_ip(request), "google")
    result = service.google_signin(payload.credential, payload.access_token)
    record_session("login", request, result)   # a new Google account counts as a sign-up
    return result


@router.post("/guest", response_model=AuthResponse, responses={429: {"model": ErrorResponse}})
def guest_login(payload: GuestLoginRequest, request: Request) -> AuthResponse:
    """"Continue as a BJP guest": a ready-made account, no sign-up."""
    _check_rate_limit(_ip(request), "guest")
    result = service.guest_login(payload.device_id, _ip(request), payload.audience)
    record_session("guest_login", request, result)
    return result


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
