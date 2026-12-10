"""
Sending the Scheduler's images on WhatsApp, through Meta's WhatsApp Cloud API.

A business may only start a chat with an approved template, so each image goes as one template
message: an IMAGE header (the card) and one body variable (the headline, or the caption and
hashtags on Sampoorn). Create and get approved, in WhatsApp Manager, a Utility or Marketing
template such as:

    name: rssgpt_daily_image      language: hi
    header: IMAGE
    body: "{{1}}"                 footer: "रोकने के लिए 'रोकें' लिखें"

Environment (backend/.env):

    WHATSAPP_TOKEN                 a system user's permanent token
    WHATSAPP_PHONE_NUMBER_ID       the sending number's id
    WHATSAPP_TEMPLATE_IMAGE        the template's name (default rssgpt_daily_image)
    WHATSAPP_TEMPLATE_LANG         its language code (default hi)
    WHATSAPP_APP_SECRET            the Meta app's secret, to check the status webhook's signature
    WHATSAPP_VERIFY_TOKEN          any string, also set on the webhook, to answer Meta's check
"""
from __future__ import annotations

import hashlib
import hmac
import os
import re

import httpx

_TIMEOUT = 30


class WhatsAppUnavailable(Exception):
    """The Cloud API is not set up (no token or number)."""


def _env(name: str, default: str = "") -> str:
    return (os.getenv(name) or default).strip()


def configured() -> bool:
    return bool(_env("WHATSAPP_TOKEN") and _env("WHATSAPP_PHONE_NUMBER_ID"))


def _base() -> str:
    return f"https://graph.facebook.com/{_env('WHATSAPP_API_VERSION', 'v21.0')}/{_env('WHATSAPP_PHONE_NUMBER_ID')}"


def _headers() -> dict:
    return {"Authorization": f"Bearer {_env('WHATSAPP_TOKEN')}"}


def to_wa_number(number: str) -> str:
    """10 Indian digits get 91 in front; a number with + keeps its country code. Digits only."""
    digits = re.sub(r"\D", "", number or "")
    if len(digits) == 10 and not (number or "").strip().startswith("+"):
        digits = "91" + digits
    return digits


def template_text(text: str, limit: int = 1000) -> str:
    """A template variable may hold no new lines or tabs and no run of more than four spaces."""
    flat = re.sub(r"\s*\n\s*\n\s*", " · ", text.strip())
    flat = re.sub(r"[\t\n\r]+", " ", flat)
    flat = re.sub(r" {4,}", "   ", flat)
    return flat if len(flat) <= limit else flat[: limit - 1].rstrip() + "…"


def upload_image(data: bytes, filename: str = "card.jpg") -> str:
    if not configured():
        raise WhatsAppUnavailable("WHATSAPP_TOKEN and WHATSAPP_PHONE_NUMBER_ID are not set.")
    r = httpx.post(
        f"{_base()}/media",
        headers=_headers(),
        data={"messaging_product": "whatsapp", "type": "image/jpeg"},
        files={"file": (filename, data, "image/jpeg")},
        timeout=_TIMEOUT,
    )
    r.raise_for_status()
    return r.json()["id"]


def send_image(to: str, media_id: str, text: str) -> str:
    """Sends one image with its words under it; returns WhatsApp's message id."""
    if not configured():
        raise WhatsAppUnavailable("WHATSAPP_TOKEN and WHATSAPP_PHONE_NUMBER_ID are not set.")
    body = {
        "messaging_product": "whatsapp",
        "to": to_wa_number(to),
        "type": "template",
        "template": {
            "name": _env("WHATSAPP_TEMPLATE_IMAGE", "rssgpt_daily_image"),
            "language": {"code": _env("WHATSAPP_TEMPLATE_LANG", "hi")},
            "components": [
                {"type": "header", "parameters": [{"type": "image", "image": {"id": media_id}}]},
                {"type": "body", "parameters": [{"type": "text", "text": template_text(text) or "RSS-GPT"}]},
            ],
        },
    }
    r = httpx.post(f"{_base()}/messages", headers=_headers(), json=body, timeout=_TIMEOUT)
    r.raise_for_status()
    return r.json()["messages"][0]["id"]


def webhook_is_genuine(body: bytes, header: str) -> bool:
    """X-Hub-Signature-256: sha256=<hmac of the body with the app secret>."""
    secret = _env("WHATSAPP_APP_SECRET")
    if not (secret and header and header.startswith("sha256=")):
        return False
    expected = hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, header.split("=", 1)[1])


def verify_token() -> str:
    return _env("WHATSAPP_VERIFY_TOKEN")


def statuses(payload: dict) -> list[dict]:
    """The message statuses in a webhook: [{id, status: sent|delivered|read|failed, error}]."""
    out = []
    for entry in payload.get("entry") or []:
        for change in entry.get("changes") or []:
            for s in (change.get("value") or {}).get("statuses") or []:
                err = (s.get("errors") or [{}])[0]
                out.append({"id": s.get("id"), "status": s.get("status"), "error": err.get("title") or err.get("message")})
    return out


def stop_requests(payload: dict) -> list[str]:
    """Numbers that wrote "रोकें" / "STOP" to us: their schedule is paused."""
    out = []
    for entry in payload.get("entry") or []:
        for change in entry.get("changes") or []:
            for m in (change.get("value") or {}).get("messages") or []:
                text = ((m.get("text") or {}).get("body") or "").strip().lower()
                if text in {"रोकें", "रोको", "stop", "band", "बंद"}:
                    out.append(m.get("from") or "")
    return [n for n in out if n]
