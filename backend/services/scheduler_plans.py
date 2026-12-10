"""
The Scheduler's three plans and their prices: one place for the API, the worker and the page.

A plan decides how many stories a day are sent, where, how often and with what:

    ek        1 story a day (one choice), WhatsApp or email, once a day, the headline card
    do        2 stories a day (two choices), WhatsApp or email, once a day, two headline cards
    sampoorn  every new story of the day (filters), WhatsApp and email, up to twice a day,
              the card, the "vistar se" slide, a caption and hashtags

Prices are per month, by region, set for what people there pay for subscriptions. A region
can carry a launch price (charged) beside the regular one (shown struck through); none does
now. What is charged comes from the payment gateway's own plan or price (see payments.py);
these numbers are what the page shows and must match it.
"""
from __future__ import annotations

from dataclasses import dataclass

PLAN_IDS = ("ek", "do", "sampoorn")


@dataclass(frozen=True)
class Plan:
    id: str
    stories_per_slot: int | None  # None: every new story
    choices: int  # how many story choices the form asks for (0: filters instead)
    channels_max: int  # 1: WhatsApp or email; 2: both
    times_max: int
    slide: bool  # the "vistar se" slide can be sent
    caption: bool  # a caption and hashtags can be sent


PLANS: dict[str, Plan] = {
    "ek": Plan("ek", 1, 1, 1, 1, False, False),
    "do": Plan("do", 2, 2, 1, 1, False, False),
    "sampoorn": Plan("sampoorn", None, 0, 2, 2, True, True),
}

# Sampoorn sends "every" new story; a day with a flood of them is capped so a chat is not buried.
SAMPOORN_CAP_PER_SLOT = 12

# region -> (currency, symbol, {plan: (charged, regular or None)}) in the currency's smallest unit.
REGIONS: dict[str, tuple[str, str, dict[str, tuple[int, int | None]]]] = {
    "in": ("INR", "₹", {"ek": (14900, None), "do": (29900, None), "sampoorn": (59900, None)}),
    "us": ("USD", "$", {"ek": (699, None), "do": (1199, None), "sampoorn": (1999, None)}),
    "uk": ("GBP", "£", {"ek": (599, None), "do": (999, None), "sampoorn": (1699, None)}),
    "au": ("AUD", "A$", {"ek": (1099, None), "do": (1799, None), "sampoorn": (2999, None)}),
    "ca": ("CAD", "C$", {"ek": (899, None), "do": (1499, None), "sampoorn": (2499, None)}),
    "eu": ("EUR", "€", {"ek": (649, None), "do": (1099, None), "sampoorn": (1799, None)}),
    "ae": ("AED", "AED ", {"ek": (2499, None), "do": (3999, None), "sampoorn": (6999, None)}),
    "sg": ("SGD", "S$", {"ek": (899, None), "do": (1499, None), "sampoorn": (2499, None)}),
    "world": ("USD", "$", {"ek": (399, None), "do": (699, None), "sampoorn": (1299, None)}),
}

# The times a schedule may send at, India time, "HH:MM" on the half hour from 06:00 to 22:00.
ALLOWED_TIMES = tuple(f"{h:02d}:{m:02d}" for h in range(6, 23) for m in (0, 30) if not (h == 22 and m == 30))


def money(region: str, plan: str) -> dict:
    """What the page shows for a plan in a region: {currency, amount, regular, label, regular_label}."""
    currency, symbol, table = REGIONS[region]
    amount, regular = table[plan]

    def fmt(minor: int) -> str:
        value = minor / 100
        text = f"{value:.0f}" if value == int(value) else f"{value:.2f}"
        return f"{symbol}{text}"

    return {
        "currency": currency,
        "amount": amount,
        "regular": regular,
        "label": fmt(amount),
        "regular_label": fmt(regular) if regular else None,
    }


def catalogue() -> dict:
    """Every plan in every region, for GET /scheduler/plans."""
    return {
        "plans": [
            {
                "id": p.id,
                "stories_per_slot": p.stories_per_slot,
                "choices": p.choices,
                "channels_max": p.channels_max,
                "times_max": p.times_max,
                "slide": p.slide,
                "caption": p.caption,
            }
            for p in PLANS.values()
        ],
        "regions": {r: {pid: money(r, pid) for pid in PLAN_IDS} for r in REGIONS},
        "times": list(ALLOWED_TIMES),
    }
