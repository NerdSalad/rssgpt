"""
Product analytics and the Meta Pixel / Conversions API, kept apart.

Internal analytics (what this app's own dashboard shows) are events the site
sends to POST /analytics/event: page views, sign-ups, logins, feed and feature
use, session length, traffic sources. They live in `analytics_events` (kept
ANALYTICS_RETENTION_DAYS, then Mongo deletes them) and never leave our database.

Meta advertising events are a small, separate subset: a page view, a completed
registration, a lead (contact or join form) and a donation intent. One is sent
to Meta only when the visitor has allowed advertising cookies and an admin has
switched Meta on. The browser's Pixel and this server's Conversions API send
the same event with the same event_id, so Meta counts it once; the server also
refuses to send any event_id twice.

What Meta receives is limited to what matching needs: the address and browser
the request came from, the Pixel's own _fbp / _fbc cookies, the page's address
without its query string, and the event's name. No names, emails, phones, post
text, news content or account ids.

Who may see what:
  admin   - an email or phone in ANALYTICS_ADMINS, or a user an admin made admin:
            everything, plus Meta settings, access grants and the audit log.
  viewer  - a user an admin granted read access: the dashboard, read-only.
  user    - everyone else: their own events and their privacy choice.
"""
from __future__ import annotations

import logging
import os
import re
import time
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any
from urllib.parse import parse_qsl, urlencode, urlparse

logger = logging.getLogger(__name__)

ANALYTICS_RETENTION_DAYS = 400
META_ERROR_RETENTION_DAYS = 30
IST = timezone(timedelta(hours=5, minutes=30))

# The events the site may send, and what each may carry. Anything else is dropped.
EVENTS: dict[str, tuple[str, ...]] = {
    "page_view": (),
    "session_start": (),
    "session_end": ("seconds",),
    "sign_up": ("method",),
    "login": ("method",),
    "story_open": ("category", "level"),
    "feed_filter": ("filter", "value"),
    "narrative_generate": ("category",),
    "narrative_refine": ("action",),
    "image_open": ("template",),
    "image_download": ("template", "size"),
    "image_share": ("platform",),
    "lead": ("form",),
    "donate_intent": (),
}

# Meta's standard events for the few that are conversions. Nothing else goes to Meta.
META_EVENTS = {
    "page_view": "PageView",
    "sign_up": "CompleteRegistration",
    "lead": "Lead",
    "donate_intent": "Donate",
}

UTM_KEYS = ("utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content")
_ID = re.compile(r"^[A-Za-z0-9_-]{8,64}$")
_PARAM = re.compile(r"[^\w\s.:/@+-]", re.UNICODE)
GRAPH_VERSION = os.getenv("META_GRAPH_VERSION", "v21.0")


def _db():
    import backend.db.mongo as mongo

    return mongo.db


def _now() -> datetime:
    return datetime.now(timezone.utc)


# ── Cleaning what the browser sends ──────────────────────────────────────────

def clean_url(value: Any, *, keep_utm: bool = False) -> str:
    """The address without credentials, fragment or query string (UTM tags kept only when asked)."""
    text = str(value or "").strip()[:600]
    if not text:
        return ""
    try:
        u = urlparse(text)
    except ValueError:
        return ""
    if u.scheme and u.scheme not in ("http", "https"):
        return ""
    query = ""
    if keep_utm:
        query = urlencode([(k, v[:80]) for k, v in parse_qsl(u.query) if k in UTM_KEYS])
    host = (u.hostname or "").lower()
    path = re.sub(r"/{2,}", "/", u.path or "/")[:200]
    base = f"{u.scheme}://{host}{path}" if host else path
    return f"{base}?{query}" if query else base


def clean_path(value: Any) -> str:
    """A path on this site: '/write', never a query, an email or a token in it."""
    path = clean_url(value)
    if "://" in path:
        path = urlparse(path).path
    path = path if path.startswith("/") else "/" + path
    # Numbers and long ids in a path are records, not pages: '/posts/<id>'.
    return re.sub(r"/[0-9a-fA-F]{12,}|/\d+", "/:id", path)[:120] or "/"


