"""
Write RSS-GPT's card for every recent topic-flow story that has none yet.

AmbedkarGPT's watcher adds topic-flow stories (one per topic of a party
video) to its news database through the day. Their own headline and summary
are written for Congress and the SP, so the RSS-GPT feed hides such a story
until this script has written the BJP's card for it (services/topic_flow.py).
Run it on a schedule next to the watcher:

    python -m backend.scripts.build_topic_cards            # the feed's window, plus a day
    python -m backend.scripts.build_topic_cards --days 7
    python -m backend.scripts.build_topic_cards --rebuild-support    # BJP cards from before sir's Prompt 1, again

Reads AmbedkarGPT's news database, writes only RSS-GPT's ``topic_cards``.
"""
from __future__ import annotations

import argparse
import os
import sys
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timedelta, timezone

from openai import OpenAI
from pymongo import ASCENDING

from backend.core.config import settings
from backend.db.mongo import db, news_db
from backend.services import topic_flow as tf

CARD_MODEL = (os.getenv("TOPIC_CARD_MODEL") or "deepseek-chat").strip()
# AmbedkarGPT's watcher keeps each channel's processed videos, with titles, in
# outputs/transcripts/<channel>/processed.json; the titles name the speaker.
AGPT_OUTPUTS = os.getenv("AGPT_OUTPUTS") or r"D:\Comdur\Ambedkar Gpt\backend\outputs"


def video_titles() -> dict[str, str]:
    import glob
    import json

    out: dict[str, str] = {}
    for path in glob.glob(os.path.join(AGPT_OUTPUTS, "transcripts", "*", "processed.json")):
        try:
            rows = json.load(open(path, encoding="utf-8"))
        except (OSError, ValueError):
            continue
        for r in rows if isinstance(rows, list) else []:
            if isinstance(r, dict) and r.get("id") and r.get("title"):
                out[str(r["id"])] = str(r["title"])
    return out


def video_openings() -> dict[str, str]:
    """
    The first ~2,500 characters of each video's transcript, by video id. The
    watcher saves each as <title>.txt with "Link: ...?v=<id>" on line 2; the
    anchor usually introduces the speaker in the opening.
    """
    import glob
    import re

    out: dict[str, str] = {}
    for path in glob.glob(os.path.join(AGPT_OUTPUTS, "transcripts", "*", "*.txt")):
        if path.endswith("_all_transcripts.txt"):
            continue
        try:
            with open(path, encoding="utf-8", errors="replace") as f:
                head = f.read(3000)
        except OSError:
            continue
        m = re.search(r"[?&]v=([\w-]{11})", head[:400])
        if m:
            body = head.split("\n", 3)[-1] if head.count("\n") >= 3 else head
            out[m.group(1)] = body[:2500]
    return out


