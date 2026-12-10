"""
The Scheduler: a writer's chosen news, drawn as ready cards (their photo and name on them) and sent
every day at their chosen time to WhatsApp or email. Three plans (scheduler_plans.py), paid monthly
(payments.py), sent by a worker that runs every quarter hour (scripts/run_scheduler.py).

States of a schedule:

    draft            the form is saved, nothing paid
    pending_payment  a checkout was opened
    active           paid; sends at its times (cancel_at_period_end: sends until current_period_end)
    paused           paid; sends nothing until paused_until (or until resumed)
    past_due         a renewal failed; sends on for GRACE_DAYS, then stops (expired) unless paid
    expired          ended: cancelled and run out, or never paid after a failure

This module is the API's side and the worker's choices (what is due, which stories); the drawing
and sending are in the worker.
"""
from __future__ import annotations

import base64
import logging
import os
import re
from datetime import date, datetime, time, timedelta, timezone
from typing import Any, Iterable, Optional
from zoneinfo import ZoneInfo

from fastapi import HTTPException, status

from backend.schemas.scheduler import CheckoutOut, ConfirmIn, ScheduleIn, ScheduleOut
from backend.services import payments
from backend.services.scheduler_plans import PERIOD_DAYS, PERIODS, PLAN_IDS, PLANS, SAMPOORN_CAP_PER_SLOT, money

logger = logging.getLogger(__name__)

IST = ZoneInfo("Asia/Kolkata")
GRACE_DAYS = 3

# A running subscription keeps its billing period: the gateways change a plan only within one.
PERIOD_CHANGE = "The billing period changes when this one ends: cancel, then start again with the new period."


def _period(doc: dict) -> str:
    """The schedule's billing period (schedules from before periods were added are monthly)."""
    return doc.get("period") if doc.get("period") in PERIODS else "month"
# A slot is sent when the worker first runs at or after its time, up to this long after it.
SEND_WINDOW = timedelta(minutes=90)
# Only stories this fresh are sent, and none a schedule has sent in this long.
FRESH = timedelta(hours=36)
SENT_MEMORY = timedelta(days=10)
MAX_PHOTO_BYTES = 1_500_000

FORM_FIELDS = ("plan", "period", "region", "channels", "whatsapp", "email", "wa_opt_in", "choices", "filters", "extras", "caption_lang", "times", "card")

# The opposition's lines of attack and the party's own issues: the same words the feed's issue
# filter matches (frontend/src/api/index.js ISSUE_WORDS), for a choice that names an issue.
ISSUE_WORDS: dict[str, list[str]] = {
    "ram-mandir": ["राम", "अयोध्या", "मंदिर", "ram ", "ayodhya", "mandir"],
    "sanatan": ["सनातन", "धर्म", "हिंदू", "पर्व", "त्योहार", "sanatan", "dharma", "hindu", "festival"],
    "hindu-ekta": ["एकता", "समरसता", "जाति", "ekta", "samrasta", "unity", "caste"],
    "ucc": ["समान नागरिक", "ucc", "यूसीसी", "civil code"],
    "article-370": ["370", "कश्मीर", "kashmir", "जम्मू"],
    "swadeshi": ["स्वदेशी", "आत्मनिर्भर", "मेक इन", "swadeshi", "atmanirbhar", "make in india"],
    "national-security": ["सेना", "सुरक्षा", "जवान", "सीमा", "army", "security", "border", "soldier", "आतंक"],
    "seva": ["सेवा", "राहत", "शिविर", "seva", "relief", "camp", "संस्कृति", "culture"],
    "ai-threat": ["डीपफ़ेक", "डीपफेक", "एआई", " ai ", "deepfake", "फ़र्ज़ी वीडियो", "फर्जी", "भ्रामक", "misinformation"],
    "foreign-funding": ["विदेशी", "फ़ंडिंग", "फंडिंग", "fcra", "एनजीओ", "ngo", "foreign", "funding"],
    "delimitation": ["परिसीमन", "delimitation"],
    "womens-reservation": ["महिला आरक्षण", "नारी शक्ति वंदन", "women's reservation", "women reservation"],
    "jobs-prices": ["बेरोज़गार", "बेरोजगार", "रोज़गार", "रोजगार", "नौकरी", "महँगाई", "महंगाई", "unemployment", "inflation", "price rise"],
    "law-order": ["क़ानून व्यवस्था", "कानून व्यवस्था", "अपराध", "माफिया", "हत्या", "law and order", "crime"],
    "civic": ["सड़क", "बिजली", "पानी", "नाली", "सफ़ाई", "सफाई", "नगर निगम", "अस्पताल", "स्कूल"],
    "alliance": ["गठबंधन", "सीट बँटवारा", "सीट बंटवारा", "इंडी गठबंधन", "alliance", "seat sharing"],
    "promises": ["गारंटी", "वादा", "वादे", "घोषणापत्र", "घोषणा पत्र", "संकल्प पत्र", "guarantee", "manifesto", "promise"],
}
OPPOSITION = ("congress", "samajwadi")


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _aware(value: Optional[datetime]) -> Optional[datetime]:
    if value is None:
        return None
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