def referrer_host(value: Any) -> str:
    try:
        return (urlparse(str(value or "")).hostname or "").lower().removeprefix("www.")[:80]
    except ValueError:
        return ""


def clean_params(name: str, params: Any) -> dict:
    allowed = EVENTS.get(name, ())
    out: dict[str, Any] = {}
    if not isinstance(params, dict):
        return out
    for key in allowed:
        value = params.get(key)
        if isinstance(value, bool) or value is None:
            continue
        if isinstance(value, (int, float)):
            out[key] = max(0, min(float(value), 86400.0)) if key == "seconds" else value
        else:
            out[key] = _PARAM.sub("", str(value))[:40]
    return out


def source_of(utm: dict, ref_host: str, site_host: str = "") -> str:
    """Where a visit came from: its utm_source, else the referring site, else direct."""
    if utm.get("utm_source"):
        return utm["utm_source"].lower()[:40]
    if ref_host and ref_host != site_host:
        for name, hosts in (("instagram", ("instagram.com", "l.instagram.com")), ("facebook", ("facebook.com", "m.facebook.com", "l.facebook.com", "lm.facebook.com")),
                            ("whatsapp", ("wa.me", "whatsapp.com", "web.whatsapp.com")), ("google", ("google.com", "google.co.in")), ("x", ("t.co", "x.com", "twitter.com")),
                            ("youtube", ("youtube.com", "m.youtube.com"))):
            if ref_host in hosts:
                return name
        return ref_host
    return "direct"


# ── Meta configuration ───────────────────────────────────────────────────────

CONFIG_ID = "meta"


def _token_from_env() -> str:
    return (os.getenv("META_CAPI_ACCESS_TOKEN") or "").strip()


def get_config() -> dict:
    doc = _db()["analytics_config"].find_one({"_id": CONFIG_ID}) or {}
    return {
        "enabled": bool(doc.get("enabled")),
        "pixel_id": doc.get("pixel_id") or os.getenv("META_PIXEL_ID", "").strip(),
        "dataset_id": doc.get("dataset_id") or os.getenv("META_DATASET_ID", "").strip(),
        "test_event_code": doc.get("test_event_code") or "",
        "token_enc": doc.get("token_enc") or "",
        "updated_at": doc.get("updated_at"),
    }


def access_token(cfg: dict | None = None) -> str:
    """The Conversions API token: the one saved (encrypted) in settings, else META_CAPI_ACCESS_TOKEN."""
    cfg = cfg or get_config()
    if cfg.get("token_enc"):
        from backend.core import token_crypto

        try:
            return token_crypto.decrypt(cfg["token_enc"])
        except token_crypto.TokenCryptoUnavailable:
            logger.warning("[meta] the saved access token could not be decrypted")
    return _token_from_env()


def public_config() -> dict:
    """What a browser may know: whether the Pixel is on, and its id. Never the token."""
    cfg = get_config()
    return {"meta_enabled": bool(cfg["enabled"] and cfg["pixel_id"]), "pixel_id": cfg["pixel_id"] if cfg["enabled"] else ""}


def config_for_admin() -> dict:
    cfg = get_config()
    from backend.core import token_crypto

    return {
        "enabled": cfg["enabled"],
        "pixel_id": cfg["pixel_id"],
        "dataset_id": cfg["dataset_id"],
        "test_event_code": cfg["test_event_code"],
        "token_set": bool(cfg["token_enc"] or _token_from_env()),
        "token_source": "settings" if cfg["token_enc"] else ("environment" if _token_from_env() else None),
        "can_store_token": token_crypto.is_configured(),
        "updated_at": cfg["updated_at"],
    }


_DIGITS = re.compile(r"^\d{5,20}$")


