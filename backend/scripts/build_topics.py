"""
Group the feed's hot stories of the last three days into topics for the Topics page (local trial).

    python -m backend.scripts.build_topics             # rebuild rssgpt.topics
    python -m backend.scripts.build_topics --dry-run   # print the topics, write nothing

Run by hand only: it is not part of the Topic Cards task. Reads the feed snapshot (stories that
already have their BJP card and heat), writes only RSS-GPT's own ``topics`` collection.
About 15 DeepSeek calls a run (~$0.03).
"""
from __future__ import annotations

import argparse
import sys
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone

from openai import OpenAI

from backend.core.config import settings
from backend.db.mongo import db
from backend.services import feed_snapshot
from backend.services import topic_groups as tg

COLLECTION = "topics"
MODEL = "deepseek-chat"
LABEL_BATCH = 80
MIN_HEAT = 2  # only the clashes, attacks and allegations make topics (heat 2 and 3)
OPPOSITION = {"congress", "samajwadi", "jansuraaj"}


def _when(row: dict) -> datetime | None:
    s = row.get("published_at") or row.get("created_at")
    if not s:
        return None
    d = datetime.fromisoformat(str(s).replace("Z", "+00:00"))
    return d if d.tzinfo else d.replace(tzinfo=timezone.utc)


def feed_rows() -> list[dict]:
    rows = feed_snapshot.read()
    if rows is None:
        from backend.services.news_service import NewsService
        rows = [r.model_dump(mode="json") for r in NewsService().list(**feed_snapshot.FEED_QUERY)]
    return rows


def build_side(client, side: str, rows: list[dict]) -> list[dict]:
    labels: list[str | None] = []
    for i in range(0, len(rows), LABEL_BATCH):
        batch = rows[i:i + LABEL_BATCH]
        try:
            labels += tg.label_stories(client=client, model=MODEL, rows=batch)
        except Exception as exc:  # noqa: BLE001 - an unlabelled batch only leaves its stories out
            print(f"  {side} labels failed: {exc}", flush=True)
            labels += [None] * len(batch)
    by_label: dict[str, list[dict]] = defaultdict(list)
    for r, lab in zip(rows, labels):
        if lab:
            by_label[lab].append(r)
    distinct = sorted(by_label, key=lambda k: -len(by_label[k]))
    print(f"{side}: {len(rows)} hot stories, {sum(1 for x in labels if x)} labelled, {len(distinct)} labels", flush=True)
    groups = tg.group_labels(client=client, model=MODEL, side=side, labels=[
        {"label": lab, "n": len(by_label[lab]), "examples": [r["headline"] for r in by_label[lab][:2]]} for lab in distinct])
    placed = {k for g in groups for k in g["keys"]}
    # A label the merge left out stays a topic of its own, under its label.
    groups += [{"name": distinct[k - 1], "keys": [k]} for k in range(1, len(distinct) + 1) if k not in placed]

    topics = []
    for g in groups:
        stories = [r for k in g["keys"] for r in by_label[distinct[k - 1]]]
        stories.sort(key=lambda r: (-(r.get("heat") or 0), -(_when(r) or datetime.min.replace(tzinfo=timezone.utc)).timestamp()))
        topics.append({
            "side": side,
            "name": g["name"],
            "ids": [r["id"] for r in stories],
            "count": len(stories),
            "heat": max(r.get("heat") or 0 for r in stories),
            "regions": sorted({r["region"] for r in stories if r.get("scope") == "state" and r.get("region")}),
        })
    # Names from their own headlines, a batch at a time: the merge's names go weak in a long list.
    try:
        names = tg.name_topics(client=client, model=MODEL, side=side, topics=[[r["headline"] for r in stories_of(t, rows)] for t in topics])
    except Exception as exc:  # noqa: BLE001 - the merge's names stay
        print(f"  {side} names failed: {exc}", flush=True)
        names = []
    for t, name in zip(topics, names):
        if name:
            t["name"] = name
    return topics


def stories_of(topic: dict, rows: list[dict]) -> list[dict]:
    by_id = {r["id"]: r for r in rows}
    return [by_id[i] for i in topic["ids"]]


def main() -> int:
    # Topic names are Hindi: a Windows console's cp1252 would crash the run before it saves.
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser()
    ap.add_argument("--hours", type=int, default=72)
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    cutoff = datetime.now(timezone.utc) - timedelta(hours=args.hours)
    rows = [r for r in feed_rows() if (r.get("heat") or 0) >= MIN_HEAT and (_when(r) or cutoff) >= cutoff]
    sides = {"bjp": [r for r in rows if r.get("tenant_slug") == "bjp"],
             "opposition": [r for r in rows if r.get("tenant_slug") in OPPOSITION]}
    client = OpenAI(api_key=settings.deepseek_api_key, base_url=settings.deepseek_base_url)
    topics = [t for side, rs in sides.items() if rs for t in build_side(client, side, rs)]
    if not topics:
        print("no topics", flush=True)
        return 1
    built = datetime.now(timezone.utc)
    for side in sides:
        mine = sorted((t for t in topics if t["side"] == side), key=lambda t: (-t["heat"], -t["count"]))
        sizes = Counter(min(t["count"], 5) for t in mine)
        print(f"\n{side}: {len(mine)} topics (1 story: {sizes[1]}, 2: {sizes[2]}, 3: {sizes[3]}, 4: {sizes[4]}, 5+: {sizes[5]})")
        for t in mine[:25]:
            print(f"  [{t['heat']}] {t['count']:>3}  {t['name']}  {' '.join(t['regions'])}")
    if args.dry_run:
        return 0
    for t in topics:
        t["built_at"] = built
    db[COLLECTION].delete_many({})
    db[COLLECTION].insert_many(topics)
    print(f"\nsaved {len(topics)} topics to {COLLECTION}", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