def video_id(news_doc: dict) -> str:
    import re

    m = re.search(r"[?&]v=([\w-]{11})", str(news_doc.get("source_url") or ""))
    return m.group(1) if m else ""


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--days", type=int, default=int(os.getenv("RSSGPT_NEWS_DAYS") or 3) + 1)
    ap.add_argument("--workers", type=int, default=6)
    ap.add_argument("--limit", type=int, default=0, help="at most this many cards (0: all)")
    ap.add_argument("--rebuild-support", action="store_true",
                    help="write the BJP cards that have no detailed note again, from sir's Prompt 1 (their speaker and scope stay)")
    args = ap.parse_args()

    cards = db[tf.COLLECTION]
    cards.create_index([("news_oid", ASCENDING)], unique=True, name="uq_topic_cards_news")
    cards.create_index([("published_at", ASCENDING)], name="idx_topic_cards_published")

    cutoff = datetime.now(timezone.utc) - timedelta(days=args.days)
    query = {
        "topic_flow.version": {"$exists": True},
        "hidden_from_ui": {"$ne": True},
        "$or": [{"published_at": {"$gte": cutoff}}, {"published_at": None, "created_at": {"$gte": cutoff}}],
    }
    docs = list(news_db["news"].find(query, {"research": 0}))
    done = {c["news_oid"] for c in cards.find({"news_oid": {"$in": [d["_id"] for d in docs]}}, {"news_oid": 1})}
    # Stories found to carry no political message (a song, an advert) get no card and are not tried again.
    skipped = db[tf.SKIPPED_COLLECTION]
    done |= {c["news_oid"] for c in skipped.find({"news_oid": {"$in": [d["_id"] for d in docs]}}, {"news_oid": 1})}
    todo = [d for d in docs if d["_id"] not in done and tf.topic_lines(d)]
    if args.rebuild_support:
        old = {c["news_oid"] for c in cards.find(
            {"news_oid": {"$in": [d["_id"] for d in docs]}, "stance": "support", "note": {"$exists": False}}, {"news_oid": 1})}
        todo = [d for d in docs if d["_id"] in old and tf.topic_lines(d)]
    if args.limit:
        todo = todo[: args.limit]
    print(f"topic stories {len(docs)}, with a card {len(done)}, to write {len(todo)}", flush=True)
    if not todo:
        add_speakers(cards, docs)
        apply_channel_speakers(cards, docs)
        speakers_from_descriptions(cards, docs)
        tell_apart(cards, docs)
        add_scopes(cards, docs)
        add_heat(cards, docs)
        build_snapshot()
        return 0

    client = OpenAI(api_key=settings.deepseek_api_key, base_url=settings.deepseek_base_url)
    ok = failed = 0

    def one(doc):
        return doc, tf.build_card(client=client, model=CARD_MODEL, news_doc=doc)

    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        futures = [pool.submit(one, d) for d in todo]
        for fut in as_completed(futures):
            try:
                doc, card = fut.result()
            except Exception as exc:  # noqa: BLE001 - one bad story must not stop the rest
                failed += 1
                print(f"  failed: {exc}", flush=True)
                continue
            if not card:
                failed += 1
                print(f"  no card: {doc['_id']}", flush=True)
                continue
            if card.get("skip"):
                skipped.update_one({"news_oid": doc["_id"]}, {"$setOnInsert": card}, upsert=True)
                print(f"  skipped, no political message: {doc.get('tenant_slug')} {doc['_id']}", flush=True)
                continue
            if args.rebuild_support:
                # The card stays (its speaker, scope and place in the feed); its words and note are new.
                fresh = {k: card[k] for k in ("headline", "summary", "note", "hashtags", "version", "created_at")}
                cards.update_one({"news_oid": doc["_id"]}, {"$set": fresh, "$unset": {"narrative_frames": "", "headline_v": "", "headline_orig": ""}})
            else:
                cards.update_one({"news_oid": doc["_id"]}, {"$setOnInsert": card}, upsert=True)
            ok += 1
            print(f"  [{card['stance']}] {doc.get('tenant_slug')}: {card['headline']}", flush=True)
    print(f"done: {ok} cards written, {failed} failed", flush=True)
    add_speakers(cards, docs, client if todo else None)
    apply_channel_speakers(cards, docs)
    speakers_from_descriptions(cards, docs, client)
    tell_apart(cards, docs, client)
    add_scopes(cards, docs)
    add_heat(cards, docs, client)
    build_snapshot()
    return 0 if not failed or ok else 1


def build_snapshot() -> None:
    """The party feed's list, ready for the API (services/feed_snapshot.py)."""
    from backend.services import feed_snapshot

    try:
        print(f"feed snapshot: {feed_snapshot.build()} stories", flush=True)
    except Exception as exc:  # noqa: BLE001 - the cards are written; the snapshot can wait for the next run
        print(f"feed snapshot failed: {exc}", flush=True)


# A channel that is one person's own: every video on it is that person speaking. (The
# pipeline files Yogi ji's channel under "BJP Uttar Pradesh" with the party's, so the model
# never saw whose channel it was; a speech with no self-reference stayed nameless.)
PERSONAL_CHANNELS = {
    "UCLbKTE8DJz-Yay2WqtQg65Q": {"hi": "योगी आदित्यनाथ", "en": "Yogi Adityanath", "handle": "myogiadityanath"},
    "UCQReOkrV18p46561htoRUzQ": {"hi": "अखिलेश यादव", "en": "Akhilesh Yadav", "handle": "SamajwadiAkhilesh"},
}
VIDEO_SPEAKERS = "video_speakers"


