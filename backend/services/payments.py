"""
Payment for the Scheduler, by the week, the month or the year: Razorpay in India (UPI AutoPay, cards, netbanking), Stripe elsewhere
(cards, Apple Pay, Google Pay). Both are called over their REST APIs; no SDK is needed.

Environment (backend/.env):

    RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET      the API keys
    RAZORPAY_WEBHOOK_SECRET                   the secret set on the dashboard's webhook
    RAZORPAY_PLAN_<PLAN>_<PERIOD>             a plan made on Razorpay per plan and period (amount = the charged
                                              price), e.g. RAZORPAY_PLAN_EK_WEEK, RAZORPAY_PLAN_DO_YEAR;
                                              RAZORPAY_PLAN_<PLAN> alone is read as the monthly one

    STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET
    STRIPE_PRICE_<PLAN>_<REGION>_<PERIOD>     a recurring price per plan, region and period, e.g.
                                              STRIPE_PRICE_EK_US_WEEK, STRIPE_PRICE_SAMPOORN_EU_YEAR (regions as in
                                              scheduler_plans.REGIONS); STRIPE_PRICE_<PLAN>_<REGION> alone is monthly

    SCHEDULER_DEV_PAYMENTS=1                  development only: no gateway, a plan starts at once

What is charged is the gateway's plan or price; scheduler_plans only says what the page shows.
"""
from __future__ import annotations

import hashlib
import hmac
import os
import time
from typing import Any

import httpx

from backend.core.config import settings

RAZORPAY_API = "https://api.razorpay.com/v1"
STRIPE_API = "https://api.stripe.com/v1"
_TIMEOUT = 20


class PaymentUnavailable(Exception):
    """The gateway this region needs is not set up (its keys or plan are missing)."""


def _env(name: str) -> str:
    return (os.getenv(name) or "").strip()


def dev_payments_allowed() -> bool:
    local = settings.app_env in {"development", "dev", "local", "test", "testing"}
    return local and _env("SCHEDULER_DEV_PAYMENTS") == "1"


def razorpay_plan_id(plan: str, period: str = "month") -> str:
    own = _env(f"RAZORPAY_PLAN_{plan.upper()}_{period.upper()}")
    return own or (_env(f"RAZORPAY_PLAN_{plan.upper()}") if period == "month" else "")


def stripe_price_id(plan: str, region: str, period: str = "month") -> str:
    own = _env(f"STRIPE_PRICE_{plan.upper()}_{region.upper()}_{period.upper()}")
    return own or (_env(f"STRIPE_PRICE_{plan.upper()}_{region.upper()}") if period == "month" else "")


def provider_for(region: str, plan: str, period: str = "month") -> str:
    """'razorpay' for India, 'stripe' elsewhere, 'dev' when neither is set up and development allows it."""
    if region == "in" and _env("RAZORPAY_KEY_ID") and _env("RAZORPAY_KEY_SECRET") and razorpay_plan_id(plan, period):
        return "razorpay"
    if region != "in" and _env("STRIPE_SECRET_KEY") and stripe_price_id(plan, region, period):
        return "stripe"
    if dev_payments_allowed():
        return "dev"
    raise PaymentUnavailable(f"No payment gateway is set up for plan {plan} ({period}) in region {region}.")


def _hmac_hex(secret: str, message: bytes) -> str:
    return hmac.new(secret.encode(), message, hashlib.sha256).hexdigest()


# ── Razorpay ───────────────────────────────────────────────────────────────
def _rzp(method: str, path: str, **kw: Any) -> dict:
    r = httpx.request(method, RAZORPAY_API + path, auth=(_env("RAZORPAY_KEY_ID"), _env("RAZORPAY_KEY_SECRET")), timeout=_TIMEOUT, **kw)
    r.raise_for_status()
    return r.json()


def razorpay_key_id() -> str:
    return _env("RAZORPAY_KEY_ID")


# How many charges a subscription is made for: about ten years of its period (cancelled long before, or renewed).
RAZORPAY_TOTAL_COUNT = {"week": 520, "month": 120, "year": 10}


def razorpay_create_subscription(plan: str, user_id: str, period: str = "month") -> dict:
    """A subscription the page's checkout then authorises (UPI AutoPay mandate or card e-mandate)."""
    return _rzp("POST", "/subscriptions", json={
        "plan_id": razorpay_plan_id(plan, period),
        "total_count": RAZORPAY_TOTAL_COUNT[period],
        "quantity": 1,
        "customer_notify": 1,
        "notes": {"user_id": user_id, "plan": plan, "period": period, "product": "rssgpt-scheduler"},
    })