# ── what is due ────────────────────────────────────────────────────────────
def slot_at(day: date, hhmm: str) -> datetime:
    h, m = (int(x) for x in hhmm.split(":"))
    return datetime.combine(day, time(h, m), tzinfo=IST).astimezone(timezone.utc)


def is_sending(doc: dict, now: datetime) -> bool:
    """Whether a schedule sends at all right now (its payment and pause state)."""
    state = doc.get("status")
    if state == "active":
        end = _aware(doc.get("current_period_end"))
        return not (doc.get("cancel_at_period_end") and end and now >= end)
    if state == "past_due":
        grace = _aware(doc.get("grace_until"))
        return bool(grace and now < grace)
    return False


def due_slots(doc: dict, now: datetime, already_sent) -> list[tuple[str, str]]:
    """The (date, time) slots, India time, due now and not sent yet. `already_sent(date, time)` says if one went."""
    if not is_sending(doc, now):
        return []
    out = []
    today = now.astimezone(IST).date()
    for day in (today - timedelta(days=1), today):  # a slot just before midnight is still caught after it
        for hhmm in doc.get("times") or []:
            at = slot_at(day, hhmm)
            if at <= now < at + SEND_WINDOW and not already_sent(day.isoformat(), hhmm):
                out.append((day.isoformat(), hhmm))
    return out


def next_delivery(doc: dict, now: Optional[datetime] = None) -> Optional[datetime]:
    now = now or _now()
    state = doc.get("status")
    if state not in ("active", "past_due", "paused"):
        return None
    start = now
    if state == "paused":
        until = _aware(doc.get("paused_until"))
        if not until:
            return None
        start = max(now, until)
    today = start.astimezone(IST).date()
    for offset in range(0, 3):
        for hhmm in doc.get("times") or []:
            at = slot_at(today + timedelta(days=offset), hhmm)
            if at > start:
                end = _aware(doc.get("current_period_end"))
                if doc.get("cancel_at_period_end") and end and at >= end:
                    return None
                return at
    return None


# ── which stories ──────────────────────────────────────────────────────────
def _matches_issue(story: dict, issue: Optional[str]) -> bool:
    words = ISSUE_WORDS.get(issue or "")
    if not words:
        return True
    hay = f"{story.get('headline', '')} {story.get('summary', '')} {story.get('description', '')}".lower()
    return any(w.lower() in hay for w in words)


def _choice_parties(choice: dict) -> tuple[str, ...]:
    if choice.get("source") == "party":
        return ("bjp",)
    opp = choice.get("opposition") or "all"
    return OPPOSITION if opp == "all" else (opp,)


def _story_level_ok(story: dict, level: str, state: Optional[str]) -> bool:
    scope = "state" if story.get("scope") == "state" else "national"
    if level == "national":
        return scope == "national"
    return scope == "state" and (not state or (story.get("region") or "") == state)


def _fresh(stories: Iterable[dict], now: datetime, sent: set[str]) -> list[dict]:
    out = []
    for s in stories:
        when = _aware(s.get("published_at"))
        if str(s.get("id")) in sent or (when and now - when > FRESH):
            continue
        out.append(s)
    out.sort(key=lambda s: _aware(s.get("published_at")) or datetime.min.replace(tzinfo=timezone.utc), reverse=True)
    return out


