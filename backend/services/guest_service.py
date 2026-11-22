"""
Guest accounts: "Continue as a BJP guest" on the login and sign-up pages.

A guest reads the news and writes posts with no sign-up. Writing a post is done
as somebody (a party, a role, preferences), so a guest is a real account with
those already set, flagged `is_guest`, and the generator and post history work
for it unchanged. Ported from AmbedkarGPT (backend/services/guest_service.py),
with one party.

It is set up for the strongest posts, the way the demo account is:
  - role: Rashtriya Pravakta (national spokesperson), whose national remit suits
    national and state news alike;
  - preferences: the demo account's party answers, and the matching picks for
    the national role (the issue of the day, the UPA comparison, the
    opposition held to its record, a spokesperson's edge, a repeatable line).

A guest needs no sign-up, so without limits it would be a free way to spend
model calls and produce posts for use:
  - the same browser (a device id it keeps) gets the same account back;
  - one network address can make GUEST_ACCOUNTS_PER_IP_PER_DAY in a day;
  - a guest writes GUEST_POSTS_PER_DAY posts a day (posts_service);
  - publish, translate and refine are refused (refuse_guest); copy and share
    happen in the browser and are hidden there.
The device id and the address are stored as keyed hashes only.
"""
from __future__ import annotations

import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone

from bson import ObjectId
from fastapi import HTTPException, status

from backend.core.auth_constants import AUTH_PROVIDER_GUEST
from backend.core.config import settings

GUEST_ACCOUNTS_PER_IP_PER_DAY = 5
GUEST_POSTS_PER_DAY = 5
GUEST_PARTY = "Bharatiya Janata Party"
GUEST_ROLE = "rashtriya_pravakta"

# {question_id: answer}, the English option text the questionnaire stores.
GUEST_ANSWERS = {
    "party_bjp_q1": "The contrast with the opposition's record",
    "party_bjp_q2": "Explain it with facts and figures",
    "party_bjp_q3": "Turn the question back to the opposition's own record",
    "party_bjp_q4": "Put it in the context of the overall record",
    "party_bjp_q5": "Proud and confident",
    "party_bjp_q6": "Promises kept versus promises broken",
    "party_bjp_q7": "The party of Nation First",
    "party_bjp_q8": "Use history only when it directly strengthens the argument",
    "party_bjp_q9": "A counter-attack on the opposition's role",
    "party_bjp_q10": "Supportive and fact-based",
    "pos_bjp_national_q1": "The issue of the day, framed in the national interest",
    "pos_bjp_national_q2": "A comparison with the UPA years",
    "pos_bjp_national_q3": "Hold their leadership to its record in government",
    "pos_bjp_national_q4": "Sharp, in the spokesperson's style",
    "pos_bjp_national_q5": "A line people can repeat",
}


def _digest(value: str) -> str:
    """A keyed hash, so a stored device id or address cannot be reversed or matched elsewhere."""
    key = (settings.jwt_secret or "rssgpt").encode("utf-8")
    return hmac.new(key, value.encode("utf-8"), hashlib.sha256).hexdigest()


def is_guest_account(user_id: str) -> bool:
    import backend.db.mongo as mongo

    try:
        user = mongo.db["users"].find_one({"_id": ObjectId(user_id)}, {"is_guest": 1})
    except Exception:
        return False
    return bool((user or {}).get("is_guest"))


def guest_audience(user_id: str) -> str | None:
    """A guest's side ("neta" or "sangh"); None for an account."""
    import backend.db.mongo as mongo

    try:
        user = mongo.db["users"].find_one({"_id": ObjectId(user_id)}, {"is_guest": 1, "guest_audience": 1}) or {}
    except Exception:  # noqa: BLE001
        return None
    if not user.get("is_guest"):
        return None
    return user.get("guest_audience") or "neta"


def refuse_guest(user_id: str, feature: str) -> None:
    """A 403 when a guest account asks for something only a signed-up account can do."""
    if is_guest_account(user_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "guest_locked",
                "feature": feature,
                "message": "Sign up free to publish, translate or refine a post.",
            },
        )


class GuestService:
    def __init__(self, users_collection, answers_repo) -> None:
        self.users = users_collection
        self.answers_repo = answers_repo

    def find_or_create(self, device_id: str, ip: str, audience: str = "neta") -> dict:
        """
        This browser's guest account for one side, made the first time:
        "neta" (BJP) or "sangh" (swayamsevak). Guests made before the two
        sides existed carry no guest_audience and are the BJP guest.
        """
        audience = "sangh" if audience == "sangh" else "neta"
        device = _digest(f"device:{device_id}")
        side = {"guest_audience": "sangh"} if audience == "sangh" else {"guest_audience": {"$ne": "sangh"}}
        existing = self.users.find_one({"is_guest": True, "guest_device": device, **side})
        if existing:
            return existing

        address = _digest(f"ip:{ip or 'unknown'}")
        since = datetime.now(timezone.utc) - timedelta(days=1)
        if self.users.count_documents({"is_guest": True, "guest_ip": address, "created_at": {"$gte": since}}) >= GUEST_ACCOUNTS_PER_IP_PER_DAY:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail={
                    "code": "guest_limit",
                    "message": "Too many guest accounts from this network today. Please sign up to continue.",
                },
            )

        now = datetime.now(timezone.utc)
        doc = {
            "username": f"guest_{'sangh' if audience == 'sangh' else 'bjp'}_{secrets.token_hex(4)}",
            "password_hash": None,
            "email": None,
            "phone": None,
            "full_name": None,
            "political_party": GUEST_PARTY,
            "party_position": GUEST_ROLE,
            "party_level": "national",
            "state": None,
            "city": None,
            "date_of_birth": None,
            "auth_providers": [AUTH_PROVIDER_GUEST],
            "is_email_verified": False,
            "is_phone_verified": False,
            "is_active": True,
            "is_guest": True,
            "guest_audience": audience,
            "guest_device": device,
            "guest_ip": address,
            "last_login_at": None,
            "created_at": now,
            "updated_at": now,
        }
        doc["_id"] = self.users.insert_one(doc).inserted_id
        for question_id, answer in GUEST_ANSWERS.items():
            self.answers_repo.upsert_answer(str(doc["_id"]), question_id, answer, source="guest_default")
        return doc