def save_config(patch: dict, actor: dict) -> dict:
    """Admin settings. The token is write-only: a new one replaces it, `clear_token` removes it."""
    from backend.core import token_crypto

    update: dict[str, Any] = {"updated_at": _now(), "updated_by": actor.get("id")}
    changed = []
    for key in ("pixel_id", "dataset_id"):
        if key in patch and patch[key] is not None:
            value = str(patch[key]).strip()
            if value and not _DIGITS.match(value):
                raise ValueError(f"{key} must be the number Meta shows (digits only).")
            update[key] = value
            changed.append(key)
    if "test_event_code" in patch and patch["test_event_code"] is not None:
        update["test_event_code"] = re.sub(r"[^A-Za-z0-9]", "", str(patch["test_event_code"]))[:32]
        changed.append("test_event_code")
    if "enabled" in patch and patch["enabled"] is not None:
        update["enabled"] = bool(patch["enabled"])
        changed.append("enabled")
    token = str(patch.get("access_token") or "").strip()
    if token:
        if not token_crypto.is_configured():
            raise ValueError("Tokens cannot be stored: INTEGRATION_TOKEN_KEY is not set on the server. Set META_CAPI_ACCESS_TOKEN there instead.")
        update["token_enc"] = token_crypto.encrypt(token)
        changed.append("access_token")
    if patch.get("clear_token"):
        update["token_enc"] = ""
        changed.append("access_token (cleared)")
    _db()["analytics_config"].update_one({"_id": CONFIG_ID}, {"$set": update}, upsert=True)
    audit(actor, "meta_settings_saved", detail={"fields": changed})
    return config_for_admin()


# ── Roles and access ─────────────────────────────────────────────────────────

def _admins_from_env() -> set[str]:
    raw = os.getenv("ANALYTICS_ADMINS", "")
    return {x.strip().lower() for x in raw.split(",") if x.strip()}


def _phone_key(value: str) -> str:
    digits = re.sub(r"\D", "", value or "")
    return digits[-10:] if len(digits) >= 10 else digits


def role_of(user: dict | None) -> str:
    if not user or user.get("is_guest"):
        return "user"
    admins = _admins_from_env()
    email = str(user.get("email") or "").lower()
    phone = _phone_key(str(user.get("phone") or ""))
    if (email and email in admins) or (phone and phone in {_phone_key(a) for a in admins if not "@" in a}):
        return "admin"
    grant = _db()["analytics_access"].find_one({"user_id": str(user.get("_id") or user.get("id"))})
    if grant and grant.get("role") in ("admin", "viewer"):
        return grant["role"]
    return "user"


def label(user: dict | None) -> str:
    if not user:
        return ""
    return str(user.get("full_name") or user.get("email") or user.get("phone") or user.get("username") or "")[:80]


def list_access() -> list[dict]:
    from bson import ObjectId

    rows = list(_db()["analytics_access"].find({}, {"_id": 0}).sort("granted_at", -1))
    ids = [ObjectId(r["user_id"]) for r in rows if ObjectId.is_valid(r.get("user_id", ""))]
    users = {str(u["_id"]): u for u in _db()["users"].find({"_id": {"$in": ids}}, {"full_name": 1, "email": 1, "phone": 1, "username": 1})}
    out = [{**r, "name": label(users.get(r["user_id"]))} for r in rows]
    for a in sorted(_admins_from_env()):
        out.append({"user_id": None, "role": "admin", "name": a, "from_env": True})
    return out


def grant(identifier: str, role: str, actor: dict) -> dict:
    from backend.repositories.users_repo import UsersRepository

    if role not in ("viewer", "admin"):
        raise ValueError("Role must be viewer or admin.")
    user = UsersRepository().find_by_identifier(str(identifier or "").strip())
    if not user or user.get("is_guest"):
        raise LookupError("No account with that email, phone or username.")
    row = {"user_id": str(user["_id"]), "role": role, "granted_by": actor.get("id"), "granted_at": _now()}
    _db()["analytics_access"].update_one({"user_id": row["user_id"]}, {"$set": row}, upsert=True)
    audit(actor, "access_granted", target=label(user), detail={"role": role})
    return {**row, "name": label(user)}


