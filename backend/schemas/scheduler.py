"""The Scheduler's request and response shapes. A plan's own rules are checked here (scheduler_plans.PLANS)."""
from __future__ import annotations

import re
from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, EmailStr, Field, model_validator

from backend.services.scheduler_plans import ALLOWED_TIMES, PLANS, REGIONS

PlanId = Literal["ek", "do", "sampoorn"]
Period = Literal["week", "month", "year"]
Party = Literal["bjp", "congress", "samajwadi"]
Channel = Literal["whatsapp", "email"]
Status = Literal["draft", "pending_payment", "active", "paused", "past_due", "cancelled", "expired"]

# An Indian mobile (10 digits, 6-9 first) or any number with its country code (+ and 8-15 digits).
_PHONE = re.compile(r"^(?:[6-9]\d{9}|\+[1-9]\d{7,14})$")


class StoryChoice(BaseModel):
    """One story a day for Ek and Do: whose, from where, and (if wanted) on which issue."""

    source: Literal["party", "opposition"] = "party"
    opposition: Literal["all", "congress", "samajwadi"] = "all"
    level: Literal["national", "state"] = "national"
    state: Optional[str] = Field(default=None, max_length=60)
    issue: Optional[str] = Field(default=None, max_length=40)

    @model_validator(mode="after")
    def _state_level_names_a_state(self) -> "StoryChoice":
        if self.level == "state" and not self.state:
            raise ValueError("A state-level choice names its state.")
        return self


class StoryFilters(BaseModel):
    """Sampoorn: every new story whose party, level and (if any are named) state and issue match."""

    parties: list[Party] = Field(default_factory=lambda: ["bjp", "congress", "samajwadi"], min_length=1)
    levels: list[Literal["national", "state"]] = Field(default_factory=lambda: ["national", "state"], min_length=1)
    states: list[str] = Field(default_factory=list, max_length=36)
    issues: list[str] = Field(default_factory=list, max_length=20)


class Extras(BaseModel):
    slide: bool = False
    caption: bool = False
    hashtags: bool = False


class CardLook(BaseModel):
    look: Literal["dark", "light"] = "dark"
    layout: Literal["classic", "banner", "stage"] = "classic"
    name: str = Field(default="", max_length=60)
    role: str = Field(default="", max_length=60)


class ScheduleIn(BaseModel):
    """What the form saves (a draft until paid; the same shape changes an active schedule)."""

    plan: PlanId
    period: Period = "month"  # billed every week, month or year
    region: str = "in"
    channels: list[Channel] = Field(min_length=1, max_length=2)
    whatsapp: Optional[str] = None
    email: Optional[EmailStr] = None
    wa_opt_in: bool = False
    choices: list[StoryChoice] = Field(default_factory=list, max_length=2)
    filters: Optional[StoryFilters] = None
    extras: Extras = Field(default_factory=Extras)
    caption_lang: Literal["hi", "en"] = "hi"
    times: list[str] = Field(min_length=1, max_length=2)
    card: CardLook = Field(default_factory=CardLook)

    @model_validator(mode="after")
    def _fits_the_plan(self) -> "ScheduleIn":
        plan = PLANS[self.plan]
        if self.region not in REGIONS:
            raise ValueError("Unknown region.")
        if len(set(self.channels)) != len(self.channels):
            raise ValueError("A channel is named twice.")
        if len(self.channels) > plan.channels_max:
            raise ValueError("This plan sends to WhatsApp or email, one of them.")
        if "whatsapp" in self.channels:
            if not self.whatsapp or not _PHONE.match(self.whatsapp.replace(" ", "")):
                raise ValueError("Give a WhatsApp number: 10 digits, or + and the country code.")
            if not self.wa_opt_in:
                raise ValueError("Allow messages on WhatsApp to have them sent there.")
            self.whatsapp = self.whatsapp.replace(" ", "")
        if "email" in self.channels and not self.email:
            raise ValueError("Give an email address.")
        if any(t not in ALLOWED_TIMES for t in self.times) or len(set(self.times)) != len(self.times):
            raise ValueError("Pick a time on the half hour between 06:00 and 22:00.")
        if len(self.times) > plan.times_max:
            raise ValueError(f"This plan sends {plan.times_max} time(s) a day.")
        self.times = sorted(self.times)
        if plan.choices:
            if len(self.choices) != plan.choices:
                raise ValueError(f"This plan needs {plan.choices} story choice(s).")
            self.filters = None
        else:
            self.choices = []
            self.filters = self.filters or StoryFilters()
        if not plan.slide:
            self.extras.slide = False
        if not plan.caption:
            self.extras.caption = False
            self.extras.hashtags = False
        return self


class Money(BaseModel):
    currency: str
    amount: int
    period: Period = "month"
    regular: Optional[int] = None
    label: str
    regular_label: Optional[str] = None
    monthly_label: Optional[str] = None  # a year's price, a month


class ScheduleOut(ScheduleIn):
    status: Status
    price: Money
    has_photo: bool = False
    provider: Optional[str] = None
    current_period_end: Optional[datetime] = None
    paused_until: Optional[datetime] = None
    grace_until: Optional[datetime] = None
    cancel_at_period_end: bool = False
    next_delivery_at: Optional[datetime] = None
    test_requested_at: Optional[datetime] = None


class CheckoutOut(BaseModel):
    """How the page takes the payment: Razorpay's checkout, Stripe's page, or nothing (development, or an admin's account)."""

    provider: Literal["razorpay", "stripe", "dev", "admin"]
    key_id: Optional[str] = None  # Razorpay
    subscription_id: Optional[str] = None  # Razorpay
    url: Optional[str] = None  # Stripe Checkout
    amount: int
    currency: str
    name: str = "RSS-GPT Scheduler"
    description: str = ""


class ConfirmIn(BaseModel):
    """Razorpay's checkout answer (payment id, subscription id, signature) or a Stripe session id."""

    razorpay_payment_id: Optional[str] = None
    razorpay_subscription_id: Optional[str] = None
    razorpay_signature: Optional[str] = None
    stripe_session_id: Optional[str] = None


class PauseIn(BaseModel):
    days: Optional[int] = Field(default=None, ge=1, le=30)  # None: until resumed


class PhotoIn(BaseModel):
    """The writer's cut-out photo for the cards, as a data: URL (PNG or WebP, at most ~1.5 MB)."""

    data_url: str = Field(max_length=2_000_000)


class DeliveryOut(BaseModel):
    id: str
    slot_date: str
    slot_time: str
    channel: Channel
    status: Literal["queued", "sent", "delivered", "read", "failed", "skipped"]
    headlines: list[str] = Field(default_factory=list)
    error: Optional[str] = None
    test: bool = False
    created_at: datetime
