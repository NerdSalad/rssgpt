"""
A mail when the DeepSeek balance runs low: below ALERT_DEEPSEEK_MIN dollars (5), a
short mail to ALERT_EMAIL (backend/.env), at most once a day while it stays low;
once it is topped up above the line, the next fall mails again.

Run after every Topic Cards run (D:\\Comdur\\rssgpt-tasks\\topic_cards.cmd).

    python -m backend.scripts.deepseek_balance_alert            # check, mail if low
    python -m backend.scripts.deepseek_balance_alert --dry-run  # print, mail nothing
"""
from __future__ import annotations

import json
import os
import smtplib
import sys
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from pathlib import Path

import requests
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[2]
load_dotenv(ROOT / "backend" / ".env")

STATE = ROOT / "backend" / "outputs" / "deepseek_alert.json"
MIN_USD = float(os.getenv("ALERT_DEEPSEEK_MIN", "5"))
EVERY = timedelta(hours=24)


def balance_usd() -> float:
    r = requests.get(
        "https://api.deepseek.com/user/balance",
        headers={"Authorization": f"Bearer {os.environ['DEEPSEEK_API_KEY']}"},
        timeout=20,
    )
    r.raise_for_status()
    infos = r.json().get("balance_infos") or []
    usd = [float(b["total_balance"]) for b in infos if b.get("currency") == "USD"]
    if not usd:
        raise RuntimeError(f"no USD balance in {infos}")
    return usd[0]


def should_mail(bal: float, state: dict, now: datetime) -> bool:
    if bal >= MIN_USD:
        return False
    last = state.get("mailed_at")
    return not last or now - datetime.fromisoformat(last) >= EVERY


def send(to: str, bal: float) -> None:
    msg = EmailMessage()
    msg["Subject"] = f"RSS-GPT: DeepSeek balance low (${bal:.2f})"
    msg["From"] = f"RSS-GPT <{os.environ['SMTP_USER']}>"
    msg["To"] = to
    msg.set_content(
        f"DeepSeek balance is ${bal:.2f}, below ${MIN_USD:.0f}.\n\n"
        "The feed's speaker names, the topic cards and post writing use it; when it runs out they stop.\n"
        "Top up at https://platform.deepseek.com/top_up\n\n"
        "This mail comes at most once a day while the balance stays low."
    )
    port = int(os.getenv("SMTP_PORT", "587"))
    with smtplib.SMTP(os.environ["SMTP_HOST"], port, timeout=20) as smtp:
        smtp.ehlo()
        if port != 465:
            smtp.starttls()
            smtp.ehlo()
        smtp.login(os.environ["SMTP_USER"], os.environ["SMTP_PASSWORD"])
        smtp.send_message(msg)


def main() -> int:
    dry = "--dry-run" in sys.argv
    to = os.getenv("ALERT_EMAIL", "").strip()
    now = datetime.now(timezone.utc)
    state = json.loads(STATE.read_text()) if STATE.exists() else {}
    try:
        bal = balance_usd()
    except Exception as exc:  # a failed check says so in the log, and tries again next run
        print(f"deepseek balance: could not check ({exc})")
        return 0
    print(f"deepseek balance: ${bal:.2f} (alert below ${MIN_USD:.0f})")
    if bal >= MIN_USD:
        state.pop("mailed_at", None)  # topped up: the next fall mails again
    elif should_mail(bal, state, now):
        if dry or not to:
            print(f"  would mail {to or '(ALERT_EMAIL not set)'}")
        else:
            send(to, bal)
            state["mailed_at"] = now.isoformat()
            print(f"  mailed {to}")
    if not dry:
        STATE.parent.mkdir(parents=True, exist_ok=True)
        STATE.write_text(json.dumps({**state, "balance": bal, "checked_at": now.isoformat()}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
