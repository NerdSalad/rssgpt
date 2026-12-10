"""
The Scheduler's worker: sends every schedule whose time has come, and every sample asked for.

Run it every 15 minutes on a machine that has Node and the frontend's packages (it draws the cards
with the app's own canvas code, as send_sangh_post.py does), e.g. a cron line:

    */15 * * * *  cd /srv/rssgpt && python -m backend.scripts.run_scheduler >> scheduler.log 2>&1

    python -m backend.scripts.run_scheduler --dry-run   # draw and log what would go; send and record nothing

For each due slot: the stories are chosen (scheduler_service.pick_stories), drawn with the writer's photo
and name (one Node run for all of them), and sent: on WhatsApp one image per message (the headline, or on
Sampoorn the caption and hashtags, under it); by email all of them in one mail. Each send is recorded in
scheduler_deliveries, so a slot is sent once however often this runs, and a story never twice.
"""
from __future__ import annotations

import argparse
import json
import logging
import re
import smtplib
import subprocess
import sys
import tempfile
from dataclasses import dataclass, field
from datetime import datetime, timezone
from email.message import EmailMessage
from pathlib import Path

from backend.core.config import settings
from backend.services import whatsapp_service
from backend.services.scheduler_service import IST, SENT_MEMORY, SchedulerService, due_slots, pick_stories

log = logging.getLogger("scheduler")
RENDER = Path(__file__).with_name("render_schedule_cards.mjs")
KICKER = {"bjp": "आज की ख़बर", "congress": "कांग्रेस का दावा", "samajwadi": "सपा का दावा"}
SAMPLE_STORIES = 2


@dataclass
class Job:
    doc: dict
    slot_date: str
    slot_time: str
    picked: list = field(default_factory=list)  # [(story, fallback)]
    test: bool = False
    images: list = field(default_factory=list)  # [(path, text, story)]


def load_stories() -> list[dict]:
    """The party's and the opposition's feed of the last days, as plain dicts."""
    from backend.rssgpt import OWN_PARTY_SLUG
    from backend.services.news_service import NewsService

    rows = NewsService().list(limit=1000, include_summary=True, tenant=OWN_PARTY_SLUG, include_general=False, include_opposition=True)
    return [r.model_dump() for r in rows]


# ── captions ───────────────────────────────────────────────────────────────
def _fallback_caption(story: dict) -> tuple[str, list[str]]:
    words = (story.get("summary") or story.get("description") or story.get("headline") or "").split()
    text = " ".join(words[:45]) + ("…" if len(words) > 45 else "")
    tags = [t if t.startswith("#") else "#" + re.sub(r"\s+", "_", t.strip()) for t in (story.get("tags") or [])[:4] if t.strip()]
    return text, tags


def caption_for(repo, story: dict, lang: str) -> tuple[str, list[str]]:
    """A story's caption (at most ~45 words) and 3-4 hashtags, written once per story and language, shared by all."""
    sid = str(story["id"])
    kept = repo.caption(sid, lang)
    if kept:
        return kept["caption"], kept.get("hashtags") or []
    text, tags = _fallback_caption(story)
    if settings.deepseek_api_key:
        try:
            from openai import OpenAI

            client = OpenAI(api_key=settings.deepseek_api_key, base_url=settings.deepseek_base_url)
            language = "Hindi (Devanagari)" if lang == "hi" else "English"
            resp = client.chat.completions.create(
                model=settings.deepseek_model or "deepseek-chat",
                messages=[
                    {"role": "system", "content": (
                        f"Write a social media caption in {language} for an image card of this news story, as a BJP karyakarta "
                        "would share it: at most 40 words, factual, only what the story says, no dash characters. Then on a new "
                        "line 3 or 4 hashtags in the same language. Return JSON: {\"caption\": \"...\", \"hashtags\": [\"#...\"]}."
                    )},
                    {"role": "user", "content": f"{story.get('headline', '')}\n\n{story.get('summary') or story.get('description') or ''}"},
                ],
                temperature=0.4,
                max_tokens=400,
                response_format={"type": "json_object"},
            )
            data = json.loads(resp.choices[0].message.content or "{}")
            text = str(data.get("caption") or text).strip()
            tags = [t if t.startswith("#") else "#" + t for t in (data.get("hashtags") or tags)][:4]
        except Exception:  # noqa: BLE001 - the story's own summary will do
            log.warning("caption generation failed for %s", sid, exc_info=True)
    repo.save_caption(sid, lang, text, tags)
    return text, tags


