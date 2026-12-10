"""The Scheduler: plan rules, prices, what is due, which stories, payments and webhooks, and the worker's choices."""
from __future__ import annotations

import hashlib
import hmac
import json
import time
from datetime import datetime, timedelta, timezone

import mongomock
import pytest
from fastapi import HTTPException
from pydantic import ValidationError

from backend.repositories.scheduler_repo import SchedulerRepository, ensure_scheduler_indexes
from backend.schemas.scheduler import ConfirmIn, ScheduleIn
from backend.services import payments, whatsapp_service
from backend.services.scheduler_plans import ALLOWED_TIMES, PLAN_IDS, REGIONS, catalogue, money
from backend.services.scheduler_service import IST, SchedulerService, due_slots, next_delivery, pick_stories, slot_at


def form(plan="ek", **kw):
    base = {
        "plan": plan, "region": "in", "channels": ["whatsapp"], "whatsapp": "9826041721", "wa_opt_in": True,
        "choices": [{"source": "party", "level": "national"}] * {"ek": 1, "do": 2, "sampoorn": 0}[plan],
        "times": ["08:00"],
    }
    base.update(kw)
    return ScheduleIn(**base)


@pytest.fixture()
def svc():
    database = mongomock.MongoClient().db
    ensure_scheduler_indexes(database)
    return SchedulerService(SchedulerRepository(database))