def pick_stories(doc: dict, stories: list[dict], sent: set[str], now: datetime) -> list[tuple[dict, bool]]:
    """
    The stories for one slot, newest first, as (story, fallback). Ek and Do: one per choice, the newest
    that matches it; none that does, the party's newest national story (fallback=True). Sampoorn: every
    fresh story that passes the filters, at most SAMPOORN_CAP_PER_SLOT. Never one this schedule sent.
    """
    pool = _fresh(stories, now, sent)
    taken: set[str] = set()
    plan = PLANS[doc["plan"]]
    if plan.choices:
        out = []
        for choice in (doc.get("choices") or [])[: plan.choices]:
            parties = _choice_parties(choice)
            hit = next(
                (s for s in pool if str(s["id"]) not in taken and s.get("tenant_slug") in parties
                 and _story_level_ok(s, choice.get("level") or "national", choice.get("state"))
                 and _matches_issue(s, choice.get("issue"))),
                None,
            )
            fallback = False
            if hit is None:
                hit = next((s for s in pool if str(s["id"]) not in taken and s.get("tenant_slug") in parties
                            and _story_level_ok(s, "national", None)), None)
                fallback = hit is not None
            if hit is not None:
                taken.add(str(hit["id"]))
                out.append((hit, fallback))
        return out
    f = doc.get("filters") or {}
    parties = set(f.get("parties") or ["bjp", *OPPOSITION])
    levels = set(f.get("levels") or ["national", "state"])
    states = set(f.get("states") or [])
    issues = f.get("issues") or []
    out = []
    for s in pool:
        if s.get("tenant_slug") not in parties:
            continue
        scope = "state" if s.get("scope") == "state" else "national"
        if scope not in levels or (scope == "state" and states and (s.get("region") or "") not in states):
            continue
        if issues and not any(_matches_issue(s, i) for i in issues):
            continue
        out.append((s, False))
        if len(out) >= SAMPOORN_CAP_PER_SLOT:
            break
    return out


# ── the API's side ─────────────────────────────────────────────────────────
def is_admin(user: dict | None) -> bool:
    """An admin account: the analytics admins (ANALYTICS_ADMINS, or granted on the Analytics page)."""
    if not user or user.get("is_guest"):
        return False
    try:
        from backend.services.analytics_service import role_of

        return role_of(user) == "admin"
    except Exception:  # noqa: BLE001 - no database: not an admin
        logger.warning("Admin check failed", exc_info=True)
        return False


def scheduler_open(user: dict | None) -> bool:
    """Who may use the Scheduler: admins only until it is finished; SCHEDULER_OPEN=1 opens it to every account."""
    if not user or user.get("is_guest"):
        return False
    return os.getenv("SCHEDULER_OPEN", "").strip() == "1" or is_admin(user)