# ── drawing ────────────────────────────────────────────────────────────────
def _who(doc: dict) -> tuple[str, str, str]:
    """The name and post on the card: what the form says, else the profile's. A profile post is an id
    (rashtriya_pravakta, with a morcha post for a morcha role); the renderer turns it into its Hindi name."""
    card = doc.get("card") or {}
    name, role, morcha = card.get("name") or "", card.get("role") or "", ""
    if not name or not role:
        try:
            from bson import ObjectId

            from backend.repositories.users_repo import UsersRepository

            user = UsersRepository().find_by_id(ObjectId(doc["user_id"])) or {}
            name = name or user.get("full_name") or ""
            if not role:
                role = user.get("party_position") or ""
                morcha = user.get("morcha_post") or ""
        except Exception:  # noqa: BLE001 - a card without a name still goes
            pass
    return name, role, morcha


def render(jobs: list[Job], repo, out: Path) -> None:
    items, owners = [], {}
    for j_index, job in enumerate(jobs):
        doc = job.doc
        name, role, morcha = _who(doc)
        photo = repo.photo(doc["user_id"])
        card = doc.get("card") or {}
        extras = doc.get("extras") or {}
        for s_index, (story, _fallback) in enumerate(job.picked):
            tenant = story.get("tenant_slug") or "bjp"
            key = f"j{j_index}-s{s_index}"
            items.append({
                "name": key, "headline": story.get("headline", ""), "kicker": KICKER.get(tenant, ""),
                "look": card.get("look", "dark"), "template": "attack" if tenant in ("congress", "samajwadi") else card.get("layout", "classic"),
                "against": tenant if tenant in ("congress", "samajwadi") else "congress",
                "author": name, "role": role, "morchaPost": morcha, "photo": photo,
                "slide": bool(extras.get("slide")), "slideBody": story.get("summary") or story.get("description") or "",
            })
            owners[key] = (job, story)
    if not items:
        return
    out.mkdir(parents=True, exist_ok=True)
    jf = out / "job.json"
    jf.write_text(json.dumps({"out": str(out), "items": items}, ensure_ascii=False), encoding="utf-8")
    subprocess.run(["node", str(RENDER), str(jf)], check=True, timeout=1800)
    jf.unlink(missing_ok=True)
    for key, (job, story) in owners.items():
        doc = job.doc
        extras = doc.get("extras") or {}
        text = story.get("headline", "")
        if extras.get("caption") or extras.get("hashtags"):
            caption, tags = caption_for(repo, story, doc.get("caption_lang") or "hi")
            parts = [caption if extras.get("caption") else story.get("headline", ""), " ".join(tags) if extras.get("hashtags") else ""]
            text = "\n\n".join(p for p in parts if p)
        cardf, slidef = out / f"{key}-card.jpg", out / f"{key}-slide.jpg"
        if cardf.exists():
            job.images.append((cardf, text, story))
        if slidef.exists():
            job.images.append((slidef, "विस्तार से: " + story.get("headline", ""), story))


# ── sending ────────────────────────────────────────────────────────────────
def send_whatsapp(job: Job) -> list[str]:
    ids = []
    for path, text, _story in job.images:
        media = whatsapp_service.upload_image(path.read_bytes(), path.name)
        ids.append(whatsapp_service.send_image(job.doc["whatsapp"], media, text))
    return ids


def build_mail(job: Job) -> EmailMessage:
    doc = job.doc
    msg = EmailMessage()
    count = len({id(s) for _p, _t, s in job.images})
    msg["Subject"] = f"{'नमूना · ' if job.test else ''}आज की {count} ख़बर{'ें' if count != 1 else ''} · RSS-GPT · {job.slot_date} {job.slot_time}"
    msg["From"] = settings.contact_from_email
    msg["To"] = doc["email"]
    lines = ["आपकी आज की ख़बरें तैयार हैं। तस्वीरें इस मेल के साथ हैं, बस आगे भेजिए।", ""]
    for i, (_path, text, _story) in enumerate(job.images, 1):
        lines += [f"{i}. {text}", ""]
    lines += ["--", "RSS-GPT शेड्यूलर · समय, ख़बरें या प्लान बदलने के लिए: " + f"{settings.frontend_base_url}/schedule"]
    msg.set_content("\n".join(lines))
    for path, _text, _story in job.images:
        msg.add_attachment(path.read_bytes(), maintype="image", subtype="jpeg", filename=path.name)
    return msg


