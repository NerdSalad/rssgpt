"""
Activity report data: sign-ups, logins, guest logins, posts written and visits
to the website (how many, from where, and from which link), for any window.

Places come from the visitor's address through ip-api.com's batch endpoint,
cached in `ip_geo` so an address is looked up once. That free tier is for
non-commercial use; IP_GEO_URL can point at a paid service with the same
response shape.
"""
from __future__ import annotations

import logging
import os
from collections import Counter
from datetime import datetime, timedelta, timezone
from typing import Any
from urllib.parse import urlparse

logger = logging.getLogger(__name__)

IST = timezone(timedelta(hours=5, minutes=30))
IP_GEO_URL = os.getenv("IP_GEO_URL") or "http://ip-api.com/batch?fields=status,query,country,regionName,city"
MAX_LOOKUPS = 500


def ist(value) -> str:
    if not isinstance(value, datetime):
        return ""
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(IST).strftime("%d %b, %I:%M %p")


# ── Where ────────────────────────────────────────────────────────────────────

def _public(ip: str) -> bool:
    import ipaddress

    try:
        return ipaddress.ip_address(ip).is_global
    except ValueError:
        return False


def resolve_places(ips: list[str], cache, fetch=None) -> dict[str, dict]:
    """{ip: {city, region, country}} for these addresses, looked up once each."""
    wanted = sorted({ip for ip in ips if ip and _public(ip)})[:MAX_LOOKUPS]
    found: dict[str, dict] = {}
    for doc in cache.find({"ip": {"$in": wanted}}):
        found[doc["ip"]] = {k: doc.get(k) for k in ("city", "region", "country")}
    missing = [ip for ip in wanted if ip not in found]
    fetch = fetch or _fetch_places
    for i in range(0, len(missing), 100):
        try:
            rows = fetch(missing[i:i + 100])
        except Exception as exc:  # noqa: BLE001 - places are a nicety, not the report
            logger.warning("[report] place lookup failed: %s", exc)
            break
        for row in rows or []:
            if row.get("status") != "success" or not row.get("query"):
                continue
            place = {"city": row.get("city"), "region": row.get("regionName"), "country": row.get("country")}
            found[row["query"]] = place
            cache.update_one({"ip": row["query"]}, {"$set": {**place, "ip": row["query"], "at": datetime.now(timezone.utc)}}, upsert=True)
    return found


def _fetch_places(ips: list[str]) -> list[dict]:
    import httpx

    response = httpx.post(IP_GEO_URL, json=[{"query": ip} for ip in ips], timeout=10)
    response.raise_for_status()
    return response.json()


def place_text(place: dict | None) -> str:
    if not place:
        return ""
    return ", ".join(p for p in (place.get("city"), place.get("region"), place.get("country")) if p)


# name, utm_source values, referring domains, in-app browser marks in the user agent
_SOURCES = (
    ("Instagram", ("instagram", "ig"), ("instagram.com",), ("instagram",)),
    ("Facebook", ("facebook", "fb"), ("facebook.com", "fb.com"), ("fban", "fbav")),
    ("WhatsApp", ("whatsapp", "wa"), ("whatsapp.com", "wa.me"), ("whatsapp",)),
    ("X / Twitter", ("twitter", "x"), ("t.co", "twitter.com", "x.com"), ()),
    ("YouTube", ("youtube", "yt"), ("youtube.com", "youtu.be"), ()),
    ("Google", ("google",), ("google.com", "google.co.in"), ()),
)


def source_of(doc: dict) -> str:
    """
    Where a visit came from: the link's utm_source, else the referring site,
    else the app it was opened in. Instagram usually sends no referrer, but its
    in-app browser names itself in the user agent.
    """
    utm = (doc.get("utm_source") or "").strip().lower()
    ref = (doc.get("referrer") or "").strip().lower()
    host = urlparse(ref).netloc.split(":")[0] if ref else ""
    agent = (doc.get("user_agent") or "").lower()
    for name, utms, hosts, _agents in _SOURCES:
        if utm in utms or any(host == h or host.endswith("." + h) for h in hosts):
            return name
    for name, _utms, _hosts, agents in _SOURCES:
        if any(a in agent for a in agents):
            return name
    if utm:
        return utm
    if host and "rssgpt" not in host:
        return host
    return "Direct"


# ── What ─────────────────────────────────────────────────────────────────────

def gather(db, start: datetime, end: datetime, fetch_places=None) -> dict[str, Any]:
    """Everything from `start` up to `end` (aware datetimes)."""
    span = {"$gte": start.astimezone(timezone.utc), "$lt": end.astimezone(timezone.utc)}
    naive = {"$gte": span["$gte"].replace(tzinfo=None), "$lt": span["$lt"].replace(tzinfo=None)}

    activity = list(db["activity"].find({"created_at": span}).sort("created_at", 1))
    places = resolve_places([a.get("ip") for a in activity], db["ip_geo"], fetch_places)
    for a in activity:
        a["place"] = place_text(places.get(a.get("ip")))

    users = list(db["users"].find({"created_at": naive}).sort("created_at", 1))
    signup_events = {a["user_id"]: a for a in activity if a["type"] == "signup" and a.get("user_id")}
    signups = [{
        "time": ist(u.get("created_at")), "name": u.get("full_name") or "", "username": u.get("username"),
        "phone": u.get("phone") or "", "email": u.get("email") or "",
        "party": u.get("political_party") or "", "state": u.get("state") or "", "city": u.get("city") or "",
        "how": ", ".join(u.get("auth_providers") or []),
        "ip": (signup_events.get(str(u["_id"])) or {}).get("ip", ""),
        "from": (signup_events.get(str(u["_id"])) or {}).get("place", ""),
    } for u in users if not u.get("is_guest")]

    visits = [a for a in activity if a["type"] == "visit"]
    return {
        "start": start, "end": end,
        "signups": signups,
        "new_guests": sum(1 for u in users if u.get("is_guest")),
        "logins": sum(1 for a in activity if a["type"] == "login"),
        "guest_logins": sum(1 for a in activity if a["type"] == "guest_login"),
        "posts": db["posts"].count_documents({"created_at": naive}),
        "shared": db["posts"].count_documents({"published_at": naive}),
        "visits": len(visits),
        "unique_visitors": len({v.get("ip") for v in visits}),
        "sources": Counter(source_of(v) for v in visits).most_common(8),
        "places": Counter(v["place"] or "Unknown" for v in visits).most_common(10),
        "pages": Counter(v.get("path") or "/" for v in visits).most_common(6),
    }