class SchedulerService:
    def __init__(self, repo=None) -> None:
        if repo is None:
            from backend.repositories.scheduler_repo import SchedulerRepository
            repo = SchedulerRepository()
        self.repo = repo

    # views
    def view(self, doc: dict) -> dict:
        out = {k: doc.get(k) for k in FORM_FIELDS}
        out.update({
            "status": doc.get("status", "draft"),
            "price": money(doc.get("region") or "in", doc["plan"], _period(doc)),
            "has_photo": bool(self.repo.photo(doc["user_id"])),
            "provider": doc.get("provider"),
            "current_period_end": doc.get("current_period_end"),
            "paused_until": doc.get("paused_until"),
            "grace_until": doc.get("grace_until"),
            "cancel_at_period_end": bool(doc.get("cancel_at_period_end")),
            "next_delivery_at": next_delivery(doc),
            "test_requested_at": doc.get("test_requested_at"),
        })
        return ScheduleOut.model_validate(out).model_dump()

    def get(self, user_id: str) -> Optional[dict]:
        doc = self._refresh(self.repo.get(user_id))
        return self.view(doc) if doc else None

    def _refresh(self, doc: Optional[dict]) -> Optional[dict]:
        """Ends a pause whose days are over, and a grace or a cancellation that has run out."""
        if not doc:
            return doc
        now = _now()
        state = doc.get("status")
        until = _aware(doc.get("paused_until"))
        if state == "paused" and until and now >= until:
            return self.repo.update(doc["user_id"], {"status": "active"}, unset=["paused_until"])
        grace = _aware(doc.get("grace_until"))
        if state == "past_due" and grace and now >= grace:
            return self.repo.update(doc["user_id"], {"status": "expired"})
        end = _aware(doc.get("current_period_end"))
        if state in ("active", "paused") and doc.get("cancel_at_period_end") and end and now >= end:
            return self.repo.update(doc["user_id"], {"status": "expired"})
        return doc

    def _must(self, user_id: str) -> dict:
        doc = self._refresh(self.repo.get(user_id))
        if not doc:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No schedule yet.")
        return doc

    # the form
    def save(self, user_id: str, form: ScheduleIn) -> dict:
        doc = self.repo.get(user_id)
        paid = doc and doc.get("status") in ("active", "paused", "past_due")
        if paid and form.plan != doc["plan"]:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Change the plan from your schedule's plan button.")
        if paid and form.region != doc.get("region"):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="The region of a paid plan cannot change.")
        if paid and form.period != _period(doc):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=PERIOD_CHANGE)
        data = form.model_dump()
        saved = self.repo.save_form(user_id, data)
        return self.view(saved)

    def save_photo(self, user_id: str, data_url: str) -> None:
        m = re.match(r"^data:image/(png|webp|jpeg);base64,([A-Za-z0-9+/=]+)$", data_url or "")
        if not m:
            raise HTTPException(status_code=422, detail="A PNG, WebP or JPEG photo, as a data URL.")
        if len(base64.b64decode(m.group(2), validate=True)) > MAX_PHOTO_BYTES:
            raise HTTPException(status_code=413, detail="The photo is too large (at most 1.5 MB).")
        self.repo.save_photo(user_id, data_url)

    def delete_photo(self, user_id: str) -> None:
        self.repo.delete_photo(user_id)

    # paying
    def checkout(self, user_id: str, email: Optional[str], frontend_url: str, admin: bool = False) -> dict:
        doc = self._must(user_id)
        if doc.get("status") in ("active", "paused", "past_due"):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This schedule is already paid.")
        plan, region, period = doc["plan"], doc.get("region") or "in", _period(doc)
        price = money(region, plan, period)
        if admin:
            # No payment: an admin's schedule runs at once, for a year at a time (it never asks to renew).
            self._activate(user_id, "admin", f"admin_{user_id}", _now() + timedelta(days=PERIOD_DAYS["year"]))
            return CheckoutOut(provider="admin", amount=price["amount"], currency=price["currency"], description=f"{plan} · {period}").model_dump()
        try:
            provider = payments.provider_for(region, plan, period)
        except payments.PaymentUnavailable as exc:
            raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
        base = {"provider": provider, "amount": price["amount"], "currency": price["currency"], "description": f"{plan} · {period}"}
        if provider == "dev":
            self._activate(user_id, "dev", f"dev_{user_id}", _now() + timedelta(days=PERIOD_DAYS[period]))
            return CheckoutOut(**base).model_dump()
        if provider == "razorpay":
            sub = payments.razorpay_create_subscription(plan, user_id, period)
            self.repo.update(user_id, {"status": "pending_payment", "provider": "razorpay", "provider_sub_id": sub["id"]})
            return CheckoutOut(**base, key_id=payments.razorpay_key_id(), subscription_id=sub["id"]).model_dump()
        session = payments.stripe_create_checkout(
            plan, region, user_id, email,
            period=period,
            success_url=f"{frontend_url}/schedule/done?session_id={{CHECKOUT_SESSION_ID}}",
            cancel_url=f"{frontend_url}/schedule/pay",
        )
        self.repo.update(user_id, {"status": "pending_payment", "provider": "stripe", "stripe_session_id": session["id"]})
        return CheckoutOut(**base, url=session["url"]).model_dump()

    def confirm(self, user_id: str, body: ConfirmIn) -> dict:
        doc = self._must(user_id)
        if doc.get("status") in ("active", "paused", "past_due"):
            return self.view(doc)
        if doc.get("provider") == "razorpay":
            if body.razorpay_subscription_id != doc.get("provider_sub_id") or not payments.razorpay_payment_is_genuine(
                body.razorpay_payment_id or "", body.razorpay_subscription_id or "", body.razorpay_signature or ""
            ):
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="The payment could not be verified.")
            end = None
            try:
                current_end = payments.razorpay_get_subscription(doc["provider_sub_id"]).get("current_end")
                end = datetime.fromtimestamp(current_end, tz=timezone.utc) if current_end else None
            except Exception:  # noqa: BLE001 - the webhook sets it too
                logger.warning("Razorpay subscription read failed", exc_info=True)
            self._activate(user_id, "razorpay", doc["provider_sub_id"], end or _now() + timedelta(days=PERIOD_DAYS[_period(doc)]))
        elif doc.get("provider") == "stripe":
            sid = body.stripe_session_id or doc.get("stripe_session_id") or ""
            session = payments.stripe_get_session(sid)
            if session.get("client_reference_id") != user_id or session.get("status") != "complete":
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="The payment is not complete.")
            sub = session.get("subscription") or {}
            end = sub.get("current_period_end") if isinstance(sub, dict) else None
            self._activate(user_id, "stripe", sub["id"] if isinstance(sub, dict) else sub,
                           datetime.fromtimestamp(end, tz=timezone.utc) if end else _now() + timedelta(days=PERIOD_DAYS[_period(doc)]))
        else:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No payment was started.")
        return self.view(self.repo.get(user_id))

    def _activate(self, user_id: str, provider: str, provider_sub_id: str, period_end: datetime) -> None:
        self.repo.update(
            user_id,
            {"status": "active", "provider": provider, "provider_sub_id": provider_sub_id, "current_period_end": period_end,
             "cancel_at_period_end": False, "activated_at": _now()},
            unset=["grace_until", "paused_until"],
        )

    # webhooks
    def on_razorpay(self, event: dict) -> None:
        kind = event.get("event") or ""
        ent = ((event.get("payload") or {}).get("subscription") or {}).get("entity") or {}
        doc = self.repo.by_provider_id("razorpay", ent.get("id") or "")
        if not doc:
            return
        uid = doc["user_id"]
        end = datetime.fromtimestamp(ent["current_end"], tz=timezone.utc) if ent.get("current_end") else None
        if kind in ("subscription.activated", "subscription.charged", "subscription.resumed"):
            fields = {"current_period_end": end} if end else {}
            if doc.get("status") in ("pending_payment", "past_due", "draft", "expired"):
                fields["status"] = "active"
            plan = (ent.get("notes") or {}).get("plan")
            if ent.get("plan_id") and plan not in PLAN_IDS:
                plan = next((p for p in PLAN_IDS if ent["plan_id"] in {payments.razorpay_plan_id(p, per) for per in PERIODS}), None)
            if plan in PLAN_IDS:
                fields["plan"] = plan
            self.repo.update(uid, fields, unset=["grace_until"])
        elif kind in ("subscription.pending", "subscription.halted"):
            self.repo.update(uid, {"status": "past_due", "grace_until": _now() + timedelta(days=GRACE_DAYS)})
        elif kind in ("subscription.cancelled", "subscription.completed"):
            self.repo.update(uid, {"status": "expired"})

    def on_stripe(self, event: dict) -> None:
        kind = event.get("type") or ""
        obj = (event.get("data") or {}).get("object") or {}
        if kind == "checkout.session.completed":
            uid = obj.get("client_reference_id")
            if uid and obj.get("subscription"):
                doc = self.repo.get(uid) or {}
                self._activate(uid, "stripe", obj["subscription"], _now() + timedelta(days=PERIOD_DAYS[_period(doc)]))
            return
        sub_id = obj.get("subscription") if kind.startswith("invoice.") else obj.get("id")
        doc = self.repo.by_provider_id("stripe", sub_id or "")
        if not doc:
            return
        uid = doc["user_id"]
        if kind == "invoice.paid":
            line = ((obj.get("lines") or {}).get("data") or [{}])[0]
            end = (line.get("period") or {}).get("end")
            fields: dict[str, Any] = {"current_period_end": datetime.fromtimestamp(end, tz=timezone.utc)} if end else {}
            if doc.get("status") in ("past_due", "pending_payment", "expired"):
                fields["status"] = "active"
            self.repo.update(uid, fields, unset=["grace_until"])
        elif kind == "invoice.payment_failed":
            self.repo.update(uid, {"status": "past_due", "grace_until": _now() + timedelta(days=GRACE_DAYS)})
        elif kind == "customer.subscription.updated":
            fields = {"cancel_at_period_end": bool(obj.get("cancel_at_period_end"))}
            if obj.get("current_period_end"):
                fields["current_period_end"] = datetime.fromtimestamp(obj["current_period_end"], tz=timezone.utc)
            self.repo.update(uid, fields)
        elif kind == "customer.subscription.deleted":
            self.repo.update(uid, {"status": "expired"})

    # changes to a paid schedule
    def pause(self, user_id: str, days: Optional[int]) -> dict:
        doc = self._must(user_id)
        if doc.get("status") not in ("active", "paused"):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Only a running schedule can be paused.")
        fields: dict[str, Any] = {"status": "paused"}
        unset = []
        if days:
            fields["paused_until"] = _now() + timedelta(days=days)
        else:
            unset.append("paused_until")
        return self.view(self.repo.update(user_id, fields, unset=unset))

    def resume(self, user_id: str) -> dict:
        doc = self._must(user_id)
        if doc.get("status") != "paused":
            return self.view(doc)
        return self.view(self.repo.update(user_id, {"status": "active"}, unset=["paused_until"]))

    def cancel(self, user_id: str) -> dict:
        doc = self._must(user_id)
        if doc.get("status") not in ("active", "paused", "past_due"):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Nothing to cancel.")
        sub_id = doc.get("provider_sub_id") or ""
        if doc.get("provider") == "razorpay":
            payments.razorpay_cancel(sub_id, at_cycle_end=True)
        elif doc.get("provider") == "stripe":
            payments.stripe_cancel(sub_id, at_period_end=True)
        return self.view(self.repo.update(user_id, {"cancel_at_period_end": True}))

    def change_plan(self, user_id: str, form: ScheduleIn) -> dict:
        doc = self._must(user_id)
        if doc.get("status") not in ("active", "paused"):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Only a running schedule changes plan.")
        if form.region != doc.get("region"):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="The region of a paid plan cannot change.")
        if form.period != _period(doc):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=PERIOD_CHANGE)
        if form.plan == doc["plan"]:
            return self.save(user_id, form)
        upgrade = PLAN_IDS.index(form.plan) > PLAN_IDS.index(doc["plan"])
        sub_id = doc.get("provider_sub_id") or ""
        if doc.get("provider") == "razorpay":
            payments.razorpay_change_plan(sub_id, form.plan, now=upgrade, period=form.period)
        elif doc.get("provider") == "stripe":
            payments.stripe_change_plan(sub_id, form.plan, form.region, now=upgrade, period=form.period)
        return self.view(self.repo.save_form(user_id, form.model_dump()))

    def request_test(self, user_id: str) -> dict:
        doc = self._must(user_id)
        if doc.get("status") not in ("active", "paused", "past_due"):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="A sample is sent once the plan is paid.")
        last = _aware(doc.get("test_requested_at"))
        if last and _now() - last < timedelta(minutes=30):
            raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="A sample is on its way; one every half hour.")
        return self.view(self.repo.update(user_id, {"test_requested_at": _now()}))

    def deliveries(self, user_id: str) -> list[dict]:
        return [
            {
                "id": str(d["_id"]), "slot_date": d.get("slot_date", ""), "slot_time": d.get("slot_time", ""),
                "channel": d.get("channel", "whatsapp"), "status": d.get("status", "queued"),
                "headlines": d.get("headlines") or [], "error": d.get("error"), "test": bool(d.get("test")),
                "created_at": d.get("created_at"),
            }
            for d in self.repo.recent_deliveries(user_id)
        ]

    # WhatsApp webhooks
    def on_whatsapp_status(self, message_id: str, state: str, error: Optional[str]) -> None:
        if state not in ("sent", "delivered", "read", "failed"):
            return
        fields: dict[str, Any] = {"status": state}
        if error:
            fields["error"] = error
        self.repo.set_delivery_by_message(message_id, fields)

    def pause_by_number(self, wa_number: str) -> None:
        """Someone wrote "रोकें" on WhatsApp: their schedule pauses until they resume it."""
        from backend.services.whatsapp_service import to_wa_number

        for doc in self.repo.sendable():
            if doc.get("whatsapp") and to_wa_number(doc["whatsapp"]) == wa_number and doc.get("status") == "active":
                self.repo.update(doc["user_id"], {"status": "paused"}, unset=["paused_until"])