@pytest.fixture()
def dev_payments(monkeypatch):
    monkeypatch.setenv("SCHEDULER_DEV_PAYMENTS", "1")
    monkeypatch.setattr(payments.settings, "app_env", "development", raising=False)
    for k in ("RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "STRIPE_SECRET_KEY"):
        monkeypatch.delenv(k, raising=False)


# ── the plans ──────────────────────────────────────────────────────────────
def test_ek_and_do_send_to_one_channel_once_a_day():
    with pytest.raises(ValidationError):
        form("ek", channels=["whatsapp", "email"], email="a@example.com")
    with pytest.raises(ValidationError):
        form("do", times=["08:00", "18:00"])
    with pytest.raises(ValidationError):
        form("do", choices=[{"source": "party"}])  # Do asks for two
    f = form("ek", extras={"slide": True, "caption": True, "hashtags": True})
    assert f.extras.caption is f.extras.hashtags is False and f.extras.slide  # Ek: the slide, no caption


def test_sampoorn_sends_both_twice_with_filters_not_choices():
    f = form("sampoorn", channels=["whatsapp", "email"], email="a@example.com", times=["18:00", "07:00"],
             choices=[{"source": "party"}], extras={"slide": True, "caption": True, "hashtags": True})
    assert f.choices == [] and f.filters is not None
    assert f.times == ["07:00", "18:00"]
    assert f.extras.slide and f.extras.caption


def test_whatsapp_needs_a_number_and_permission():
    with pytest.raises(ValidationError):
        form("ek", wa_opt_in=False)
    with pytest.raises(ValidationError):
        form("ek", whatsapp="12345")
    assert form("ek", whatsapp="+447700900123").whatsapp == "+447700900123"
    with pytest.raises(ValidationError):
        form("ek", channels=["email"])  # no address
    with pytest.raises(ValidationError):
        form("ek", times=["08:15"])  # half hours only


def test_a_state_choice_names_its_state():
    with pytest.raises(ValidationError):
        form("ek", choices=[{"source": "opposition", "opposition": "samajwadi", "level": "state"}])
    form("ek", choices=[{"source": "opposition", "opposition": "samajwadi", "level": "state", "state": "Madhya Pradesh"}])


def test_prices_by_region():
    assert money("in", "ek") == {"currency": "INR", "amount": 14900, "period": "month", "regular": None, "label": "₹149",
                                 "regular_label": None, "monthly_label": None}
    assert money("in", "sampoorn")["label"] == "₹599"
    assert money("us", "do")["label"] == "$11.99" and money("us", "do")["regular_label"] is None
    assert money("ae", "sampoorn")["label"] == "AED 69.99"
    cat = catalogue()
    assert set(cat["regions"]) == {"in", "us", "uk", "au", "ca", "eu", "ae", "sg", "world"}
    assert cat["periods"] == ["week", "month", "year"]
    assert cat["regions"]["uk"]["do"]["year"]["label"] == "£99.99"
    assert cat["times"][0] == "06:00" and cat["times"][-1] == "22:00" and "08:30" in ALLOWED_TIMES


# ── what is due ────────────────────────────────────────────────────────────
def ist(day, hh, mm=0):
    return datetime(2026, 12, day, hh, mm, tzinfo=IST).astimezone(timezone.utc)


def test_a_slot_is_due_from_its_time_for_ninety_minutes_once():
    doc = {"status": "active", "times": ["08:00"], "current_period_end": ist(30, 0)}
    never = lambda d, t: False  # noqa: E731
    assert due_slots(doc, ist(10, 7, 59), never) == []
    assert due_slots(doc, ist(10, 8, 10), never) == [("2026-12-10", "08:00")]
    assert due_slots(doc, ist(10, 9, 31), never) == []
    assert due_slots(doc, ist(10, 8, 10), lambda d, t: True) == []


def test_paused_ended_and_overdue_schedules():
    never = lambda d, t: False  # noqa: E731
    now = ist(10, 8, 5)
    assert due_slots({"status": "paused", "times": ["08:00"]}, now, never) == []
    assert due_slots({"status": "active", "times": ["08:00"], "cancel_at_period_end": True, "current_period_end": ist(9, 0)}, now, never) == []
    assert due_slots({"status": "past_due", "times": ["08:00"], "grace_until": ist(12, 0)}, now, never)
    assert due_slots({"status": "past_due", "times": ["08:00"], "grace_until": ist(10, 0)}, now, never) == []


def test_a_slot_late_at_night_is_still_caught_after_midnight():
    doc = {"status": "active", "times": ["22:00"]}
    assert due_slots(doc, ist(11, 0, 15) - timedelta(minutes=60), lambda d, t: False) == [("2026-12-10", "22:00")]


def test_next_delivery():
    doc = {"status": "active", "times": ["08:00", "18:00"]}
    assert next_delivery(doc, ist(10, 9)) == slot_at(datetime(2026, 12, 10).date(), "18:00")
    assert next_delivery(doc, ist(10, 19)) == slot_at(datetime(2026, 12, 11).date(), "08:00")
    assert next_delivery({**doc, "status": "paused"}, ist(10, 9)) is None
    assert next_delivery({**doc, "status": "paused", "paused_until": ist(13, 0)}, ist(10, 9)) == ist(13, 8)


# ── which stories ──────────────────────────────────────────────────────────
def story(i, tenant="bjp", scope="national", region=None, hours=1, headline=None, now=None):
    return {"id": f"s{i}", "tenant_slug": tenant, "scope": scope, "region": region, "headline": headline or f"ख़बर {i}",
            "summary": "", "published_at": (now or ist(10, 8)) - timedelta(hours=hours)}


def test_do_takes_one_story_per_choice_newest_first():
    now = ist(10, 8)
    doc = form("do", choices=[{"source": "party", "level": "national"},
                              {"source": "opposition", "opposition": "samajwadi", "level": "state", "state": "Madhya Pradesh"}]).model_dump()
    stories = [story(1, hours=5), story(2, hours=1), story(3, "samajwadi", "state", "Uttar Pradesh"),
               story(4, "samajwadi", "state", "Madhya Pradesh", hours=3), story(5, "congress")]
    picked = pick_stories(doc, stories, set(), now)
    assert [(s["id"], fb) for s, fb in picked] == [("s2", False), ("s4", False)]
    # Sent before: the next newest; nothing that matches: the party's newest national story instead.
    assert [s["id"] for s, _ in pick_stories(doc, stories, {"s2", "s4"}, now)][0] == "s1"
    _, fb = pick_stories(doc, [story(1), story(6, "samajwadi")], set(), now)[1]
    assert fb is True


def test_an_issue_choice_matches_its_words():
    doc = form("ek", choices=[{"source": "opposition", "issue": "jobs-prices"}]).model_dump()
    stories = [story(1, "congress", headline="राहुल गांधी का दौरा"), story(2, "congress", hours=4, headline="महंगाई पर सरकार चुप")]
    assert pick_stories(doc, stories, set(), ist(10, 8))[0][0]["id"] == "s2"


def test_sampoorn_sends_every_fresh_story_that_passes_its_filters():
    doc = form("sampoorn", filters={"parties": ["bjp", "samajwadi"], "levels": ["national"]}).model_dump()
    stories = [story(1), story(2, "congress"), story(3, "samajwadi"), story(4, "samajwadi", "state", "Uttar Pradesh"), story(5, hours=40)]
    assert [s["id"] for s, _ in pick_stories(doc, stories, set(), ist(10, 8))] == ["s1", "s3"]
    many = [story(i, hours=i / 10) for i in range(30)]
    assert len(pick_stories(doc, many, set(), ist(10, 8))) == 12



def test_week_month_and_year_prices():
    week, month, year = (money("in", "do", per) for per in ("week", "month", "year"))
    assert (week["label"], month["label"], year["label"]) == ("₹149", "₹299", "₹2,990")
    assert year["monthly_label"] == "₹249" and month["monthly_label"] is None
    assert money("us", "ek", "year")["monthly_label"] == "$5.83"
    for region in REGIONS:
        for plan in PLAN_IDS:
            w, m, y = (money(region, plan, per)["amount"] for per in ("week", "month", "year"))
            assert w * 52 / 12 > m * 1.6, (region, plan)  # four and a bit weeks cost well over a month
            assert y == m * 10 + (0 if region == "in" else 9), (region, plan)  # a year is ten months (x.99 ends)



def test_every_plan_sends_the_slide_and_do_the_captions():
    two = [{"source": "party"}, {"source": "opposition"}]
    do = form("do", choices=two, extras={"slide": True, "caption": True, "hashtags": True})
    assert (do.extras.caption, do.extras.hashtags, do.extras.slide) == (True, True, True)
    ek = form("ek", extras={"slide": True, "caption": True, "hashtags": True})
    assert (ek.extras.caption, ek.extras.hashtags, ek.extras.slide) == (False, False, True)

def test_period_is_saved_charged_and_kept(svc, dev_payments, monkeypatch):
    out = svc.save("u1", form("ek", period="year"))
    assert out["period"] == "year" and out["price"]["label"] == "₹1,490"
    pay = svc.checkout("u1", None, "x")
    assert pay["amount"] == 149000 and pay["description"].endswith("year")
    end = svc.get("u1")["current_period_end"]
    end = end if end.tzinfo else end.replace(tzinfo=timezone.utc)
    assert end - datetime.now(timezone.utc) > timedelta(days=360)
    with pytest.raises(HTTPException) as e:
        svc.save("u1", form("ek", period="week"))  # a paid schedule keeps its period
    assert e.value.status_code == 409
    with pytest.raises(HTTPException):
        svc.change_plan("u1", form("do", period="month", choices=[{"source": "party"}, {"source": "opposition"}]))


def test_each_period_has_its_own_gateway_plan(monkeypatch):
    monkeypatch.setenv("RAZORPAY_PLAN_EK", "plan_ek_old_monthly")
    monkeypatch.setenv("RAZORPAY_PLAN_EK_WEEK", "plan_ek_week")
    assert payments.razorpay_plan_id("ek", "week") == "plan_ek_week"
    assert payments.razorpay_plan_id("ek", "month") == "plan_ek_old_monthly"  # the old name still works
    assert payments.razorpay_plan_id("ek", "year") == ""  # never falls back to the monthly plan
    monkeypatch.setenv("STRIPE_PRICE_DO_UK_YEAR", "price_do_uk_year")
    assert payments.stripe_price_id("do", "uk", "year") == "price_do_uk_year"
    assert payments.stripe_price_id("do", "uk", "week") == ""

# ── the API's side ─────────────────────────────────────────────────────────
def test_draft_pay_pause_resume_cancel(svc, dev_payments):
    out = svc.save("u1", form("do", choices=[{"source": "party"}, {"source": "opposition"}]))
    assert out["status"] == "draft" and out["price"]["label"] == "₹299"
    pay = svc.checkout("u1", None, "https://rssgpt.in")
    assert pay["provider"] == "dev" and pay["amount"] == 29900
    me = svc.get("u1")
    assert me["status"] == "active" and me["next_delivery_at"] is not None
    with pytest.raises(HTTPException):
        svc.checkout("u1", None, "https://rssgpt.in")  # already paid
    with pytest.raises(HTTPException):
        svc.save("u1", form("ek"))  # plan changes go through change_plan
    assert svc.pause("u1", 3)["status"] == "paused"
    assert svc.resume("u1")["status"] == "active"
    assert svc.cancel("u1")["cancel_at_period_end"] is True
    assert svc.change_plan("u1", form("sampoorn", times=["07:00", "19:00"]))["plan"] == "sampoorn"


def test_a_pause_ends_by_itself(svc, dev_payments):
    svc.save("u1", form("ek"))
    svc.checkout("u1", None, "x")
    svc.repo.update("u1", {"status": "paused", "paused_until": datetime.now(timezone.utc) - timedelta(minutes=1)})
    assert svc.get("u1")["status"] == "active"


def test_a_sample_once_every_half_hour(svc, dev_payments):
    svc.save("u1", form("ek"))
    with pytest.raises(HTTPException):
        svc.request_test("u1")  # not paid yet
    svc.checkout("u1", None, "x")
    assert svc.request_test("u1")["test_requested_at"] is not None
    with pytest.raises(HTTPException) as e:
        svc.request_test("u1")
    assert e.value.status_code == 429


def test_no_gateway_and_no_dev_payments_is_a_503(svc, monkeypatch):
    monkeypatch.delenv("SCHEDULER_DEV_PAYMENTS", raising=False)
    monkeypatch.delenv("RAZORPAY_KEY_ID", raising=False)
    svc.save("u1", form("ek"))
    with pytest.raises(HTTPException) as e:
        svc.checkout("u1", None, "x")
    assert e.value.status_code == 503


def test_photo_must_be_a_small_image(svc):
    with pytest.raises(HTTPException):
        svc.save_photo("u1", "data:text/html;base64,PGI+")
    svc.save_photo("u1", "data:image/png;base64,iVBORw0KGgo=")
    assert svc.repo.photo("u1").startswith("data:image/png")


# ── payments ───────────────────────────────────────────────────────────────
def test_razorpay_checkout_and_signature(svc, monkeypatch):
    monkeypatch.setenv("RAZORPAY_KEY_ID", "rzp_test_x")
    monkeypatch.setenv("RAZORPAY_KEY_SECRET", "secret")
    monkeypatch.setenv("RAZORPAY_PLAN_EK", "plan_ek")
    monkeypatch.setattr(payments, "razorpay_create_subscription", lambda plan, uid, period="month": {"id": "sub_1"})
    monkeypatch.setattr(payments, "razorpay_get_subscription", lambda sid: {"current_end": int(time.time()) + 86400 * 30})
    svc.save("u1", form("ek"))
    out = svc.checkout("u1", None, "x")
    assert out == {**out, "provider": "razorpay", "key_id": "rzp_test_x", "subscription_id": "sub_1"}
    with pytest.raises(HTTPException):
        svc.confirm("u1", ConfirmIn(razorpay_payment_id="pay_1", razorpay_subscription_id="sub_1", razorpay_signature="bad"))
    good = hmac.new(b"secret", b"pay_1|sub_1", hashlib.sha256).hexdigest()
    assert svc.confirm("u1", ConfirmIn(razorpay_payment_id="pay_1", razorpay_subscription_id="sub_1", razorpay_signature=good))["status"] == "active"


def test_razorpay_webhooks_move_the_state(svc, monkeypatch, dev_payments):
    svc.save("u1", form("ek"))
    svc.repo.update("u1", {"status": "active", "provider": "razorpay", "provider_sub_id": "sub_9"})
    ev = lambda kind: {"event": kind, "payload": {"subscription": {"entity": {"id": "sub_9", "current_end": int(time.time()) + 999}}}}  # noqa: E731
    svc.on_razorpay(ev("subscription.halted"))
    doc = svc.repo.get("u1")
    assert doc["status"] == "past_due" and doc["grace_until"]
    svc.on_razorpay(ev("subscription.charged"))
    assert svc.repo.get("u1")["status"] == "active" and "grace_until" not in svc.repo.get("u1")
    svc.on_razorpay(ev("subscription.cancelled"))
    assert svc.repo.get("u1")["status"] == "expired"


def test_webhook_signatures(monkeypatch):
    monkeypatch.setenv("RAZORPAY_WEBHOOK_SECRET", "w")
    body = b'{"event":"x"}'
    assert payments.razorpay_webhook_is_genuine(body, hmac.new(b"w", body, hashlib.sha256).hexdigest())
    assert not payments.razorpay_webhook_is_genuine(body, "nope")
    monkeypatch.setenv("STRIPE_WEBHOOK_SECRET", "whsec")
    t = str(int(time.time()))
    sig = hmac.new(b"whsec", t.encode() + b"." + body, hashlib.sha256).hexdigest()
    assert payments.stripe_webhook_is_genuine(body, f"t={t},v1={sig}")
    assert not payments.stripe_webhook_is_genuine(body, f"t={int(t) - 3600},v1={sig}")  # too old
    monkeypatch.setenv("WHATSAPP_APP_SECRET", "app")
    assert whatsapp_service.webhook_is_genuine(body, "sha256=" + hmac.new(b"app", body, hashlib.sha256).hexdigest())


def test_a_webhook_event_is_handled_once(svc):
    assert svc.repo.first_time_event("stripe", "evt_1") is True
    assert svc.repo.first_time_event("stripe", "evt_1") is False


def test_stripe_events(svc):
    svc.save("u2", form("ek", region="us"))
    svc.on_stripe({"type": "checkout.session.completed", "data": {"object": {"client_reference_id": "u2", "subscription": "sub_s"}}})
    assert svc.repo.get("u2")["status"] == "active"
    svc.on_stripe({"type": "invoice.payment_failed", "data": {"object": {"subscription": "sub_s"}}})
    assert svc.repo.get("u2")["status"] == "past_due"
    svc.on_stripe({"type": "customer.subscription.deleted", "data": {"object": {"id": "sub_s"}}})
    assert svc.repo.get("u2")["status"] == "expired"


# ── WhatsApp ───────────────────────────────────────────────────────────────
def test_whatsapp_text_and_numbers():
    assert whatsapp_service.to_wa_number("98260 41721") == "919826041721"
    assert whatsapp_service.to_wa_number("+44 7700 900123") == "447700900123"
    assert whatsapp_service.template_text("पहली पंक्ति\n\n#टैग    #दो") == "पहली पंक्ति · #टैग   #दो"
    payload = {"entry": [{"changes": [{"value": {
        "statuses": [{"id": "wamid.1", "status": "failed", "errors": [{"title": "Re-engagement message"}]}],
        "messages": [{"from": "919826041721", "text": {"body": "रोकें"}}],
    }}]}]}
    assert whatsapp_service.statuses(payload) == [{"id": "wamid.1", "status": "failed", "error": "Re-engagement message"}]
    assert whatsapp_service.stop_requests(payload) == ["919826041721"]


def test_writing_stop_pauses_the_schedule(svc, dev_payments):
    svc.save("u1", form("ek"))
    svc.checkout("u1", None, "x")
    svc.pause_by_number("919826041721")
    assert svc.repo.get("u1")["status"] == "paused"


# ── the worker ─────────────────────────────────────────────────────────────
def test_the_worker_collects_due_slots_and_samples(svc, dev_payments, monkeypatch):
    from backend.scripts import run_scheduler

    svc.save("u1", form("ek", times=["08:00"]))
    svc.checkout("u1", None, "x")
    now = ist(10, 8, 20)
    stories = [story(1, now=now)]
    jobs = run_scheduler.collect(svc, stories, now)
    assert [(j.slot_date, j.slot_time, j.test, [s["id"] for s, _ in j.picked]) for j in jobs] == [("2026-12-10", "08:00", False, ["s1"])]
    # Sent: the slot is not collected again; a sample asked for is.
    for j in jobs:
        run_scheduler.deliver(j, svc.repo, dry_run=False)  # no images drawn here: recorded as skipped
    assert run_scheduler.collect(svc, stories, now) == []
    svc.repo.update("u1", {"test_requested_at": now - timedelta(minutes=1)})
    assert [j.test for j in run_scheduler.collect(svc, stories, now)] == [True]


def test_the_mail_lists_every_image(tmp_path):
    from backend.scripts import run_scheduler

    img = tmp_path / "a-card.jpg"
    img.write_bytes(b"\xff\xd8\xff")
    job = run_scheduler.Job({"email": "a@example.com"}, "2026-12-10", "08:00", [(story(1), False)], images=[(img, "ख़बर 1", story(1))])
    msg = run_scheduler.build_mail(job)
    assert "आज की 1 ख़बर" in msg["Subject"]
    assert [p.get_filename() for p in msg.iter_attachments()] == ["a-card.jpg"]
    assert json.dumps(str(msg.get_body(("plain",)).get_content()), ensure_ascii=False).count("ख़बर 1") == 1


# ── the routes ─────────────────────────────────────────────────────────────
def test_routes(svc, dev_payments, monkeypatch):
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    from backend.api.v1 import scheduler as routes
    from backend.core.dependencies import get_current_user_id

    app = FastAPI()
    app.include_router(routes.router, prefix="/api/v1")
    app.dependency_overrides[get_current_user_id] = lambda: "u1"
    monkeypatch.setattr(routes, "_service", svc)
    monkeypatch.setattr(routes, "_not_guest", lambda uid: {"email": "a@example.com"})
    client = TestClient(app)
    assert client.get("/api/v1/scheduler/plans").json()["regions"]["in"]["ek"]["month"]["label"] == "₹149"
    from backend.services import scheduler_service as ss

    monkeypatch.delenv("SCHEDULER_OPEN", raising=False)
    monkeypatch.setattr(ss, "is_admin", lambda u: False)
    assert client.get("/api/v1/scheduler/me").status_code == 403  # not an admin: closed for now
    monkeypatch.setenv("SCHEDULER_OPEN", "1")
    assert client.get("/api/v1/scheduler/me").json() == {"schedule": None}
    body = form("ek").model_dump()
    assert client.put("/api/v1/scheduler/me", json=body).json()["schedule"]["status"] == "draft"
    assert client.put("/api/v1/scheduler/me", json={**body, "channels": ["whatsapp", "email"]}).status_code == 422
    assert client.post("/api/v1/scheduler/me/checkout").json()["provider"] == "dev"
    assert client.post("/api/v1/scheduler/me/pause", json={"days": 3}).json()["schedule"]["status"] == "paused"
    assert client.get("/api/v1/scheduler/me/deliveries").json() == {"deliveries": []}
    assert client.post("/api/v1/scheduler/webhooks/razorpay", content=b"{}", headers={"X-Razorpay-Signature": "x"}).status_code == 400
    monkeypatch.setenv("WHATSAPP_VERIFY_TOKEN", "tok")
    r = client.get("/api/v1/scheduler/webhooks/whatsapp", params={"hub.mode": "subscribe", "hub.verify_token": "tok", "hub.challenge": "42"})
    assert r.text == "42"


# ── admins only, for now ───────────────────────────────────────────────────
def test_only_admins_see_the_scheduler_until_it_opens(monkeypatch):
    from backend.services import analytics_service, scheduler_service as ss

    monkeypatch.delenv("SCHEDULER_OPEN", raising=False)
    monkeypatch.setattr(analytics_service, "role_of", lambda u: "admin" if u.get("email") == "boss@x.in" else "user")
    assert ss.scheduler_open({"_id": "1", "email": "boss@x.in"})
    assert not ss.scheduler_open({"_id": "2", "email": "someone@x.in"})
    assert not ss.scheduler_open({"_id": "3", "email": "boss@x.in", "is_guest": True})
    monkeypatch.setenv("SCHEDULER_OPEN", "1")
    assert ss.scheduler_open({"_id": "2", "email": "someone@x.in"})
    assert not ss.scheduler_open({"_id": "3", "is_guest": True})


def test_an_admins_schedule_starts_on_pay_with_no_payment(svc, monkeypatch):
    for k in ("RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "STRIPE_SECRET_KEY", "SCHEDULER_DEV_PAYMENTS"):
        monkeypatch.delenv(k, raising=False)
    svc.save("u1", form("ek"))
    pay = svc.checkout("u1", None, "x", admin=True)
    assert pay["provider"] == "admin" and pay["amount"] == 14900
    doc = svc.get("u1")
    assert doc["status"] == "active"
    with pytest.raises(HTTPException) as e:  # no payment set up: anyone else is turned away
        svc.save("u2", form("ek"))
        svc.checkout("u2", None, "x")
    assert e.value.status_code == 503
