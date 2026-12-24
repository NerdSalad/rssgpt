"""
Mail one Sangh post to a swayamsevak, ready to share: the headline card and the "विस्तार से" slide
as two images, with the caption (couplet, words) and six or seven Hindi hashtags in the mail.

Each day takes the subject (THEMES: family, environment, education...) mailed longest ago, and the
newest story on it that has not been mailed to this address yet. It is written up by the Sangh
writer (the same one the app uses: couplet, at most 45 words, no party, no names), drawn with the
app's own card code (render_sangh_post.mjs), and sent over the SMTP the contact form uses. What was
sent is logged in the sangh_mail_log collection, so the next run takes the next story.

    # see what it would send; nothing is mailed or logged (the mail is saved as an .eml file)
    python -m backend.scripts.send_sangh_post --to sir@example.com --dry-run
    # send it
    python -m backend.scripts.send_sangh_post --to sir@example.com

The photo is a cut-out PNG kept outside the repo (--photo, or the SANGH_MAIL_PHOTO environment variable).
"""
from __future__ import annotations

import argparse
import json
import os
import re
import smtplib
import subprocess
import sys
from datetime import datetime, timedelta, timezone
from difflib import SequenceMatcher
from email.message import EmailMessage
from pathlib import Path
from zoneinfo import ZoneInfo

from backend.core.config import settings
from backend.db.mongo import db
from backend.pipeline.sangh_post import POLITICAL
from backend.services.posts_service import PostsService

LOG = "sangh_mail_log"
RENDER = Path(__file__).with_name("render_sangh_post.mjs")
TARGET_TAGS = 7
DEVANAGARI = re.compile(r"[ऀ-ॿ]")
# The subjects that take turns, one a day.
THEMES = {
    "परिवार और संस्कार": r"परिवार|कुटुंब|कुटुम्ब|संस्कार|बच्च|अभिभावक|माता-पिता",
    "पर्यावरण और जल": r"पर्यावरण|जल संरक्षण|नदिय|प्रकृति|वृक्ष|पेड़|प्लास्टिक",
    "शिक्षा और ज्ञान": r"शिक्षा|शिक्षक|विद्यार्थ|ज्ञान परंपरा|विज्ञान",
    "सेवा और परोपकार": r"सेवा|परोपकार|आपदा राहत|करुणा",
    "स्वदेशी और रोज़गार": r"स्वदेशी|आत्मनिर्भर|स्वावलंबन|रोज़?गार|उद्यम",
    "युवा और खेल": r"युवा|खेल|ओलंपिक|नई पीढ़ी",
    "स्वास्थ्य, योग और नशा मुक्ति": r"स्वास्थ्य|(?:^|\s)योग(?=\s|$)|नशा|नशे|आयुर्वेद",
    "भाषा, कला और साहित्य": r"मातृभाषा|भाषा|(?<!सु)संस्कृत(?!ि)|साहित्य|(?:^|\s)कला(?=\s|$)",
    "किसान और गाँव": r"किसान|खेती|कृषि|गाँव|गांव|(?<!सं)ग्राम",
    "नागरिक कर्तव्य और अनुशासन": r"नागरिक कर्तव्य|कर्तव्य|अनुशासन|स्वच्छता",
    "इतिहास और महापुरुष": r"इतिहास|शिवाजी|स्वतंत्रता संग्राम|बलिदान|जयंती|वीरांगना",
    "नारी शक्ति": r"नारी|महिला|बेटिय|बहन|मातृशक्ति",
}
# Unity was in nearly every mail: a story about it is on no subject of the rotation.
UNITY = re.compile(r"एकता|एकात्म|अखंड|राष्ट्रवाद|संगठित")


def _same_topic(card: dict, sent: list[dict]) -> bool:
    """True if a mailed story already covered this topic: a near-identical headline, or two shared hashtags."""
    tags = set(card.get("hashtags") or [])
    for r in sent:
        if SequenceMatcher(None, card.get("headline", ""), r.get("headline", "")).ratio() >= 0.55:
            return True
        if len(tags & set(r.get("tags") or [])) >= 2:
            return True
    return False


def theme_of(doc: dict) -> str:
    """The subject of THEMES the headline names; "" for none, or for a story on unity. The tags are too
    loose for it: a story tagged संस्कार is often about something else."""
    head = doc.get("headline") or ""
    if UNITY.search(" ".join([head, *(doc.get("tags") or [])])):
        return ""
    return next((name for name, words in THEMES.items() if re.search(words, head)), "")


def themes_in_turn(sent: list[dict]) -> list[str]:
    """Every subject, the one mailed longest ago (or never) first. `sent` is newest first."""
    used = [r.get("theme") or theme_of(r) for r in sent]
    return sorted(THEMES, key=lambda t: -(used.index(t) if t in used else len(used)))