def remember_personal_videos() -> int:
    """
    Reads each personal channel's public feed (about the newest fifteen videos) and keeps
    {video id: the channel's person} in the database, so a video that has since left the
    feed still counts. Returns how many videos are known. A feed that cannot be read is skipped.
    """
    import xml.etree.ElementTree as ET

    import httpx

    ns = {"yt": "http://www.youtube.com/xml/schemas/2015"}
    try:
        with httpx.Client(timeout=20, follow_redirects=True, headers={"User-Agent": "Mozilla/5.0"}) as client:
            for channel_id, who in PERSONAL_CHANNELS.items():
                try:
                    r = client.get("https://www.youtube.com/feeds/videos.xml", params={"channel_id": channel_id})
                    r.raise_for_status()
                    root = ET.fromstring(r.content)
                except Exception as exc:  # noqa: BLE001 - the next build tries again
                    print(f"  channel feed {who['handle']} unavailable: {exc}", flush=True)
                    continue
                for vid in (e.text for e in root.iterfind(".//yt:videoId", ns) if e.text):
                    db[VIDEO_SPEAKERS].update_one(
                        {"_id": vid},
                        {"$set": {"hi": who["hi"], "en": who["en"], "channel": who["handle"]},
                         "$setOnInsert": {"seen_at": datetime.now(timezone.utc)}},
                        upsert=True,
                    )
    except Exception as exc:  # noqa: BLE001
        print(f"  channel feeds failed: {exc}", flush=True)
    return db[VIDEO_SPEAKERS].estimated_document_count()


def apply_channel_speakers(cards, docs: list[dict]) -> None:
    """
    A card the model found no speaker for, on a video from a personal channel, is that
    person's. Never over a name the model did find (another leader may speak on it).
    """
    remember_personal_videos()
    known = {d["_id"]: d for d in db[VIDEO_SPEAKERS].find({}, {"hi": 1, "en": 1, "channel": 1})}
    named = 0
    for doc in docs:
        who = known.get(video_id(doc))
        if not who:
            continue
        r = cards.update_one(
            {"news_oid": doc["_id"], "$or": [{"speaker": {"$exists": False}}, {"speaker.hi": ""}]},
            {"$set": {"speaker": {"hi": who["hi"], "en": who["en"]}, "speaker_v": 4, "speaker_src": "channel"}},
        )
        named += r.modified_count
    if named:
        print(f"speakers: {named} cards named from their personal channel", flush=True)


# The description under a video often credits the words ("- प्रधानमंत्री श्री नरेन्द्र मोदी"), which the
# title and transcript of a short Parliament clip do not. Read from the public watch page, once per
# video, few at a time and slowly: this laptop's address also fetches the transcripts.
VIDEO_DESCRIPTIONS = "video_descriptions"
DESCRIPTIONS_PER_RUN = int(os.getenv("DESCRIPTIONS_PER_RUN") or 10)
SPEAKER_V_DESCRIPTION = 6


def _description_of(html: str) -> str | None:
    import json

    key = '"shortDescription":'
    i = html.find(key)
    if i < 0:
        return None
    try:
        value = json.JSONDecoder().raw_decode(html[i + len(key):])[0]
    except ValueError:
        return None
    return value if isinstance(value, str) else None


def fetch_descriptions(vids: list[str]) -> dict[str, str]:
    """{video id: description} for these videos: kept ones, plus up to DESCRIPTIONS_PER_RUN read now."""
    import random
    import time

    import httpx

    known = {d["_id"]: d.get("description", "") for d in db[VIDEO_DESCRIPTIONS].find({"_id": {"$in": vids}})}
    want = [v for v in vids if v not in known][:DESCRIPTIONS_PER_RUN]
    if want:
        headers = {"User-Agent": "Mozilla/5.0", "Accept-Language": "hi-IN,hi;q=0.9,en;q=0.8"}
        with httpx.Client(timeout=20, follow_redirects=True, headers=headers) as client:
            for n, vid in enumerate(want):
                if n:
                    time.sleep(random.uniform(7, 10))
                try:
                    r = client.get("https://www.youtube.com/watch", params={"v": vid})
                except Exception as exc:  # noqa: BLE001 - the next build tries again
                    print(f"  description {vid}: {exc}", flush=True)
                    break
                desc = _description_of(r.text) if r.status_code == 200 else None
                if desc is None:
                    # Not a normal watch page (refused, a consent page): stop and leave the rest for later.
                    print(f"  description {vid}: not readable (HTTP {r.status_code}), stopping for this run", flush=True)
                    break
                db[VIDEO_DESCRIPTIONS].update_one({"_id": vid}, {"$set": {"description": desc, "at": datetime.now(timezone.utc)}}, upsert=True)
                known[vid] = desc
    return known


