"""
Rewrite the Sangh stories so they name no one and no programme.

The swayamsevak feed presents its narratives as the Sangh's thought, not as
reports of who said what where: a story's headline, subheadline (description)
and summary may not name a speaker (Dr Mohan Bhagwat, the Sarsanghchalak, the
Sarkaryavah or anyone else), an office or title, or the programme it came from
(a speech, an udbodhan, a press conference, a samaroh). DeepSeek rewrites the
three fields to carry the same idea in the Sangh's own voice; the originals
are kept on the document under "original" (never sent by the API).

    python -m backend.scripts.anonymize_sangh_news                # dry run, 5 stories
    python -m backend.scripts.anonymize_sangh_news --apply        # every story not yet done
    python -m backend.scripts.anonymize_sangh_news --apply --all  # again, even those done

Writes only rssgpt.sangh_news.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone

from openai import OpenAI

from backend.core.config import settings
from backend.db.mongo import db

VERSION = 1
MODEL = "deepseek-chat"

# Dr Bhagwat, not the scripture (श्रीमद्भागवत, भागवत कथा / पुराण / सप्ताह / गीता).
BHAGWAT = r"(?<!श्रीमद्)(?<!श्रीमद् )भागवत(?!\s*(?:कथा|पुराण|सप्ताह|गीता|धर्म))"

# What may not appear in a story the feed shows (also checked after the rewrite).
NAMED = re.compile(
    r"सरसंघचालक|सरकार्यवाह|सह\s*सरकार्यवाह|संघचालक|प्रचार\s*प्रमुख|" + BHAGWAT + "|होसबा?ले|आंबेकर|अंबेकर|कृष्ण\s*गोपाल|"
    r"उद्बोधन|भाषण|संबोधन|प्रेस\s*वार्ता|पत्रकार\s*वार्ता|व्याख्यान|समारोह|कार्यक्रम\s+में|ने\s+कहा"
)

SYSTEM = """You rewrite short Hindi stories for a feed of Rashtriya Swayamsevak Sangh thought (संघ विचार).

Each story came from someone's address at a programme. Rewrite it so it carries the same idea as the Sangh's own thought, with no trace of who said it or where:
- Never name or describe any person: no names (मोहन भागवत, दत्तात्रेय होसबाले or anyone), no titles or offices (सरसंघचालक, सरकार्यवाह, संघचालक, प्रचारक, प्रमुख, अध्यक्ष, डॉ., जी), no "उन्होंने", "वक्ता", "ने कहा", "के अनुसार".
- Never mention a programme or a source: no भाषण, उद्बोधन, संबोधन, प्रेस वार्ता, बौद्धिक, व्याख्यान, समारोह, कार्यक्रम, सभा, बैठक, शिविर, or a place or date of one.
- State the idea directly, as a conviction, the way a thoughtful article would. Vary how you begin: start from the idea itself ("परिवार ही संस्कार की पहली पाठशाला है..."), a fact, or a question. Use "संघ का मानना है" or "संघ" only when the idea is about the Sangh itself, and never to open a summary. Feeds of these stories must not read alike.
- Keep every fact and the meaning exactly; add nothing, invent nothing. A view stays a view.
- Calm, respectful newspaper Hindi in Devanagari. No dash characters (— or –).
- headline: one line, at most 14 words, no colon followed by a name or title.
- description: one line, at most 25 words.
- summary: two to four sentences.