def revoke(user_id: str, actor: dict) -> bool:
    from bson import ObjectId

    found = _db()["analytics_access"].find_one_and_delete({"user_id": user_id})
    if found:
        user = _db()["users"].find_one({"_id": ObjectId(user_id)}) if ObjectId.is_valid(user_id) else None
        audit(actor, "access_revoked", target=label(user) or user_id, detail={"role": found.get("role")})
    return bool(found)


def audit(actor: dict, action: str, *, target: str = "", detail: dict | None = None) -> None:
    try:
        _db()["analytics_audit"].insert_one({
            "at": _now(), "actor_id": actor.get("id"), "actor": label(actor), "action": action,
            "target": target, "detail": detail or {},
        })
    except Exception as exc:  # noqa: BLE001 - an audit write must not undo the action's answer
        logger.error("[analytics] audit write failed: %s", exc)


def audit_log(limit: int = 100) -> list[dict]:
    return list(_db()["analytics_audit"].find({}, {"_id": 0}).sort("at", -1).limit(limit))


# ── Privacy ──────────────────────────────────────────────────────────────────

def opted_out(user_id: str | None) -> bool:
    if not user_id:
        return False
    from bson import ObjectId

    if not ObjectId.is_valid(user_id):
        return False
    u = _db()["users"].find_one({"_id": ObjectId(user_id)}, {"tracking_opt_out": 1})
    return bool(u and u.get("tracking_opt_out"))


def set_opt_out(user_id: str, value: bool) -> None:
    from bson import ObjectId

    _db()["users"].update_one({"_id": ObjectId(user_id)}, {"$set": {"tracking_opt_out": bool(value)}})
    if value:
        # Opting out also removes what was already kept against the account.
        _db()["analytics_events"].update_many({"user_id": user_id}, {"$set": {"user_id": None}})


def my_events(user_id: str, limit: int = 50) -> list[dict]:
    rows = _db()["analytics_events"].find({"user_id": user_id}, {"_id": 0, "name": 1, "at": 1, "path": 1, "params": 1, "source": 1}).sort("at", -1).limit(limit)
    return list(rows)


# ── Taking an event in ───────────────────────────────────────────────────────

def ingest(body: dict, *, user_id: str | None, ip: str, user_agent: str, site_host: str = "") -> dict:
    """
    One event from the site. Returns {"stored": bool, "meta": "sent"|"skipped"|"failed"|...}.
    Never raises on bad input: a bad event is dropped, the page is never failed.
    """
    name = str(body.get("name") or "")
    if name not in EVENTS:
        return {"stored": False, "reason": "unknown event"}
    consent = body.get("consent") or {}
    if not consent.get("analytics"):
        return {"stored": False, "reason": "no consent"}
    if opted_out(user_id):
        return {"stored": False, "reason": "opted out"}
    event_id = str(body.get("event_id") or "")
    anon_id = str(body.get("anon_id") or "")
    session_id = str(body.get("session_id") or "")
    if not (_ID.match(event_id) and _ID.match(anon_id) and _ID.match(session_id)):
        return {"stored": False, "reason": "bad ids"}

    utm = {k: _PARAM.sub("", str((body.get("utm") or {}).get(k) or ""))[:80] for k in UTM_KEYS}
    utm = {k: v for k, v in utm.items() if v}
    ref = referrer_host(body.get("referrer"))
    doc = {
        "event_id": event_id,
        "name": name,
        "at": _now(),
        "anon_id": anon_id,
        "session_id": session_id,
        "user_id": user_id,
        "path": clean_path(body.get("path")),
        "referrer_host": ref,
        "utm": utm,
        "source": source_of(utm, ref, site_host),
        "params": clean_params(name, body.get("params")),
        "lang": _PARAM.sub("", str(body.get("lang") or ""))[:12],
        "consent": {"analytics": True, "ads": bool(consent.get("ads"))},
        # The browser, for device counts: no address is kept.
        "device": "mobile" if re.search(r"Mobi|Android|iPhone", user_agent or "") else "desktop",
    }
    from pymongo.errors import DuplicateKeyError

    try:
        _db()["analytics_events"].insert_one(doc)
    except DuplicateKeyError:
        return {"stored": False, "reason": "duplicate"}

    meta = "skipped"
    if name in META_EVENTS and doc["consent"]["ads"]:
        cfg = get_config()
        if cfg["enabled"] and (cfg["dataset_id"] or cfg["pixel_id"]) and access_token(cfg):
            fbp = str(body.get("fbp") or "")[:120]
            fbc = str(body.get("fbc") or "")[:200]
            result = send_meta(cfg, META_EVENTS[name], event_id=event_id, page_url=clean_url(body.get("page_url")),
                               ip=ip, user_agent=user_agent, fbp=fbp, fbc=fbc)
            meta = result["status"]
            _db()["analytics_events"].update_one({"event_id": event_id}, {"$set": {"meta": result}})
    return {"stored": True, "meta": meta}


