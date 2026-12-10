"""
The Scheduler's three plans and their prices: one place for the API, the worker and the page.

A plan decides how many stories a day are sent, where, how often and with what:

    ek        1 story a day (one choice), WhatsApp or email, once a day, the card and its "vistar se" slide
    do        2 stories a day (two choices), WhatsApp or email, once a day, two cards and their slides,
              with a caption and hashtags
    sampoorn  every new story of the day (filters), WhatsApp, email or both, up to twice a day,
              the card, the "vistar se" slide, a caption and hashtags

Each plan is paid by the week, the month or the year, by region, at prices set for what people
there pay for subscriptions:

    month   the base price
    year    ten months: two months free
    week    about half a month, so four weeks cost about twice a month: a week is for trying it,
            and a month is plainly the better deal

What is charged comes from the payment gateway's own plan or price (see payments.py); these
numbers are what the page shows and must match it.
"""
from __future__ import annotations

from dataclasses import dataclass

PLAN_IDS = ("ek", "do", "sampoorn")
PERIODS = ("week", "month", "year")
PERIOD_DAYS = {"week": 7, "month": 30, "year": 365}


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
    "ek": Plan("ek", 1, 1, 1, 1, True, False),
    "do": Plan("do", 2, 2, 1, 1, True, True),
    "sampoorn": Plan("sampoorn", None, 0, 2, 2, True, True),
}

# Sampoorn sends "every" new story; a day with a flood of them is capped so a chat is not buried.
SAMPOORN_CAP_PER_SLOT = 12

# region -> (currency, symbol, {plan: (week, month, year)}) in the currency's smallest unit.
REGIONS: dict[str, tuple[str, str, dict[str, tuple[int, int, int]]]] = {
    "in": ("INR", "₹", {"ek": (7900, 14900, 149000), "do": (14900, 29900, 299000), "sampoorn": (29900, 59900, 599000)}),
    "us": ("USD", "$", {"ek": (349, 699, 6999), "do": (599, 1199, 11999), "sampoorn": (999, 1999, 19999)}),
    "uk": ("GBP", "£", {"ek": (299, 599, 5999), "do": (499, 999, 9999), "sampoorn": (849, 1699, 16999)}),
    "au": ("AUD", "A$", {"ek": (549, 1099, 10999), "do": (899, 1799, 17999), "sampoorn": (1499, 2999, 29999)}),
    "ca": ("CAD", "C$", {"ek": (449, 899, 8999), "do": (749, 1499, 14999), "sampoorn": (1249, 2499, 24999)}),
    "eu": ("EUR", "€", {"ek": (349, 649, 6499), "do": (549, 1099, 10999), "sampoorn": (899, 1799, 17999)}),
    "ae": ("AED", "AED ", {"ek": (1249, 2499, 24999), "do": (1999, 3999, 39999), "sampoorn": (3499, 6999, 69999)}),
    "sg": ("SGD", "S$", {"ek": (449, 899, 8999), "do": (749, 1499, 14999), "sampoorn": (1249, 2499, 24999)}),
    "world": ("USD", "$", {"ek": (199, 399, 3999), "do": (349, 699, 6999), "sampoorn": (649, 1299, 12999)}),
}

# The times a schedule may send at, India time, "HH:MM" on the half hour from 06:00 to 22:00.
ALLOWED_TIMES = tuple(f"{h:02d}:{m:02d}" for h in range(6, 23) for m in (0, 30) if not (h == 22 and m == 30))


def _label(symbol: str, minor: int) -> str:
    value = minor / 100
    text = f"{value:,.0f}" if value == int(value) else f"{value:,.2f}"
    return f"{symbol}{text}"


def money(region: str, plan: str, period: str = "month") -> dict:
    """What the page shows for a plan in a region and billing period.

    {currency, amount, label, period, monthly_label}: monthly_label is what a year comes to a
    month (₹1,490 a year is ₹124 a month), and None for the other periods. `regular` and
    `regular_label` (a struck-through price) stay in the shape for a future offer; they are None.
    """
    currency, symbol, table = REGIONS[region]
    amount = table[plan][PERIODS.index(period)]
    per_month = None
    if period == "year":
        a_month = amount // 12
        if currency == "INR":
            a_month = a_month // 100 * 100  # whole rupees
        per_month = _label(symbol, a_month)
    return {
        "currency": currency,
        "amount": amount,
        "period": period,
        "regular": None,
        "label": _label(symbol, amount),
        "regular_label": None,
        "monthly_label": per_month,
    }


def catalogue() -> dict:
    """Every plan in every region and period, for GET /scheduler/plans."""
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
        "periods": list(PERIODS),
        "regions": {r: {pid: {per: money(r, pid, per) for per in PERIODS} for pid in PLAN_IDS} for r in REGIONS},
        "times": list(ALLOWED_TIMES),
    }