Output ONLY a JSON object: {"headline": "", "description": "", "summary": ""}"""


# The --loose pass: names and offices only (a programme word may be part of the
# idea itself: "धर्म व्याख्यान से नहीं, आचरण से"), and of the speaker only the
# surname of a person's name (a speaker like "कंपनियों के बोर्ड सदस्य" is no name).
NAMES_ONLY = re.compile(r"सरसंघचालक|सरकार्यवाह|संघचालक|" + BHAGWAT + r"|होसबा?ले|आंबेकर|अंबेकर|कृष्ण\s*गोपाल|ने\s+कहा")
LOOSE = False


def leaks(out: dict, speaker, loose: bool) -> bool:
    """True if the rewrite still names the speaker, an office or (strict) a programme."""
    if any((NAMES_ONLY if loose else NAMED).search(v) for v in out.values()):
        return True
    # The story's own speaker, by any whole word of the name longer than an initial
    # (whole words: "साह" is not in "साहस").
    parts = [w for w in re.split(r"[\s.]+", str(speaker or "")) if len(w) > 2 and w not in {"डॉ", "श्री", "जी", "अज्ञात", "माननीय"}]
    if loose:
        parts = parts[-1:] if 1 <= len(parts) <= 3 else []
    return any(re.search(rf"(?<![\u0900-\u097F]){re.escape(w)}(?![\u0900-\u097F])", v) for w in parts for v in out.values())


def rewrite(client: OpenAI, doc: dict) -> dict | None:
    src = doc.get("original") or {}
    story = {
        "headline": src.get("headline") or doc.get("headline") or "",
        "description": src.get("description") or doc.get("description") or "",
        "summary": src.get("summary") or doc.get("summary") or "",
    }
    # Three strict tries; then two loose ones, as the --loose pass would, so a story whose idea
    # itself says भाषण, or whose speaker is "स्थानीय व्यापारी", is not retried every hour.
    for attempt in range(5):
        loose = LOOSE or attempt >= 3
        resp = client.chat.completions.create(
            model=MODEL,
            messages=[{"role": "system", "content": SYSTEM}, {"role": "user", "content": json.dumps(story, ensure_ascii=False)}],
            temperature=0.3 if attempt == 0 else 0.6,
            response_format={"type": "json_object"},
            max_tokens=900,
        )
        try:
            out = json.loads(resp.choices[0].message.content or "{}")
        except json.JSONDecodeError:
            continue
        out = {k: str(out.get(k) or "").replace("—", ",").replace("–", ",").strip() for k in ("headline", "description", "summary")}
        if not out["headline"] or not out["summary"]:
            continue
        if leaks(out, doc.get("speaker"), loose):
            continue
        # Tried twice for another opening; a story about the Sangh itself may keep it.
        if attempt < 2 and out["summary"].startswith("संघ का मानना"):
            continue
        return {"story": story, "out": out}
    return None


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", action="store_true")
    ap.add_argument("--all", action="store_true", help="also stories already rewritten")
    ap.add_argument("--workers", type=int, default=8)
    ap.add_argument("--loose", action="store_true", help="names and offices only (for the few the strict pass leaves)")
    args = ap.parse_args()
    sys.stdout.reconfigure(encoding="utf-8")
    global LOOSE
    LOOSE = args.loose

    col = db["sangh_news"]
    # A story that failed three runs is left as it was, not retried (and paid for) every hour.
    query = {} if args.all else {"anon_version": {"$ne": VERSION}, "anon_tries": {"$not": {"$gte": 3}}}
    docs = list(col.find(query, {"headline": 1, "description": 1, "summary": 1, "original": 1, "speaker": 1}))
    if not args.apply:
        docs = docs[:5]
    print(f"{len(docs)} stories to rewrite", flush=True)
    client = OpenAI(api_key=settings.deepseek_api_key, base_url=settings.deepseek_base_url)
    done = failed = 0
    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        futures = {pool.submit(rewrite, client, d): d for d in docs}
        for fut in as_completed(futures):
            d = futures[fut]
            try:
                r = fut.result()
            except Exception as exc:  # noqa: BLE001
                print(f"  {d['_id']} error {type(exc).__name__}", flush=True)
                failed += 1
                continue
            if not r:
                print(f"  {d['_id']} could not be rewritten cleanly; left as it was", flush=True)
                failed += 1
                if args.apply:
                    col.update_one({"_id": d["_id"]}, {"$inc": {"anon_tries": 1}})
                continue
            if not args.apply:
                print(f"- {r['story']['headline']}\n  -> {r['out']['headline']}\n  {r['out']['summary'][:160]}", flush=True)
                continue
            col.update_one({"_id": d["_id"]}, {"$set": {
                **r["out"],
                "original": r["story"],
                "anon_version": VERSION,
                "updated_at": datetime.now(timezone.utc),
            }})
            done += 1
            if done % 50 == 0:
                print(f"  {done} rewritten", flush=True)
    print(f"rewritten {done}, failed {failed}", flush=True)
    if args.apply:
        from backend.services import sangh_brief

        print(f"feed list rebuilt: {sangh_brief.rebuild()} stories", flush=True)


if __name__ == "__main__":
    main()