# ── The Conversions API ──────────────────────────────────────────────────────

def _post_graph(url: str, payload: dict, timeout: float = 4.0) -> tuple[int, dict]:
    import httpx

    r = httpx.post(url, json=payload, timeout=timeout)
    try:
        data = r.json()
    except ValueError:
        data = {"raw": r.text[:300]}
    return r.status_code, data


def _get_graph(url: str, params: dict, timeout: float = 4.0) -> tuple[int, dict]:
    import httpx

    r = httpx.get(url, params=params, timeout=timeout)
    try:
        data = r.json()
    except ValueError:
        data = {"raw": r.text[:300]}
    return r.status_code, data


def send_meta(cfg: dict, event_name: str, *, event_id: str, page_url: str, ip: str, user_agent: str,
              fbp: str = "", fbc: str = "", test: bool = False, post=None) -> dict:
    """Send one event once. A second call with the same event_id sends nothing."""
    from pymongo.errors import DuplicateKeyError

    sent = _db()["meta_sent"]
    try:
        sent.insert_one({"_id": event_id, "at": _now(), "event": event_name})
    except DuplicateKeyError:
        return {"status": "duplicate", "at": _now()}
    user_data = {k: v for k, v in {"client_ip_address": ip if ip and ip != "unknown" else None,
                                   "client_user_agent": (user_agent or "")[:400] or None,
                                   "fbp": fbp or None, "fbc": fbc or None}.items() if v}
    event = {
        "event_name": event_name,
        "event_time": int(time.time()),
        "event_id": event_id,
        "action_source": "website",
        "event_source_url": page_url or None,
        "user_data": user_data,
    }
    payload: dict[str, Any] = {"data": [{k: v for k, v in event.items() if v is not None}]}
    code = cfg.get("test_event_code") if (test or cfg.get("test_event_code")) else ""
    if code:
        payload["test_event_code"] = code
    target = cfg.get("dataset_id") or cfg.get("pixel_id")
    url = f"https://graph.facebook.com/{GRAPH_VERSION}/{target}/events"
    payload["access_token"] = access_token(cfg)
    post = post or _post_graph
    try:
        status_code, data = post(url, payload)
    except Exception as exc:  # noqa: BLE001 - a network failure is recorded, never raised
        status_code, data = 0, {"error": {"message": str(exc)[:200]}}
    ok = 200 <= status_code < 300 and int(data.get("events_received", 0) or 0) >= 1
    status = {"status": "sent" if ok else "failed", "at": _now(), "http": status_code, "test": bool(code)}
    meta = _db()["meta_status"]
    if ok:
        meta.update_one({"_id": "status"}, {"$set": {"last_success_at": status["at"], "last_success_event": event_name,
                                                    "last_fbtrace_id": data.get("fbtrace_id")}}, upsert=True)
    else:
        message = str((data.get("error") or {}).get("message") or data.get("raw") or "no answer")[:300]
        status["error"] = message
        sent.delete_one({"_id": event_id})  # may be sent again by a later retry of the same event
        _db()["meta_errors"].insert_one({"at": status["at"], "event": event_name, "http": status_code, "error": message})
        meta.update_one({"_id": "status"}, {"$set": {"last_error_at": status["at"], "last_error": message}}, upsert=True)
    return status


