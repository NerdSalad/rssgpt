"""
Stories for the swayamsevak feed, made from Sangh programme transcripts.

    python -m backend.scripts.build_sangh_news --src D:/Comdur/rssgpt-ml/data/raw/sangh \
        --dates D:/Comdur/rssgpt-ml/data/raw/sangh_dates.json [--only ID ...] [--write]

For each transcript (the caption collector's JSON: id, title, channel, lang, snippets):
  1. timed text: ~30 s blocks, each marked [t=seconds], lightly cleaned;
  2. stories: prompts/sangh_story_system.txt, all output in Hindi;
  3. checks, in code: the quote must be in the transcript (quote_original against
     the spoken text, near its timestamp), and nothing political may get through
     (party, election or politician words anywhere in the story);
  4. store: rssgpt.sangh_news, one document per story, the video's upload date as
     published_at. Rerunning replaces that video's stories.

Without --write it only writes the stories it would store to
backend/outputs/sangh_news_preview.json, for reading first.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import unicodedata
from datetime import datetime, timezone
from difflib import SequenceMatcher
from pathlib import Path

from backend.config import get_settings
from backend.pipeline.text_clean import no_dashes
from backend.pipeline.transcript_cleaner import basic_clean
from backend.pipeline.video_summarizer import deepseek_chat_client

PROMPT_VERSION = "sangh_story_v1"
BLOCK_SECONDS = 30
# One model call per part; long live streams are split.
PART_CHARS = 36000

CHANNEL_HI = {
    "Organiser Weekly": "ऑर्गनाइज़र",
    "Rashtriya Swayamsevak Sangh": "राष्ट्रीय स्वयंसेवक संघ",
    "ANI News": "एएनआई",
}
# --bhagwat: stories only from what the Sarsanghchalak himself says.
BHAGWAT_ONLY = (
    "\nTake stories ONLY from what Dr Mohan Bhagwat himself says in this programme. "
    "Skip the anchors, the other speakers and the introductions; every quote must be his words."
)
# One spelling per speaker; the model varies them between programmes.
SPEAKER_ALIASES = {
    "मुकुल कनिटकर": "मुकुल कानिटकर",
    "जय नंद कुमार": "जे. नंदकुमार",
    "जे नंदकुमार": "जे. नंदकुमार",
    "डॉ. मोहन भागवत": "सरसंघचालक डॉ. मोहन भागवत",
    "मोहन भागवत": "सरसंघचालक डॉ. मोहन भागवत",
}
KIND_CONTENT_TYPE ={"patrakar_varta": "press_conference", "press_briefing": "press_conference"}

# Non-political, enforced in code as well as in the prompt: any of these in a
# story's text drops the story. Party names, elections, politicians.
POLITICAL = re.compile(
    r"भाजपा|बीजेपी|भारतीय जनता पार्टी|कांग्रेस|काँग्रेस|समाजवादी पार्टी|बहुजन समाज पार्टी|बसपा|आम आदमी पार्टी|तृणमूल|"
    r"राजनीतिक दल|राजनैतिक दल|पार्टी|विपक्ष|चुनाव|निर्वाचन|मतदान|मतदाता|वोट|"
    r"मोदी|राहुल गांधी|सोनिया|अमित शाह|केजरीवाल|ममता|अखिलेश|मायावती|नीतीश|योगी आदित्यनाथ|"
    r"\bBJP\b|\bCongress\b|\bAAP\b|\bTMC\b|election|\bvote|\bparty\b|Modi|Rahul Gandhi",
    re.IGNORECASE,
)


def _norm(text: str) -> str:
    """Letters and digits only (Devanagari marks kept), lower case: punctuation-blind matching."""
    out = []
    for ch in unicodedata.normalize("NFC", text.lower()):
        cat = unicodedata.category(ch)
        if cat[0] in "LN" or cat in ("Mn", "Mc"):
            out.append(ch)
    return "".join(out)


def timed_blocks(snippets: list[dict]) -> list[tuple[float, str]]:
    blocks: list[tuple[float, str]] = []
    start, buf = None, []
    for s in snippets:
        if start is None:
            start = s["t"]
        buf.append(s["text"].replace("\n", " "))
        if s["t"] - start >= BLOCK_SECONDS:
            blocks.append((start, basic_clean(" ".join(buf))))
            start, buf = None, []
    if buf:
        blocks.append((start or 0.0, basic_clean(" ".join(buf))))
    return [(t, txt) for t, txt in blocks if txt]


def parts_of(blocks: list[tuple[float, str]]) -> list[str]:
    parts, cur = [], ""
    for t, txt in blocks:
        line = f"[t={int(t)}] {txt}\n"
        if cur and len(cur) + len(line) > PART_CHARS:
            parts.append(cur)
            cur = ""
        cur += line
    if cur:
        parts.append(cur)
    return parts


def quote_time(quote: str, blocks: list[tuple[float, str]]) -> float | None:
    """Where in the spoken text quote_original is, in seconds, or None if it is
    not there. Captions are unpunctuated and sometimes misheard, so matching is
    punctuation-blind and 90% of the quote's characters must match, in order,
    inside one stretch of text about the quote's own length. Searched across
    the whole transcript: the model's own timestamp is often off."""
    q = _norm(quote)
    if len(q) < 12:
        return None
    text, starts = "", []
    for t, txt in blocks:
        starts.append((len(text), t))
        text += _norm(txt)

    def time_at(pos: int) -> float:
        t_at = starts[0][1]
        for off, t in starts:
            if off > pos:
                break
            t_at = t
        return t_at

    exact = text.find(q)
    if exact >= 0:
        return time_at(exact)
    # Candidate places: wherever a 15-character piece of the quote occurs.
    k = 15
    cands: set[int] = set()
    for i in range(0, max(1, len(q) - k + 1), 8):
        piece = q[i : i + k]
        j = text.find(piece)
        while j >= 0 and len(cands) < 400:
            cands.add(max(0, j - i))
            j = text.find(piece, j + 1)
    for p in sorted(cands):
        window = text[max(0, p - 30) : p + int(len(q) * 1.15) + 30]
        m = SequenceMatcher(None, q, window, autojunk=False)
        if sum(b.size for b in m.get_matching_blocks()) / len(q) >= 0.9:
            return time_at(p)
    return None


