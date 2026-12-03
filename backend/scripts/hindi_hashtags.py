"""
Put the BJP cards' hashtags into Hindi (Devanagari), as the posts are.

Cards written by sir's two prompts before the hashtags were asked in Hindi carry English
ones (#BJP, #WomenReservation). This rewrites those hashtags only, in batches (one short call
for twenty-five cards), on RSS-GPT's own topic_cards, and then rebuilds the feed snapshot.
Nothing else on a card is touched. A card whose new hashtags do not come back in Hindi is left as it is.

    python -m backend.scripts.hindi_hashtags --dry-run
    python -m backend.scripts.hindi_hashtags
"""
from __future__ import annotations

import argparse
import json
import sys

from openai import OpenAI

from backend.core.config import settings
from backend.db.mongo import db
from backend.scripts.build_topic_cards import CARD_MODEL, build_snapshot
from backend.services import topic_flow as tf

BATCH = 25
SYSTEM = (
    "You turn hashtags into Hindi. For each card you get its title and its three hashtags. "
    "Return the three hashtags again in Hindi, in the Devanagari script, keeping each one's meaning "
    "(a name stays the same name, in Devanagari). Each hashtag is one run of Devanagari words joined by "
    "underscores, with no spaces, starting with #, for example #महिला_आरक्षण. Never Roman letters. "
    'Answer with JSON only: {"cards": [{"id": "...", "hashtags": ["#one", "#two", "#three"]}]}, '
    "one entry per card, with the same id."
)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    cards = db[tf.COLLECTION]
    todo = [c for c in cards.find({"stance": "support", "version": tf.CARD_VERSION_PAGES}, {"headline": 1, "hashtags": 1})
            if c.get("hashtags") and not tf.tags_in_hindi(c["hashtags"])]
    print(f"cards with a hashtag not in Hindi: {len(todo)}", flush=True)
    if not todo:
        return 0
    client = OpenAI(api_key=settings.deepseek_api_key, base_url=settings.deepseek_base_url)
    done = skipped = 0
    for i in range(0, len(todo), BATCH):
        batch = todo[i : i + BATCH]
        payload = [{"id": str(c["_id"]), "title": c.get("headline", ""), "hashtags": c["hashtags"]} for c in batch]
        resp = client.chat.completions.create(
            model=CARD_MODEL,
            messages=[{"role": "system", "content": SYSTEM},
                      {"role": "user", "content": json.dumps({"cards": payload}, ensure_ascii=False)}],
            temperature=0.2,
            max_tokens=3000,
            response_format={"type": "json_object"},
        )
        data = tf._json(resp.choices[0].message.content or "") or {}
        answers = {str(x.get("id")): x.get("hashtags") for x in data.get("cards") or [] if isinstance(x, dict)}
        for c in batch:
            tags = answers.get(str(c["_id"]))
            tags = tf._unique([t for t in (tf.clean_hashtag(x) for x in (tags if isinstance(tags, list) else [])) if t])[:3]
            if len(tags) < 2 or not tf.tags_in_hindi(tags):
                skipped += 1
                continue
            # Two English tags can come out as one Hindi tag: the party's own fill the place.
            tags = tf._unique([*tags, *tf.DEFAULT_HASHTAGS])[: len(c["hashtags"])]
            if args.dry_run:
                if done < 6:
                    print(f"  {c['hashtags']} -> {tags}")
            else:
                cards.update_one({"_id": c["_id"]}, {"$set": {"hashtags": tags}})
            done += 1
        print(f"  batch {i // BATCH + 1}: {done} done, {skipped} left as they were", flush=True)
        if args.dry_run:
            break  # one batch shows what it does
    if not args.dry_run:
        build_snapshot()
    return 0


if __name__ == "__main__":
    sys.exit(main())