def send_email(job: Job) -> None:
    if not settings.smtp_host or not settings.smtp_user:
        raise RuntimeError("SMTP is not configured")
    port = settings.smtp_port
    smtp = smtplib.SMTP_SSL(settings.smtp_host, port, timeout=30) if port == 465 else smtplib.SMTP(settings.smtp_host, port, timeout=30)
    with smtp:
        if port != 465:
            smtp.ehlo()
            smtp.starttls()
        smtp.ehlo()
        if settings.smtp_password:
            smtp.login(settings.smtp_user, settings.smtp_password)
        smtp.send_message(build_mail(job))


def deliver(job: Job, repo, dry_run: bool) -> None:
    doc = job.doc
    headlines = [s.get("headline", "") for s, _f in job.picked]
    story_ids = [str(s["id"]) for s, _f in job.picked]
    for channel in doc.get("channels") or []:
        record = {"sub_id": doc["_id"], "user_id": doc["user_id"], "slot_date": job.slot_date, "slot_time": job.slot_time,
                  "channel": channel, "headlines": headlines, "story_ids": story_ids, "test": job.test}
        if not job.images:
            repo.add_delivery({**record, "status": "skipped", "error": "no new story matched"})
            continue
        if dry_run:
            log.info("dry run: %s %s %s -> %s: %s", doc["user_id"], job.slot_date, job.slot_time, channel, headlines)
            continue
        did = repo.add_delivery({**record, "status": "queued"})
        try:
            if channel == "whatsapp":
                ids = send_whatsapp(job)
                repo.set_delivery(did, {"status": "sent", "message_ids": ids})
            else:
                send_email(job)
                repo.set_delivery(did, {"status": "sent"})
        except Exception as exc:  # noqa: BLE001 - one failure must not stop the others
            log.warning("send failed for %s on %s: %s", doc["user_id"], channel, exc)
            repo.set_delivery(did, {"status": "failed", "error": str(exc)[:300]})


def collect(svc: SchedulerService, stories: list[dict], now: datetime) -> list[Job]:
    repo = svc.repo
    jobs: list[Job] = []
    for doc in repo.sendable():
        doc = svc._refresh(doc)
        if not doc:
            continue
        since = now - SENT_MEMORY
        asked = doc.get("test_requested_at")
        done = doc.get("test_done_at")
        if asked and (not done or done < asked) and doc.get("status") in ("active", "paused", "past_due"):
            picked = pick_stories(doc, stories, set(), now)[:SAMPLE_STORIES]
            local = now.astimezone(IST)
            jobs.append(Job(doc, local.date().isoformat(), local.strftime("%H:%M"), picked, test=True))
        channels = doc.get("channels") or []

        def sent(day: str, hhmm: str, doc=doc, channels=channels) -> bool:
            return all(repo.has_delivery(doc["_id"], day, hhmm, ch) for ch in channels)

        for day, hhmm in due_slots(doc, now, sent):
            picked = pick_stories(doc, stories, repo.sent_story_ids(doc["_id"], since), now)
            jobs.append(Job(doc, day, hhmm, picked))
    return jobs


def run(dry_run: bool = False, now: datetime | None = None) -> int:
    now = now or datetime.now(timezone.utc)
    svc = SchedulerService()
    stories = load_stories()
    jobs = collect(svc, stories, now)
    if not jobs:
        log.info("nothing due")
        return 0
    with tempfile.TemporaryDirectory(prefix="rssgpt-sched-") as tmp:
        render([j for j in jobs if j.picked], svc.repo, Path(tmp))
        for job in jobs:
            deliver(job, svc.repo, dry_run)
            if job.test and not dry_run:
                svc.repo.update(job.doc["user_id"], {"test_done_at": datetime.now(timezone.utc)})
    log.info("sent %d slot(s)", len(jobs))
    return 0


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    return run(dry_run=args.dry_run)


if __name__ == "__main__":
    sys.exit(main())