def ask_stories(client, model: str, system: str, rec: dict, part: str, n: int, part_no: int, parts: int, bhagwat: bool = False) -> list[dict]:
    lang = "हिंदी" if rec.get("lang", "hi").startswith("hi") else "अंग्रेज़ी"
    user = (
        f"Programme title: {rec['title']}\n"
        f"Channel: {rec['channel']}\n"
        f"Spoken language: {lang}"
        + (f"\nThis is part {part_no} of {parts} of the transcript." if parts > 1 else "")
        + (BHAGWAT_ONLY if bhagwat else "")
        + f"\nReturn at most {n} stories.\n\nTranscript (auto-captions, [t=...] are seconds):\n{part}"
    )
    resp = client.chat.completions.create(
        model=model,
        messages=[{"role": "system", "content": system}, {"role": "user", "content": user}],
        temperature=0.3,
        response_format={"type": "json_object"},
    )
    data = json.loads(resp.choices[0].message.content or "{}")
    return [s for s in data.get("stories", []) if isinstance(s, dict)]


def check(story: dict, blocks) -> str | None:
    for key in ("headline", "summary", "quote", "quote_original", "speaker"):
        if not str(story.get(key) or "").strip():
            return f"missing {key}"
    text = " ".join(str(story.get(k) or "") for k in ("headline", "subheadline", "summary", "quote", "quote_original"))
    text += " " + " ".join(story.get("topics") or [])
    hit = POLITICAL.search(text)
    if hit:
        return f"political: {hit.group(0)}"
    found = quote_time(story["quote_original"], blocks)
    if found is None:
        return "quote not in transcript"
    # Where the quote really is, not where the model said it was.
    story["timestamp"] = found
    return None


def context_around(blocks: list[tuple[float, str]], ts: float) -> str:
    """The speech from about 2.5 minutes before the quote to 3.5 after: what the
    post writer is grounded in (Lambda has no transcripts)."""
    return " ".join(txt for t, txt in blocks if ts - 150 <= t <= ts + 210)[:6000]


def to_doc(rec: dict, story: dict, idx: int, published: datetime, model: str, blocks: list[tuple[float, str]]) -> dict:
    now = datetime.now(timezone.utc)
    ts = int(float(story.get("timestamp") or 0))
    speaker = SPEAKER_ALIASES.get(story["speaker"].strip(), story["speaker"].strip())
    role = (story.get("speaker_role") or "").strip()
    who = f"{speaker}, {role}" if role and role not in speaker else speaker
    # No em dash anywhere a writer reads (text_clean.no_dashes).
    summary = no_dashes(story["summary"].strip()) + f"\n\n“{story['quote'].strip()}” ({who})"
    kind = (story.get("kind") or "").strip()
    return {
        "news_id": f"sangh_{rec['id']}_{idx:02d}",
        "headline": no_dashes(story["headline"].strip()),
        "description": no_dashes((story.get("subheadline") or story["summary"]).strip()),
        "summary": summary,
        "source_name": CHANNEL_HI.get(rec["channel"], rec["channel"]),
        # Shown only in local dev (show_sources); never in production.
        "source_url": f"https://www.youtube.com/watch?v={rec['id']}&t={ts}s",
        "published_at": published,
        "language": None,
        "tags": [t for t in (story.get("topics") or []) if isinstance(t, str)][:5],
        "tenant_slug": "rss",
        "content_type": KIND_CONTENT_TYPE.get(kind, "news"),
        "scope": "national",
        "speaker": speaker,
        "speaker_role": role,
        "quote": story["quote"].strip(),
        "quote_original": story["quote_original"].strip(),
        "timestamp": ts,
        "context": context_around(blocks, ts),
        "kind": kind,
        "video_id": rec["id"],
        "video_title": rec["title"],
        "spoken_language": rec.get("lang"),
        "prompt_version": PROMPT_VERSION,
        "model": model,
        "created_at": now,
        "updated_at": now,
    }