def _as_story(card: dict) -> dict:
    """A topic card in the shape the Sangh writer reads (headline, summary, grounding text, no quote)."""
    return {**card, "description": "", "quote": "", "context": card.get("note") or "", "src": "topic_cards"}


def pick_story(tos: list[str], story_id: str | None) -> dict | None:
    """The newest unsent story on the subject whose turn it is, from the Sangh's own stories: the party
    feed's cards made every mail read alike. Never a repeat, a party, an election or a politician.
    With no subject left, the newest unsent story."""
    from bson import ObjectId

    if story_id:
        for coll in ("topic_cards", "sangh_news"):
            doc = db[coll].find_one({"_id": ObjectId(story_id)})
            if doc:
                return _as_story(doc) if coll == "topic_cards" else {**doc, "src": coll}
        return None
    sent = list(db[LOG].find({"to": {"$in": tos}}, {"news_oid": 1, "headline": 1, "tags": 1, "theme": 1}, sort=[("sent_at", -1)]))
    done = [r["news_oid"] for r in sent]
    light = {k: 1 for k in ("headline", "summary", "tags")}  # whole stories take minutes to read
    archive = db["sangh_news"].find({"_id": {"$nin": done}}, light, sort=[("published_at", -1)])
    first: dict[str, dict] = {}  # each subject's newest story
    for story in archive:
        theme = theme_of(story)
        if theme and theme not in first and not POLITICAL.search(f"{story['headline']} {story.get('summary')}") and not _same_topic(story, sent):
            first[theme] = story
            if len(first) == len(THEMES):
                break
    for theme in themes_in_turn(sent):
        if theme in first:
            return {**pick_story(tos, str(first[theme]["_id"])), "theme": theme}
    doc = db["sangh_news"].find_one({"_id": {"$nin": done}}, sort=[("published_at", -1)])
    return {**doc, "src": "sangh_news"} if doc else None


def write_post(doc: dict) -> dict:
    """The couplet, the words and 6 or 7 hashtags (Hindi first) of a Sangh post on this story."""
    svc = PostsService()
    profile = {
        "user_role": "Swayamsevak", "tone": "Proud, stirring and confident",
        "target_audience": "Swayamsevaks, their families and society at large, many reading in Hindi first",
        "target_platform": "WhatsApp", "content_length": "A rhyming couplet, then at most 45 words, then three hashtags",
        "formality_level": "Formal", "hashtags": "Exactly three, in Hindi", "regional_context": "National (India)", "language": "Hindi",
    }
    theme = doc.get("theme")
    note = (
        f"Today's subject is {theme}. Keep the couplet, the words and the hashtags on it, with something a family "
        "can do about it. Do not turn it into a post on national unity, organising society or nation building; "
        "the words राष्ट्र, एकता and संगठित at most once in all."
    ) if theme else None
    text = svc._write_sangh(doc, profile, language="hi", temperature=0.7, refinement_note=note)
    parts = svc._sangh_parts(text, doc)
    blocks = [b.strip() for b in re.split(r"\n\s*\n", text.strip()) if b.strip()]
    own = blocks[-1].split() if blocks and all(w.startswith("#") for w in blocks[-1].split()) else []
    extra = sorted(parts["suggested_hashtags"], key=lambda t: not DEVANAGARI.search(t))  # Hindi ones first
    tags = svc._normalize_hashtags([*own, *extra])[:TARGET_TAGS]
    return {"couplet": parts["couplet"], "body": parts["post"], "tags": tags}


def render(post: dict, name: str, out: Path, args) -> list[Path]:
    job = {
        "out": str(out), "name": name, "couplet": post["couplet"], "body": post["body"], "kicker": "संघ विचार",
        # The two designs take turns, a day each.
        "template": "ram" if datetime.now().toordinal() % 2 else "classic",
        "author": args.author, "role": args.role, "photo": args.photo or "",
        "sizes": [["hd", 1]] + ([["8k", 7680 / 1080]] if args.k8 else []),
    }
    out.mkdir(parents=True, exist_ok=True)
    jf = out / f"{name}.job.json"
    jf.write_text(json.dumps(job, ensure_ascii=False), encoding="utf-8")
    subprocess.run(["node", str(RENDER), str(jf)], check=True, timeout=300)
    jf.unlink(missing_ok=True)
    return sorted(out.glob(f"{name}-*.jpg"))