def verify_meta(actor: dict, get=None) -> dict:
    """Ask the Graph API whether the token can see the dataset (or pixel)."""
    cfg = get_config()
    target = cfg["dataset_id"] or cfg["pixel_id"]
    token = access_token(cfg)
    if not target or not token:
        result = {"ok": False, "message": "Add the Pixel or dataset id and the access token first."}
    else:
        get = get or _get_graph
        try:
            code, data = get(f"https://graph.facebook.com/{GRAPH_VERSION}/{target}", {"fields": "id,name", "access_token": token})
        except Exception as exc:  # noqa: BLE001
            code, data = 0, {"error": {"message": str(exc)[:200]}}
        ok = 200 <= code < 300 and str(data.get("id") or "") == str(target)
        result = {"ok": ok, "name": data.get("name") if ok else None,
                  "message": "Connected." if ok else str((data.get("error") or {}).get("message") or "No answer from Meta.")[:300]}
    _db()["meta_status"].update_one({"_id": "status"}, {"$set": {"last_verify_at": _now(), "last_verify_ok": result["ok"], "last_verify_message": result["message"]}}, upsert=True)
    audit(actor, "meta_connection_checked", detail={"ok": result["ok"]})
    return result


def test_meta(actor: dict, *, ip: str, user_agent: str, post=None) -> dict:
    """A test PageView with the Test Event Code: it shows under Test Events in Events Manager."""
    cfg = get_config()
    if not (cfg["dataset_id"] or cfg["pixel_id"]) or not access_token(cfg):
        return {"ok": False, "message": "Add the Pixel or dataset id and the access token first."}
    if not cfg["test_event_code"]:
        return {"ok": False, "message": "Add the Test Event Code from Events Manager → Test events first."}
    event_id = "test_" + uuid.uuid4().hex
    result = send_meta(cfg, "PageView", event_id=event_id, page_url="https://rssgpt.in/", ip=ip, user_agent=user_agent, test=True, post=post)
    audit(actor, "meta_test_event_sent", detail={"status": result["status"]})
    return {"ok": result["status"] == "sent", "event_id": event_id, "message": result.get("error") or "Sent. Look for it under Test events in Events Manager."}


def meta_status() -> dict:
    cfg = config_for_admin()
    st = _db()["meta_status"].find_one({"_id": "status"}, {"_id": 0}) or {}
    errors = list(_db()["meta_errors"].find({}, {"_id": 0}).sort("at", -1).limit(20))
    connected = bool(cfg["enabled"] and (cfg["pixel_id"] or cfg["dataset_id"]) and cfg["token_set"])
    return {"configured": connected, "enabled": cfg["enabled"], **st, "recent_errors": errors}


# ── The dashboard's numbers ──────────────────────────────────────────────────

def _bucket(at: datetime, group: str) -> str:
    local = (at if at.tzinfo else at.replace(tzinfo=timezone.utc)).astimezone(IST)
    if group == "month":
        return local.strftime("%Y-%m")
    if group == "week":
        monday = local - timedelta(days=local.weekday())
        return monday.strftime("%Y-%m-%d")
    return local.strftime("%Y-%m-%d")