def speakers_from_descriptions(cards, docs: list[dict], client=None) -> None:
    """Cards still nameless are read again with their video's description; a credited name is taken, nobody guessed."""
    by_id = {d["_id"]: d for d in docs}
    missing = list(cards.find({"news_oid": {"$in": list(by_id)}, "speaker.hi": "", "speaker_v": {"$lt": SPEAKER_V_DESCRIPTION}}, {"news_oid": 1}))
    per_video: dict[str, list] = {}
    for c in missing:
        doc = by_id[c["news_oid"]]
        if video_id(doc):
            per_video.setdefault(video_id(doc), []).append(doc)
    if not per_video:
        return
    descriptions = fetch_descriptions(sorted(per_video, key=lambda v: str(per_video[v][0].get("published_at") or ""), reverse=True))
    ready = {v: g for v, g in per_video.items() if v in descriptions}
    if not ready:
        return
    titles = video_titles()
    openings = video_openings()
    client = client or OpenAI(api_key=settings.deepseek_api_key, base_url=settings.deepseek_base_url)

    def one(vid, group):
        topic = [l for d in group for l in tf.topic_lines(d)]
        lines = [openings[vid]] if openings.get(vid) else topic
        return vid, group, tf.find_speaker(client=client, model=CARD_MODEL, title=titles.get(vid, ""), lines=lines,
                                           channel=str(group[0].get("source_name") or ""), more=topic, description=descriptions[vid])

    found = 0
    with ThreadPoolExecutor(max_workers=6) as pool:
        for fut in as_completed([pool.submit(one, v, g) for v, g in ready.items()]):
            try:
                vid, group, speaker = fut.result()
            except Exception as exc:  # noqa: BLE001
                print(f"  speaker (description) failed: {exc}", flush=True)
                continue
            upd = {"speaker_v": SPEAKER_V_DESCRIPTION, "speaker_anchor": speaker["anchor"]}
            if speaker["hi"]:
                upd.update(speaker={"hi": speaker["hi"], "en": speaker["en"]}, speaker_src="description")
            for d in group:
                cards.update_one({"news_oid": d["_id"], "speaker.hi": ""}, {"$set": upd})
            found += bool(speaker["hi"])
            print(f"  speaker {vid} (description): {speaker['hi'] or '-'}  ({titles.get(vid, '')[:50]})", flush=True)
    print(f"speakers: {found} of {len(ready)} nameless videos named from their description", flush=True)


def tell_apart(cards, docs: list[dict], client=None) -> None:
    """A video with several cards gets their headlines rewritten once, together, so they do not read alike."""
    per_video: dict[str, list] = {}
    for d in docs:
        if video_id(d):
            per_video.setdefault(video_id(d), []).append(d["_id"])
    groups = []
    for vid, oids in per_video.items():
        if len(oids) < 2:
            continue
        group = list(cards.find({"news_oid": {"$in": oids}}, {"news_oid": 1, "headline": 1, "headline_orig": 1, "summary": 1, "headline_v": 1}).sort("news_oid", 1))
        if len(group) >= 2 and any(int(c.get("headline_v") or 0) < 2 for c in group):
            groups.append((vid, group))
    if not groups:
        return
    client = client or OpenAI(api_key=settings.deepseek_api_key, base_url=settings.deepseek_base_url)

    def one(vid, group):
        return vid, group, tf.distinct_headlines(client=client, model=CARD_MODEL, cards=group)

    redone = 0
    with ThreadPoolExecutor(max_workers=6) as pool:
        for fut in as_completed([pool.submit(one, v, g) for v, g in groups]):
            try:
                vid, group, heads = fut.result()
            except Exception as exc:  # noqa: BLE001 - the old headlines stay
                print(f"  headlines failed: {exc}", flush=True)
                continue
            for c, h in zip(group, heads or [None] * len(group)):
                upd = {"headline_v": 2}
                if h:
                    upd.update(headline=h, headline_orig=c.get("headline_orig") or c["headline"])
                cards.update_one({"_id": c["_id"]}, {"$set": upd})
            redone += bool(heads)
            if heads:
                print(f"  headlines {vid}: " + " | ".join(heads), flush=True)
    print(f"headlines: {redone} of {len(groups)} videos told apart", flush=True)


HEAT_BATCH = 40