def razorpay_payment_is_genuine(payment_id: str, subscription_id: str, signature: str) -> bool:
    """Razorpay signs `payment_id|subscription_id` with the key secret."""
    secret = _env("RAZORPAY_KEY_SECRET")
    if not (secret and payment_id and subscription_id and signature):
        return False
    return hmac.compare_digest(_hmac_hex(secret, f"{payment_id}|{subscription_id}".encode()), signature)


def razorpay_webhook_is_genuine(body: bytes, signature: str) -> bool:
    secret = _env("RAZORPAY_WEBHOOK_SECRET")
    return bool(secret and signature) and hmac.compare_digest(_hmac_hex(secret, body), signature)


def razorpay_get_subscription(sub_id: str) -> dict:
    return _rzp("GET", f"/subscriptions/{sub_id}")


def razorpay_cancel(sub_id: str, at_cycle_end: bool = True) -> dict:
    return _rzp("POST", f"/subscriptions/{sub_id}/cancel", json={"cancel_at_cycle_end": 1 if at_cycle_end else 0})


def razorpay_change_plan(sub_id: str, plan: str, now: bool, period: str = "month") -> dict:
    """Upgrade at once (Razorpay charges the difference), downgrade from the next period. Same period only."""
    return _rzp("PATCH", f"/subscriptions/{sub_id}", json={
        "plan_id": razorpay_plan_id(plan, period),
        "schedule_change_at": "now" if now else "cycle_end",
        "customer_notify": 1,
    })


# ── Stripe ─────────────────────────────────────────────────────────────────
def _stripe(method: str, path: str, data: dict | None = None, params: dict | None = None) -> dict:
    r = httpx.request(
        method, STRIPE_API + path, auth=(_env("STRIPE_SECRET_KEY"), ""), data=data, params=params, timeout=_TIMEOUT
    )
    r.raise_for_status()
    return r.json()


def stripe_create_checkout(
    plan: str, region: str, user_id: str, email: str | None, success_url: str, cancel_url: str, period: str = "month"
) -> dict:
    data = {
        "mode": "subscription",
        "line_items[0][price]": stripe_price_id(plan, region, period),
        "line_items[0][quantity]": "1",
        "success_url": success_url,
        "cancel_url": cancel_url,
        "client_reference_id": user_id,
        "metadata[user_id]": user_id,
        "metadata[plan]": plan,
        "subscription_data[metadata][user_id]": user_id,
        "subscription_data[metadata][plan]": plan,
        "subscription_data[metadata][period]": period,
        "allow_promotion_codes": "true",
    }
    if email:
        data["customer_email"] = email
    return _stripe("POST", "/checkout/sessions", data=data)


def stripe_get_session(session_id: str) -> dict:
    return _stripe("GET", f"/checkout/sessions/{session_id}", params={"expand[]": "subscription"})


def stripe_webhook_is_genuine(payload: bytes, header: str, tolerance: int = 300) -> bool:
    """Stripe-Signature: t=<time>,v1=<hmac of "t.payload">[,v1=...]."""
    secret = _env("STRIPE_WEBHOOK_SECRET")
    if not (secret and header):
        return False
    parts = [p.split("=", 1) for p in header.split(",") if "=" in p]
    stamp = next((v for k, v in parts if k == "t"), "")
    sigs = [v for k, v in parts if k == "v1"]
    if not stamp.isdigit() or not sigs or abs(time.time() - int(stamp)) > tolerance:
        return False
    expected = _hmac_hex(secret, stamp.encode() + b"." + payload)
    return any(hmac.compare_digest(expected, s) for s in sigs)


def stripe_cancel(sub_id: str, at_period_end: bool = True) -> dict:
    if at_period_end:
        return _stripe("POST", f"/subscriptions/{sub_id}", data={"cancel_at_period_end": "true"})
    return _stripe("DELETE", f"/subscriptions/{sub_id}")


def stripe_resume(sub_id: str) -> dict:
    """Takes back a cancellation that has not happened yet."""
    return _stripe("POST", f"/subscriptions/{sub_id}", data={"cancel_at_period_end": "false"})


def stripe_change_plan(sub_id: str, plan: str, region: str, now: bool, period: str = "month") -> dict:
    sub = _stripe("GET", f"/subscriptions/{sub_id}")
    item_id = sub["items"]["data"][0]["id"]
    return _stripe("POST", f"/subscriptions/{sub_id}", data={
        "items[0][id]": item_id,
        "items[0][price]": stripe_price_id(plan, region, period),
        "proration_behavior": "always_invoice" if now else "none",
    })