def upload_date(dates: dict, vid: str) -> datetime | None:
    raw = str(dates.get(vid) or "").split("|")
    if raw and raw[0].isdigit() and len(raw[0]) == 8:
        return datetime.strptime(raw[0], "%Y%m%d").replace(hour=12, tzinfo=timezone.utc)
    return None


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", required=True)
    ap.add_argument("--dates", required=True)
    ap.add_argument("--only", nargs="*")
    ap.add_argument("--write", action="store_true", help="store in rssgpt.sangh_news (default: preview file only)")
    ap.add_argument("--bhagwat", action="store_true", help="only stories from Dr Mohan Bhagwat's own words")
    ap.add_argument("--skip-done", action="store_true", help="skip videos already in sangh_news")
    args = ap.parse_args()

    settings = get_settings()
    client = deepseek_chat_client(settings)
    model = "deepseek-chat"
    system = (settings.prompts_dir / "sangh_story_system.txt").read_text(encoding="utf-8").strip()
    dates = json.loads(Path(args.dates).read_text(encoding="utf-8"))

    coll = None
    if args.write:
        from backend.db.mongo import db

        coll = db["sangh_news"]
        coll.create_index("news_id", unique=True)
        coll.create_index([("published_at", -1)])

    files = sorted(Path(args.src).glob("*.json"))
    if args.only:
        files = [f for f in files if f.stem in set(args.only)]
    preview, kept_all, dropped_all = [], 0, 0
    for f in files:
        rec = json.loads(f.read_text(encoding="utf-8"))
        if "error" in rec or not rec.get("snippets"):
            continue
        if coll is not None and args.skip_done and coll.count_documents({"video_id": rec["id"]}):
            continue
        published = upload_date(dates, rec["id"])
        if published is None:
            print(f"{rec['id']} no upload date yet; skipped", flush=True)
            continue
        blocks = timed_blocks(rec["snippets"])
        words = sum(len(t.split()) for _, t in blocks)
        n_total = max(1, min(8, words // 500))
        parts = parts_of(blocks)
        stories: list[dict] = []
        for i, part in enumerate(parts, 1):
            n = max(1, round(n_total * len(part) / sum(len(p) for p in parts)))
            try:
                stories += ask_stories(client, model, system, rec, part, n, i, len(parts), args.bhagwat)
            except Exception as exc:  # noqa: BLE001 - one bad part must not stop the run
                print(f"{rec['id']} part {i} failed: {exc}", flush=True)
        kept, dropped = [], []
        for s in stories:
            why = check(s, blocks)
            if not why and args.bhagwat and "भागवत" not in str(s.get("speaker") or ""):
                why = f"not Bhagwat ({s.get('speaker')})"
            if not why and len(kept) >= n_total:
                why = "over the story limit"
            (dropped if why else kept).append((s, why))
        docs = [to_doc(rec, s, i, published, model, blocks) for i, (s, _) in enumerate(kept, 1)]
        kept_all += len(docs)
        dropped_all += len(dropped)
        print(f"{rec['id']} {published:%Y-%m-%d} {words}w: {len(docs)} kept, {len(dropped)} dropped"
              + "".join(f"\n   - dropped ({why}): {s.get('headline', '')[:70]}" for s, why in dropped), flush=True)
        if coll is not None:
            coll.delete_many({"video_id": rec["id"]})
            if docs:
                coll.insert_many(docs)
        preview.append({"video": rec["id"], "title": rec["title"], "kept": [{k: v for k, v in d.items() if k not in ("created_at", "updated_at", "context")} for d in docs],
                        "dropped": [{"why": why, **s} for s, why in dropped]})

    out = Path(__file__).resolve().parent.parent / "outputs" / "sangh_news_preview.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(preview, ensure_ascii=False, indent=1, default=str), encoding="utf-8")
    print(f"done: {kept_all} stories kept, {dropped_all} dropped; preview {out}", flush=True)


if __name__ == "__main__":
    main()