def summary(days: int = 30, group: str = "day") -> dict:
    """Everything the dashboard shows for the last `days`, from the stored events."""
    days = max(1, min(int(days), ANALYTICS_RETENTION_DAYS))
    group = group if group in ("day", "week", "month") else "day"
    since = _now() - timedelta(days=days)
    col = _db()["analytics_events"]
    rows = list(col.find({"at": {"$gte": since}}, {"_id": 0, "name": 1, "at": 1, "anon_id": 1, "session_id": 1, "user_id": 1,
                                                    "source": 1, "path": 1, "params": 1, "device": 1, "meta": 1}))
    views = [r for r in rows if r["name"] == "page_view"]
    visitors = {r["anon_id"] for r in rows}
    sessions = {r["session_id"] for r in rows}
    users = {r["user_id"] for r in rows if r.get("user_id")}
    signups = sum(1 for r in rows if r["name"] == "sign_up")
    leads = sum(1 for r in rows if r["name"] == "lead")
    # session_end is sent each time the page goes to the background, with the time so far: a session's longest is its length.
    per_session: dict[str, float] = {}
    for r in rows:
        if r["name"] == "session_end":
            secs = float(r.get("params", {}).get("seconds") or 0)
            per_session[r["session_id"]] = max(per_session.get(r["session_id"], 0.0), secs)
    durations = [d for d in per_session.values() if d > 0]

    def active_since(hours: int) -> int:
        cut = _now() - timedelta(hours=hours)
        return len({r["user_id"] for r in rows if r.get("user_id") and _aware(r["at"]) >= cut})

    # Traffic sources: one count per session, from its first event.
    first: dict[str, dict] = {}
    for r in sorted(rows, key=lambda r: _aware(r["at"])):
        first.setdefault(r["session_id"], r)
    sources: dict[str, int] = {}
    for r in first.values():
        sources[r.get("source") or "direct"] = sources.get(r.get("source") or "direct", 0) + 1

    events: dict[str, int] = {}
    for r in rows:
        events[r["name"]] = events.get(r["name"], 0) + 1
    pages: dict[str, int] = {}
    for r in views:
        pages[r.get("path") or "/"] = pages.get(r.get("path") or "/", 0) + 1
    devices: dict[str, int] = {}
    for r in first.values():
        devices[r.get("device") or "desktop"] = devices.get(r.get("device") or "desktop", 0) + 1

    series: dict[str, dict] = {}
    for r in rows:
        b = series.setdefault(_bucket(r["at"], group), {"visitors": set(), "views": 0, "signups": 0, "sessions": set()})
        b["visitors"].add(r["anon_id"])
        b["sessions"].add(r["session_id"])
        b["views"] += r["name"] == "page_view"
        b["signups"] += r["name"] == "sign_up"
    series_out = [{"period": k, "visitors": len(v["visitors"]), "sessions": len(v["sessions"]), "views": v["views"], "signups": v["signups"]}
                  for k, v in sorted(series.items())]

    meta_rows = [r.get("meta") for r in rows if r.get("meta")]
    last = col.find_one({}, {"_id": 0, "name": 1, "at": 1}, sort=[("at", -1)])
    return {
        "range": {"days": days, "group": group, "since": since},
        "internal": {
            "page_views": len(views),
            "visitors": len(visitors),
            "sessions": len(sessions),
            "signed_in_users": len(users),
            "active_users": {"day": active_since(24), "week": active_since(24 * 7), "month": active_since(24 * 30)},
            "avg_session_seconds": round(sum(durations) / len(durations), 1) if durations else None,
            "signups": signups,
            "leads": leads,
            "signup_rate": round(100 * signups / len(visitors), 2) if visitors else 0.0,
            "lead_rate": round(100 * leads / len(visitors), 2) if visitors else 0.0,
            "sources": sorted(({"source": k, "sessions": v} for k, v in sources.items()), key=lambda x: -x["sessions"])[:15],
            "events": sorted(({"name": k, "count": v} for k, v in events.items()), key=lambda x: -x["count"]),
            "pages": sorted(({"path": k, "views": v} for k, v in pages.items()), key=lambda x: -x["views"])[:12],
            "devices": devices,
            "series": series_out,
            "last_event": last,
        },
        "meta": {
            **meta_status(),
            "sent": sum(1 for m in meta_rows if m.get("status") == "sent"),
            "failed": sum(1 for m in meta_rows if m.get("status") == "failed"),
        },
    }


def _aware(at: datetime) -> datetime:
    return at if at.tzinfo else at.replace(tzinfo=timezone.utc)

