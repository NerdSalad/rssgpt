"""
Rewrite the swayamsevaks' existing Sangh posts so they name no one and no programme.

Posts written before the Sangh narratives were made anonymous can name the
speaker (Dr Mohan Bhagwat, the Sarsanghchalak, the Sarkaryavah...), an office,
or the programme the idea came from. DeepSeek rewrites each such post's words
with the same idea and shape (its opening lines, the body, its hashtags kept
as they are, less any naming a person). The text before is kept on the post as
"content_before_anon"; a stored translation (of the old text) is dropped, and
the post's parts are rewritten so the hashtag editor keeps working.

    python -m backend.scripts.anonymize_sangh_posts            # dry run, 3 posts
    python -m backend.scripts.anonymize_sangh_posts --apply

Writes only rssgpt.posts, and only Sangh posts.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from datetime import datetime, timezone

from openai import OpenAI

from backend.core.config import settings
from backend.db.mongo import db
from backend.pipeline.sangh_post import NAMED

MODEL = "deepseek-chat"
NAME_TAG = re.compile(r"#\S*(भागवत|होसबा?ले|आंबेकर|सरसंघचालक|सरकार्यवाह|मोहन|दत्तात्रेय|bhagwat|hosabale)\S*", re.I)

SYSTEM = """You edit a short Hindi social media post by a swayamsevak of the Rashtriya Swayamsevak Sangh.

Rewrite it so it names no one and no programme, and change nothing else:
- Remove every person's name (मोहन भागवत, दत्तात्रेय होसबाले or anyone), every title or office (सरसंघचालक, सरकार्यवाह, संघचालक, प्रचारक, माननीय, परम पूजनीय, डॉ.), every attribution ("ने कहा", "उन्होंने", "के अनुसार", "का संदेश") and every programme or source (भाषण, उद्बोधन, संबोधन, प्रेस वार्ता, समारोह, उत्सव में दिया संदेश, कार्यक्रम में).
- Say the same idea as the Sangh's thought and our own conviction. Keep the facts, the meaning, the tone and the length. Add nothing.
- Keep the shape: the same number of lines and paragraphs. If it opens with a two-line rhyming couplet, keep a couplet that rhymes. Quotation marks only if the words stay unattributed.
- Hindi in Devanagari. No dash characters (— or –).

Output ONLY a JSON object: {"text": ""}"""


def split_tags(content: str) -> tuple[str, list[str]]:
    blocks = [b.strip() for b in re.split(r"\n\s*\n", (content or "").strip()) if b.strip()]
    if len(blocks) > 1 and all(w.startswith("#") for w in blocks[-1].split()):
        return "\n\n".join(blocks[:-1]), blocks[-1].split()
    return "\n\n".join(blocks), []


def rewrite(client: OpenAI, body: str) -> str | None:
    for attempt in range(3):
        resp = client.chat.completions.create(
            model=MODEL,
            messages=[{"role": "system", "content": SYSTEM}, {"role": "user", "content": json.dumps({"text": body}, ensure_ascii=False)}],
            temperature=0.3 if attempt == 0 else 0.6,
            response_format={"type": "json_object"},
            max_tokens=1200,
        )
        try:
            text = str(json.loads(resp.choices[0].message.content or "{}").get("text") or "").strip()
        except json.JSONDecodeError:
            continue
        text = text.replace("—", ",").replace("–", ",")
        if text and not NAMED.search(text) and not re.search(r"ने\s+कहा|उन्होंने", text):
            return text
    return None


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", action="store_true")
    args = ap.parse_args()
    sys.stdout.reconfigure(encoding="utf-8")
    from backend.services.posts_service import PostsService

    parts_of = PostsService.__new__(PostsService)._sangh_parts
    col = db["posts"]
    posts = [
        d for d in col.find({"generation_meta.sangh": True}, {"content": 1, "hashtags": 1, "generation_meta.post_parts": 1})
        if NAMED.search(d.get("content") or "") or NAME_TAG.search(d.get("content") or "")
    ]
    if not args.apply:
        posts = posts[:3]
    print(f"{len(posts)} posts to rewrite", flush=True)
    client = OpenAI(api_key=settings.deepseek_api_key, base_url=settings.deepseek_base_url)
    done = failed = 0
    for d in posts:
        body, tags = split_tags(d["content"])
        tags = [t for t in tags if not NAME_TAG.fullmatch(t)]
        new_body = rewrite(client, body) if NAMED.search(body) else body
        if new_body is None:
            print(f"  {d['_id']} could not be rewritten cleanly; left as it was", flush=True)
            failed += 1
            continue
        content = new_body + ("\n\n" + " ".join(tags) if tags else "")
        if not args.apply:
            print(f"--- before\n{d['content'][:400]}\n--- after\n{content[:400]}\n", flush=True)
            continue
        old_parts = (d.get("generation_meta") or {}).get("post_parts") or {}
        parts = parts_of(content, None)
        if old_parts.get("suggested_hashtags"):
            parts["suggested_hashtags"] = [t for t in old_parts["suggested_hashtags"] if not NAME_TAG.fullmatch(t)]
        col.update_one({"_id": d["_id"]}, {"$set": {
            "content": content,
            "content_before_anon": d["content"],
            "hashtags": [t for t in (d.get("hashtags") or []) if not NAME_TAG.fullmatch(t)],
            "translations": {},
            "generation_meta.post_parts": parts,
            "updated_at": datetime.now(timezone.utc),
        }})
        done += 1
    print(f"rewritten {done}, failed {failed}", flush=True)


if __name__ == "__main__":
    main()