def add_heat(cards, docs: list[dict], client=None) -> None:
    """
    How hot each card in the window is (0 to 3), for the feed's top story: a clash, an attack or
    an allegation is on top, not the newest greeting or sports win. One batched call for 40 cards;
    a card scored once keeps its score, so the first run fills the window and later runs only the new.
    """
    todo = list(cards.find({"news_oid": {"$in": [d["_id"] for d in docs]}, "heat": {"$exists": False}},
                           {"headline": 1, "summary": 1, "stance": 1}))
    if not todo:
        return
    client = client or OpenAI(api_key=settings.deepseek_api_key, base_url=settings.deepseek_base_url)
    scored = 0
    for i in range(0, len(todo), HEAT_BATCH):
        batch = todo[i:i + HEAT_BATCH]
        try:
            heats = tf.rate_heat(client=client, model=CARD_MODEL, cards=batch)
        except Exception as exc:  # noqa: BLE001 - unscored cards are tried on the next run
            print(f"  heat failed: {exc}", flush=True)
            continue
        for c, h in zip(batch, heats):
            if h is not None:
                cards.update_one({"_id": c["_id"]}, {"$set": {"heat": h}})
                scored += 1
    print(f"heat: {scored} of {len(todo)} cards scored", flush=True)


# State channels whose every video stays under its state, Parliament speeches
# included: Akhilesh Yadav's own channel (the SP's Uttar Pradesh feed).
STATE_ALWAYS = {"samajwadi"}


def add_scopes(cards, docs: list[dict]) -> None:
    """A state channel's video that is national news (New Delhi, the central office, another state) is shown as national."""
    titles = video_titles()
    moved = 0
    for d in docs:
        if str(d.get("scope") or "").lower() != "state":
            continue
        if str(d.get("tenant_slug") or "") in STATE_ALWAYS:
            cards.update_many({"news_oid": d["_id"], "scope": "national"}, {"$unset": {"scope": ""}})
            continue
        title = titles.get(video_id(d), "") or str(d.get("video_title") or "")
        national = tf.national_on_state_channel(title, d.get("region"))
        r = cards.update_one({"news_oid": d["_id"], "scope": {"$ne": "national" if national else None}},
                             {"$set": {"scope": "national"}} if national else {"$unset": {"scope": ""}})
        moved += bool(national and r.modified_count)
    if moved:
        print(f"scopes: {moved} state-channel stories shown as national", flush=True)


def add_speakers(cards, docs: list[dict], client=None) -> None:
    """The main speaker on every card in the window that has none yet: one small call per video."""
    by_id = {d["_id"]: d for d in docs}
    # No speaker yet, or none found before the transcript openings were read.
    # Version 3 reads the channel and the offices too: cards left nameless before are tried again.
    # A nameless card not yet asked whether an anchor does the talking (speaker_anchor) is asked once more.
    missing = list(cards.find({"news_oid": {"$in": list(by_id)}, "$or": [
        {"speaker": {"$exists": False}}, {"speaker.hi": "", "speaker_v": {"$lt": 3}},
        {"speaker.hi": "", "speaker_anchor": {"$exists": False}}]}, {"news_oid": 1}))
    if not missing:
        return
    titles = video_titles()
    openings = video_openings()
    client = client or OpenAI(api_key=settings.deepseek_api_key, base_url=settings.deepseek_base_url)
    per_video: dict[str, list] = {}
    for c in missing:
        doc = by_id[c["news_oid"]]
        per_video.setdefault(video_id(doc) or str(doc["_id"]), []).append(doc)

    def one(vid, group):
        topic = [l for d in group for l in tf.topic_lines(d)]
        lines = [openings[vid]] if openings.get(vid) else topic
        return vid, group, tf.find_speaker(client=client, model=CARD_MODEL, title=titles.get(vid, ""), lines=lines,
                                           channel=str(group[0].get("source_name") or ""), more=topic)

    found = 0
    with ThreadPoolExecutor(max_workers=6) as pool:
        for fut in as_completed([pool.submit(one, v, g) for v, g in per_video.items()]):
            try:
                vid, group, speaker = fut.result()
            except Exception as exc:  # noqa: BLE001
                print(f"  speaker failed: {exc}", flush=True)
                continue
            # Only a nameless card is written (a name found by another pass stays); the version never goes back.
            for d in group:
                cards.update_one(
                    {"news_oid": d["_id"], "$or": [{"speaker": {"$exists": False}}, {"speaker.hi": ""}]},
                    {"$set": {"speaker": {"hi": speaker["hi"], "en": speaker["en"]}, "speaker_anchor": speaker["anchor"]},
                     "$max": {"speaker_v": 3}},
                )
            found += bool(speaker["hi"])
            who = speaker["hi"] or ("(anchor)" if speaker["anchor"] else "-")
            print(f"  speaker {vid}: {who} / {speaker['en'] or '-'}  ({titles.get(vid, '')[:60]})", flush=True)
    print(f"speakers: {found} of {len(per_video)} videos named", flush=True)


if __name__ == "__main__":
    sys.exit(main())
