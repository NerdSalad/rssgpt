"""
Write RSS-GPT's card for every recent topic-flow story that has none yet.

AmbedkarGPT's watcher adds topic-flow stories (one per topic of a party
video) to its news database through the day. Their own headline and summary
are written for Congress and the SP, so the RSS-GPT feed hides such a story
until this script has written the BJP's card for it (services/topic_flow.py).
Run it on a schedule next to the watcher:

    python -m backend.scripts.build_topic_cards            # the feed's window, plus a day
    python -m backend.scripts.build_topic_cards --days 7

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


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--days", type=int, default=int(os.getenv("RSSGPT_NEWS_DAYS") or 3) + 1)
    ap.add_argument("--workers", type=int, default=6)
    ap.add_argument("--limit", type=int, default=0, help="at most this many cards (0: all)")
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
    todo = [d for d in docs if d["_id"] not in done and tf.topic_lines(d)]
    if args.limit:
        todo = todo[: args.limit]
    print(f"topic stories {len(docs)}, with a card {len(done)}, to write {len(todo)}", flush=True)
    if not todo:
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
            cards.update_one({"news_oid": doc["_id"]}, {"$setOnInsert": card}, upsert=True)
            ok += 1
            print(f"  [{card['stance']}] {doc.get('tenant_slug')}: {card['headline']}", flush=True)
    print(f"done: {ok} cards written, {failed} failed", flush=True)
    return 0 if not failed or ok else 1


if __name__ == "__main__":
    sys.exit(main())