def build_mail(to: str, doc: dict, post: dict, images: list[Path]) -> EmailMessage:
    caption = f"{post['couplet']}\n\n{post['body']}\n\n{' '.join(post['tags'])}"
    msg = EmailMessage()
    msg["Subject"] = f"संघ पोस्ट: {doc.get('headline', '')}"[:150]
    msg["From"] = settings.contact_from_email
    msg["To"] = to
    msg.set_content(
        "आज की पोस्ट तैयार है। दो इमेज संलग्न हैं: पहली हेडलाइन कार्ड, दूसरी \"विस्तार से\" स्लाइड। "
        "नीचे का कैप्शन और हैशटैग साथ में डालिए।\n\n" + caption + "\n\n--\nRSS-GPT\n"
    )
    for img in images:
        msg.add_attachment(img.read_bytes(), maintype="image", subtype="jpeg", filename=img.name)
    return msg


def deliver(msg: EmailMessage) -> None:
    if not settings.smtp_host or not settings.smtp_user:
        raise SystemExit("SMTP is not configured (SMTP_HOST, SMTP_USER in backend/.env)")
    port = settings.smtp_port
    if port == 465:
        smtp = smtplib.SMTP_SSL(settings.smtp_host, port, timeout=30)
    else:
        smtp = smtplib.SMTP(settings.smtp_host, port, timeout=30)
        smtp.ehlo()
        smtp.starttls()
    with smtp:
        smtp.ehlo()
        if settings.smtp_password:
            smtp.login(settings.smtp_user, settings.smtp_password)
        smtp.send_message(msg)


def due_in_london(to: str, hour: int) -> bool:
    """For a daily task that runs a few times a day: true once London's clock is past `hour`:00
    (daylight saving included) and nothing was mailed to this address yet on London's date."""
    london = ZoneInfo("Europe/London")
    now = datetime.now(london)
    if now.hour < hour:
        return False
    midnight = now.replace(hour=0, minute=0, second=0, microsecond=0).astimezone(timezone.utc)
    return db[LOG].count_documents({"to": to, "sent_at": {"$gte": midnight}}) == 0


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8")  # Hindi in the log, whatever the console's code page
    ap = argparse.ArgumentParser()
    ap.add_argument("--to", required=True, nargs="+", help="one or more email addresses; the same post goes to all")
    ap.add_argument("--photo", default=os.getenv("SANGH_MAIL_PHOTO", ""), help="a cut-out PNG (outside the repo)")
    ap.add_argument("--author", default="कल्पिक सिंह")
    ap.add_argument("--role", default="स्वयंसेवक")
    ap.add_argument("--story-id", help="a sangh_news _id, instead of the newest unsent story")
    ap.add_argument("--out", default=str(Path.home() / "rssgpt-sir" / "out"))
    ap.add_argument("--london-hour", type=int, help="only send once it is this hour in London and nothing went out today there (for the daily task)")
    ap.add_argument("--8k", dest="k8", action="store_true", help="also draw (and attach) the 8K images")
    ap.add_argument("--dry-run", action="store_true", help="draw and write the mail to a file; send and log nothing")
    args = ap.parse_args()

    tos = args.to
    if args.london_hour is not None and not args.dry_run:
        tos = [t for t in tos if due_in_london(t, args.london_hour)]  # one that already got today's post waits
        if not tos:
            print("not due: before the hour in London, or already sent today", flush=True)
            return 0
    doc = pick_story(tos, args.story_id)
    if not doc:
        print("no Sangh story is left to send", flush=True)
        return 0
    print(f"subject: {doc.get('theme') or 'none'}", flush=True)
    print(f"story: {doc['headline']} ({str(doc.get('published_at'))[:10]})", flush=True)
    post = write_post(doc)
    print(f"post:\n{post['couplet']}\n\n{post['body']}\n\n{' '.join(post['tags'])}", flush=True)
    name = f"{datetime.now():%Y%m%d}-{str(doc['_id'])[-6:]}"
    out = Path(args.out) / name
    images = render(post, name, out, args)
    if args.dry_run:
        msg = build_mail(tos[0], doc, post, images)
        (out / f"{name}.eml").write_bytes(bytes(msg))
        print(f"dry run: images and {name}.eml are in {out}; nothing was sent", flush=True)
        return 0
    failed = 0
    for to in tos:
        try:
            deliver(build_mail(to, doc, post, images))
        except Exception as exc:  # noqa: BLE001 - one address failing must not stop the others
            failed += 1
            print(f"FAILED for {to}: {exc}", flush=True)
            continue
        db[LOG].insert_one({"news_oid": doc["_id"], "to": to, "sent_at": datetime.now(timezone.utc), "headline": doc.get("headline"), "tags": doc.get("hashtags") or [], "src": doc.get("src"), "theme": doc.get("theme")})
        print(f"sent to {to}", flush=True)
    return 1 if failed else 0

if __name__ == "__main__":
    sys.exit(main())
