"""
Sir's topic flow (as on AmbedkarGPT), turned for the BJP.

AmbedkarGPT cuts its party videos into one news card per topic (its
pipeline/inc_topics.py, "Prompt 1") and stores the topic's original
transcript lines on the news document under ``topic_flow``. Its cards and
narrative frames are written for Congress and the SP: they praise Congress and
attack the BJP. RSS-GPT reads the same documents (read-only), so it writes its
own card for each of them and keeps it in its own database (``topic_cards``):

  a BJP video      -> stance "support": the card and posts praise the BJP
  a Congress or SP -> stance "oppose":  the card and posts answer and criticize
                      that party, from the BJP's side

Step 1, the card (``build_card``): from the topic's original lines only.
  - A BJP video (sir's Prompt 1): a title, a detailed note, a 70 word caption and three
    hashtags. The title, the caption and the hashtags show on the card; the note and the
    hashtags are what Prompt 2 reads.
  - Another party's video: a 4-8 word title, about 80 words, and 3 to 6 narrative frames.
Run in the background by backend/scripts/build_topic_cards.py; a topic-flow story without
an RSS-GPT card is never shown in the feed.

Step 2, a post, on Generate:
  - BJP card with a note (``write_post_pages``, sir's Prompt 2): from the note and the
    hashtags, two pages. Page 1: a couplet, a hook, three hashtags. Page 2: a title, four
    pointers, a conclusion, the same hashtags. The two pages are the post's two images.
  - BJP card with narrative frames (built before Prompt 1 and 2), and the opposition's
    (``write_post``): the topic's lines and the next frame (in order, looping back to the
    first). A rhyming couplet, at most 40 words, the event's hashtag and three to suggest.
"""
from __future__ import annotations

import json
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

PROMPTS_DIR = Path(__file__).resolve().parent.parent / "prompts"
CARD_VERSION = "rss_topic_card_v1"
POST_VERSION = "rss_topic_post_v1"
# The BJP's own videos follow sir's two prompts (Prompt 1: title, detailed note, caption and hashtags
# per topic; Prompt 2: a two page post from the note and hashtags), their words unchanged.
CARD_VERSION_PAGES = "rss_topic_card_v2"
POST_VERSION_PAGES = "rss_topic_post_v2"
CARD_PROMPTS = {"support": "topic_card_support_system.txt", "oppose": "topic_card_oppose_system.txt"}
# "support_frames" writes a BJP card built before the two prompts (it has narrative frames, no note).
POST_PROMPTS = {
    "support": "topic_post_support_system.txt",
    "support_frames": "topic_post_support_frames_system.txt",
    "oppose": "topic_post_oppose_system.txt",
}
OPPONENTS = {"congress": "Indian National Congress (Congress)", "samajwadi": "Samajwadi Party (SP)",
             "jansuraaj": "Jan Suraaj Party (Prashant Kishor's party)"}

DEFAULT_HASHTAGS = ["#भाजपा", "#नरेंद्र_मोदी"]
SUGGEST = {
    "support": ["#BJP", "#मोदी_सरकार", "#विकसित_भारत", "#राष्ट्र_प्रथम", "#सबका_साथ_सबका_विकास"],
    "oppose": ["#BJP", "#मोदी_सरकार", "#कांग्रेस_का_सच", "#राष्ट्र_प्रथम", "#विकसित_भारत"],
}
_MAX_FRAMES = 6
_MAX_SUGGESTIONS = 10
_MAX_LINES = 120  # a guard on a very long topic; the card needs the gist, not every line

COLLECTION = "topic_cards"
# Topic stories with no political message (a song, an advert): no card, and not tried again.
SKIPPED_COLLECTION = "topic_cards_skipped"


def stance_for(tenant_slug: str | None) -> str:
    """The BJP's own video is praised; any other party's is answered."""
    return "support" if (tenant_slug or "") == "bjp" else "oppose"


def topic_lines(news_doc: dict) -> list[str]:
    flow = news_doc.get("topic_flow") or {}
    return [str(x).strip() for x in flow.get("transcript_lines") or [] if str(x).strip()]


def is_topic_story(news_doc: dict | None) -> bool:
    return bool(news_doc and (news_doc.get("topic_flow") or {}).get("version") and topic_lines(news_doc))


def _prompt(kind: dict, stance: str, tenant_slug: str | None) -> str:
    text = (PROMPTS_DIR / kind[stance]).read_text(encoding="utf-8").strip()
    return text.replace("{party_name}", OPPONENTS.get(tenant_slug or "", OPPONENTS["congress"]))


def _json(raw: str) -> Any:
    from backend.pipeline.multi_news_generator import _strip_json_response

    try:
        return json.loads(_strip_json_response(raw))
    except (TypeError, ValueError):
        return None


def _clean(text: Any) -> str:
    from backend.pipeline.generator import _strip_ai_tells

    return _strip_ai_tells(str(text or "").strip())


# ---------------------------------------------------------------- step 1: the card

def parse_card_support(raw: str) -> dict[str, Any] | None:
    """The BJP card from sir's Prompt 1: the title and the caption show on the card; the note and the hashtags go to Prompt 2."""
    data = _json(raw)
    if not isinstance(data, dict):
        return None
    title = _clean(data.get("title"))
    caption = _clean(data.get("caption"))
    note = _clean(data.get("note"))
    tags = data.get("hashtags") if isinstance(data.get("hashtags"), list) else []
    hashtags = _unique([t for t in (clean_hashtag(x) for x in tags) if t])[:3]
    if not title or not caption or not note:
        return None
    return {"headline": title, "summary": caption, "note": note, "hashtags": hashtags}


def parse_card(raw: str, stance: str = "oppose") -> dict[str, Any] | None:
    data = _json(raw)
    # A song, poem or advert on a party channel: no story to show (the prompts' "skip").
    if isinstance(data, dict) and data.get("skip") is True:
        return {"skip": True}
    if stance == "support":
        return parse_card_support(raw)
    if not isinstance(data, dict):
        return None
    title = _clean(data.get("JSON_1"))
    content = _clean(data.get("JSON_2"))
    frames = [_clean(f) for f in (data.get("JSON_4") or []) if str(f).strip()][:_MAX_FRAMES]
    if not title or not content or not frames:
        return None
    return {"headline": title, "summary": content, "narrative_frames": frames}


# A state channel often streams the party's national events (a press
# conference at the central office in New Delhi, a rally in another state):
# such a video is national news, not the state's.
_NATIONAL_MARKS = ("नई दिल्ली", "new delhi", "केन्द्रीय कार्यालय", "केंद्रीय कार्यालय", "central office", "राष्ट्रीय अध्यक्ष", "national president")
_STATES = {
    "Uttar Pradesh": ("उत्तर प्रदेश", "uttar pradesh", "यूपी", " up "), "Madhya Pradesh": ("मध्य प्रदेश", "मध्यप्रदेश", "madhya pradesh", " mp "),
    "Punjab": ("पंजाब", "punjab"), "Bihar": ("बिहार", "bihar"), "Bengal": ("बंगाल", "bengal"), "Rajasthan": ("राजस्थान", "rajasthan"),
    "Maharashtra": ("महाराष्ट्र", "maharashtra"), "Gujarat": ("गुजरात", "gujarat"), "Karnataka": ("कर्नाटक", "karnataka"),
    "Tamil Nadu": ("तमिलनाडु", "tamil nadu"), "Kerala": ("केरल", "kerala"), "Delhi": ("दिल्ली", "delhi"), "Haryana": ("हरियाणा", "haryana"),
    "Assam": ("असम", "assam"), "Odisha": ("ओडिशा", "odisha"), "Jharkhand": ("झारखंड", "jharkhand"), "Telangana": ("तेलंगाना", "telangana"),
    "Himachal": ("हिमाचल", "himachal"), "Uttarakhand": ("उत्तराखंड", "uttarakhand"), "Chhattisgarh": ("छत्तीसगढ़", "chhattisgarh"),
}


def national_on_state_channel(title: str, region: str | None) -> bool:
    """A state channel's video that is national news: from New Delhi or the central office, or about another state."""
    t = f" {str(title or '').lower()} "
    if any(m in t for m in _NATIONAL_MARKS):
        return True
    own = next((k for k in _STATES if region and k.lower() in region.lower()), None)
    return any(k != own and any(w in t for w in words) for k, words in _STATES.items())


def is_hindi(text: str) -> bool:
    """Mostly Devanagari: the feed is Hindi, whatever the video's language."""
    letters = [ch for ch in str(text or "") if ch.isalpha()]
    return bool(letters) and sum("\u0900" <= ch <= "\u097f" for ch in letters) / len(letters) >= 0.7


def build_card(*, client, model: str, news_doc: dict) -> dict[str, Any] | None:
    """The RSS-GPT card for one AmbedkarGPT topic-flow story, or None."""
    lines = topic_lines(news_doc)[:_MAX_LINES]
    if not lines:
        return None
    slug = news_doc.get("tenant_slug")
    stance = stance_for(slug)
    if stance == "support":
        user_msg = "TRANSCRIPT (the lines of this topic):\n" + json.dumps({"transcript_lines": lines}, ensure_ascii=False, indent=1)
    else:
        user_msg = "INPUT - (JSON_3):\n" + json.dumps({"JSON_3": lines}, ensure_ascii=False, indent=1)
    for _ in range(3):  # retries for an answer not the JSON asked for, or not in Hindi
        resp = client.chat.completions.create(
            model=model,
            messages=[{"role": "system", "content": _prompt(CARD_PROMPTS, stance, slug)},
                      {"role": "user", "content": user_msg}],
            temperature=0.5,
            max_tokens=4000 if stance == "support" else 2000,
            response_format={"type": "json_object"},
        )
        card = parse_card(resp.choices[0].message.content or "", stance)
        if card and card.get("skip"):
            return {"skip": True, "news_oid": news_doc["_id"], "tenant_slug": slug, "created_at": datetime.now(timezone.utc)}
        if card and not (is_hindi(card["headline"]) and is_hindi(card["summary"])):
            # Punjabi, English or Roman-script Hindi: once more, reminded.
            user_msg += "\n\nWrite the whole answer in Hindi, in the Devanagari script."
            continue
        if card:
            now = datetime.now(timezone.utc)
            return {
                **card,
                "news_oid": news_doc["_id"],
                "tenant_slug": slug,
                "stance": stance,
                "version": CARD_VERSION_PAGES if stance == "support" else CARD_VERSION,
                "published_at": news_doc.get("published_at") or news_doc.get("created_at"),
                "created_at": now,
            }
    return None


# ---------------------------------------------------------------- one video's headlines, told apart

# Each topic of a video gets its own card, written on its own; five topics of one
# speech on delimitation came back as five headlines that all opened with "परिसीमन".
DISTINCT_SYSTEM = """You are given the headlines and summaries of several news cards made from ONE video (Hindi, for a political narrative feed).
Side by side in a feed they look like the same story repeated. Rewrite the headlines so each one is plainly its own story:
- each stays a sharp narrative headline with the card's own angle and punch (its charge, claim or promise), the way the old one was, not a dry fact;
- each must make sense read alone in a feed: say what it is about (the subject, e.g. परिसीमन, may stay, just not at the start of every one);
- lead each with what is particular to its own summary; no two headlines may begin with the same word, and no two may share a phrase of three or more words;
- keep each card's meaning, tone and side; add nothing that is not in its summary;
- a headline that is already distinct from the others may stay as it is;
- Hindi in Devanagari, 5 to 10 words each, no quotation marks, no dashes, no question marks unless the old one had one.
Return only one JSON object: {"headlines": ["...", "..."]} with exactly one headline per card, in the order given."""


def distinct_headlines(*, client, model: str, cards: list[dict]) -> list[str] | None:
    """New headlines, one per card in order, so a video's cards do not read alike; None if the answer is unusable."""
    if len(cards) < 2:
        return None
    user_msg = json.dumps([{"headline": c.get("headline", ""), "summary": str(c.get("summary", ""))[:500]} for c in cards], ensure_ascii=False, indent=1)
    for _ in range(2):
        resp = client.chat.completions.create(
            model=model,
            messages=[{"role": "system", "content": DISTINCT_SYSTEM}, {"role": "user", "content": user_msg}],
            temperature=0.6,
            max_tokens=800,
            response_format={"type": "json_object"},
        )
        data = _json(resp.choices[0].message.content or "")
        heads = [_clean(h).replace("—", ",").replace("–", ",").strip(" \"'") for h in (data or {}).get("headlines", [])] if isinstance(data, dict) else []
        firsts = [h.split()[0] for h in heads if h.split()]
        if len(heads) == len(cards) and all(heads) and all(is_hindi(h) for h in heads) and len(set(firsts)) == len(firsts):
            return heads
    return None


# ---------------------------------------------------------------- how hot a card is (the feed's top story)

HEAT_SYSTEM = """You rate news cards for a BJP social media team's feed (Hindi). The hottest card goes on top, so rate how controversial and politically charged each one is:
3 = a sharp clash: an attack on a rival, an allegation, a scandal, an insult, a fight over religion, the nation, security or a leader's words, a story that starts arguments;
2 = a clear political charge or a pointed claim, but milder;
1 = a political story with little heat: a scheme, a policy, a plain statement, a campaign event;
0 = no controversy at all: sports, greetings, festivals, anniversaries, condolences, awards, weather, routine announcements.
Each card has a number "i". Return only one JSON object mapping every card's number to its score: {"heat": {"1": n, "2": n, ...}}, a whole number 0 to 3 for each."""


def parse_heat(raw: str, n: int) -> list[int | None]:
    """One score per card (0 to 3) by its number 1..n; a card left out or scored oddly gets None (tried again next run)."""
    data = _json(raw or "")
    vals = data.get("heat") if isinstance(data, dict) else None
    if not isinstance(vals, dict):
        return [None] * n
    out = []
    for i in range(1, n + 1):
        v = vals.get(str(i))
        out.append(int(v) if isinstance(v, (int, float)) and not isinstance(v, bool) and 0 <= v <= 3 else None)
    return out


def rate_heat(*, client, model: str, cards: list[dict]) -> list[int | None]:
    user_msg = json.dumps([{"i": k, "headline": c.get("headline", ""), "summary": str(c.get("summary", ""))[:200]} for k, c in enumerate(cards, 1)], ensure_ascii=False)
    resp = client.chat.completions.create(
        model=model,
        messages=[{"role": "system", "content": HEAT_SYSTEM}, {"role": "user", "content": user_msg}],
        temperature=0.2,
        max_tokens=600,
        response_format={"type": "json_object"},
    )
    return parse_heat(resp.choices[0].message.content or "", len(cards))


# ---------------------------------------------------------------- the speaker

SPEAKER_SYSTEM = """You are given an Indian political party's YouTube channel, the title of one of its videos, the opening of its transcript and lines from its topics.
Name the main speaker: the leader who holds the press conference or gives the speech. If several people speak, the most senior or most prominent one. Not the host, anchor or moderator.
How to tell who it is, from what is there only:
- a name in the title, or an anchor's introduction ("... जी से आग्रह करती हूँ", "स्वागत है ...");
- the video's description, when it credits the words to someone ("... - प्रधानमंत्री श्री नरेन्द्र मोदी", "...: मुख्यमंत्री श्री @myogiadityanath",
  "-श्रीमती सुप्रिया श्रीनेत जी, राष्ट्रीय प्रवक्ता"). A person the description only mentions, quotes about or attacks ("गृह मंत्री अमित शाह ने कहा ...",
  "अमित शाह, यह BJP का दफ्तर नहीं है") is NOT the speaker;
- the speaker naming himself or herself;
- the speaker stating an office that only one person holds, read with the channel (these are who hold them now):
  प्रधानमंत्री (Prime Minister) = नरेंद्र मोदी / Narendra Modi; गृह मंत्री (Home Minister) = अमित शाह / Amit Shah; रक्षा मंत्री = राजनाथ सिंह / Rajnath Singh;
  उत्तर प्रदेश के मुख्यमंत्री (on a UP channel, "मुख्यमंत्री के नाते", "मेरी सरकार") = योगी आदित्यनाथ / Yogi Adityanath;
  मध्य प्रदेश के मुख्यमंत्री (on an MP channel) = मोहन यादव / Mohan Yadav;
  लोकसभा में नेता प्रतिपक्ष (Leader of Opposition) = राहुल गांधी / Rahul Gandhi; कांग्रेस अध्यक्ष = मल्लिकार्जुन खड़गे / Mallikarjun Kharge;
  समाजवादी पार्टी के अध्यक्ष = अखिलेश यादव / Akhilesh Yadav; जन सुराज के सूत्रधार (on the Jan Suraaj channel) = प्रशांत किशोर / Prashant Kishor.
If none of these makes it certain (a narrator's explainer, a news report, people in the street, a voice with no name or office), answer with empty strings. Never guess from style or topic alone.
"anchor": true when no leader can be named and the words are mostly an anchor's, presenter's, reporter's or narrator's (a news bulletin, an explainer, a host talking to the camera); otherwise false. A leader you name is never the anchor.
Return only one JSON object: {"hi": "the name in Hindi (Devanagari), with no honorific like श्री or जी", "en": "the name in English, with no honorific", "anchor": false}"""


def find_speaker(*, client, model: str, title: str, lines: list[str], channel: str = "", more: list[str] | None = None,
                 description: str = "") -> dict[str, str]:
    """
    {"hi", "en", "anchor"}: the video's main speaker from its channel, title, description and transcript, or empty
    strings; "anchor" is True when nobody is named and an anchor, reporter or narrator does the talking.
    """
    if not title and not lines:
        return {"hi": "", "en": "", "anchor": False}
    desc = f"\nVideo description:\n{description[:1500]}\n" if description.strip() else ""
    user_msg = (f"Channel: {channel or '(unknown)'}\nVideo title: {title or '(unknown)'}\n{desc}\nOpening of the transcript:\n"
                + "\n".join(lines[:25]) + ("\n\nLines from its topics:\n" + "\n".join((more or [])[:60]) if more else ""))
    resp = client.chat.completions.create(
        model=model,
        messages=[{"role": "system", "content": SPEAKER_SYSTEM}, {"role": "user", "content": user_msg}],
        temperature=0,
        max_tokens=200,
        response_format={"type": "json_object"},
    )
    data = _json(resp.choices[0].message.content or "")
    data = data if isinstance(data, dict) else {}
    clean = lambda v: re.sub(r"^(श्री|श्रीमती|डॉ\.?|Shri|Smt\.?|Dr\.?)\s+|\s+जी$", "", str(v or "").strip()).strip()[:60]
    hi, en = clean(data.get("hi")), clean(data.get("en"))
    return {"hi": hi, "en": en, "anchor": not hi and data.get("anchor") is True}


# ---------------------------------------------------------------- step 2: a post

def frame_for(frames: list[str], written_before: int) -> tuple[int, str]:
    """The frame for the next post: in order, looping back to the first."""
    index = written_before % len(frames)
    return index, frames[index]


def clean_hashtag(raw: str) -> str:
    """One hashtag: a leading #, words joined by underscores, no punctuation."""
    text = str(raw or "").strip().lstrip("#").strip()
    text = re.sub(r"[।.,!?;:\"'“”‘’()\[\]{}]", "", text)
    text = re.sub(r"[\s\-–—]+", "_", text).strip("_")
    return f"#{text}" if text else ""


def _unique(tags: list[str]) -> list[str]:
    out: list[str] = []
    for tag in tags:
        if tag and tag.lower() not in {t.lower() for t in out}:
            out.append(tag)
    return out


def _lines_of(value: Any) -> list[str]:
    """One or two lines, from a list or from text with line breaks."""
    items = value if isinstance(value, list) else str(value or "").split("\n")
    return [s for s in (_clean(x) for x in items) if s]


def parse_post_pages(raw: str) -> dict[str, Any] | None:
    """
    A BJP post from sir's Prompt 2: page 1 (the opening couplet, the hook, three hashtags) and
    page 2 (the title, four pointers, the conclusion). None when a part is missing, so the
    caller asks again.
    """
    data = _json(raw)
    if not isinstance(data, dict):
        return None
    p1 = data.get("page1") if isinstance(data.get("page1"), dict) else {}
    p2 = data.get("page2") if isinstance(data.get("page2"), dict) else {}
    couplet = _lines_of(p1.get("couplet"))[:2]
    hook = _clean(p1.get("hook"))
    title = _clean(p2.get("title"))
    pointers = _lines_of(p2.get("pointers"))[:4]
    conclusion = _lines_of(p2.get("conclusion"))[:2]
    as_list = lambda v: v if isinstance(v, list) else []  # noqa: E731
    raw_tags = [*as_list(p1.get("hashtags")), *as_list(p2.get("hashtags"))]
    hashtags = _unique([t for t in (clean_hashtag(x) for x in raw_tags) if t])[:3]
    if not couplet or not hook or not title or len(pointers) < 3 or not conclusion:
        return None
    return {
        "couplet": "\n".join(couplet),
        "hook": hook,
        "hashtags": hashtags,
        "more_hashtags": hashtags,
        "pages": {"title": title, "pointers": pointers, "conclusion": conclusion},
        # The first page's card: the hook is its supporting line.
        "card": {"kicker": "", "sub": hook[:80], "hook": hook, "chips": [], "highlight": ""},
    }


def parse_post(raw: str) -> dict[str, Any] | None:
    data = _json(raw)
    if isinstance(data, dict) and isinstance(data.get("page1"), dict):
        return parse_post_pages(raw)
    if isinstance(data, dict) and isinstance(data.get("JSON_5"), dict):
        data = data["JSON_5"]
    if not isinstance(data, dict):
        return None
    couplet = _clean(data.get("couplet"))
    post = _clean(data.get("post"))
    if not couplet or not post:
        return None
    more = data.get("more_hashtags") if isinstance(data.get("more_hashtags"), list) else []
    return {
        "couplet": couplet,
        "post": post,
        "hashtag": clean_hashtag(data.get("hashtag") or ""),
        "more_hashtags": [t for t in (clean_hashtag(x) for x in more) if t],
        "card": parse_image_card(data.get("card"), post),
    }


def parse_image_card(raw: Any, post: str) -> dict[str, Any]:
    """
    The image card's extra words (frontend utils/postImage.js): a kicker, a
    supporting line, up to two "A -> B" chips and the phrase to colour. Each is
    optional; anything malformed is dropped rather than failing the post. The
    highlight is kept only if it really is in the post.
    """
    card = raw if isinstance(raw, dict) else {}
    chips = []
    for pair in card.get("chips") if isinstance(card.get("chips"), list) else []:
        if isinstance(pair, (list, tuple)) and len(pair) == 2 and all(str(x).strip() for x in pair):
            chips.append([str(pair[0]).strip()[:24], str(pair[1]).strip()[:24]])
    highlight = str(card.get("highlight") or "").strip()
    return {
        "kicker": _clean(card.get("kicker"))[:28],
        "sub": _clean(card.get("sub"))[:60],
        "chips": chips[:2],
        "highlight": highlight if highlight and highlight in post else "",
        # What the other party claimed, for the opposition card's "their claim" half.
        "claim": _clean(card.get("claim")).strip(" \"'“”‘’")[:110],
    }


def starting_hashtags(parts: dict[str, Any]) -> list[str]:
    """The event's hashtag, then the BJP's two. A two page post has its own three (sir's Prompt 2)."""
    if parts.get("pages"):
        return list(parts.get("hashtags") or [])
    return _unique([parts.get("hashtag") or "", *DEFAULT_HASHTAGS])


def suggested_hashtags(parts: dict[str, Any], stance: str) -> list[str]:
    """What the editor offers: the model's for the topic, then the party's standing ones."""
    return _unique([*(parts.get("more_hashtags") or []), *DEFAULT_HASHTAGS, *SUGGEST.get(stance, SUGGEST["support"])])[:_MAX_SUGGESTIONS]


def compose_pages(parts: dict[str, Any], hashtags: list[str] | None = None) -> str:
    """
    A two page post as shown and shared, with no labels: the couplet and the hook (page 1), then the
    title, the four pointers and the conclusion (page 2), the hashtags once at the end.
    """
    pg = parts.get("pages") or {}
    tags = hashtags if hashtags is not None else list(parts.get("hashtags") or [])
    blocks = [
        parts.get("couplet") or "",
        parts.get("hook") or "",
        "\n".join([pg.get("title") or "", *(f"• {p}" for p in pg.get("pointers") or [])]).strip(),
        "\n".join(pg.get("conclusion") or []),
    ]
    blocks = [b for b in blocks if b]
    if tags:
        blocks.append(" ".join(tags))
    return "\n\n".join(blocks)


def compose(parts: dict[str, Any], hashtags: list[str] | None = None) -> str:
    """The post as shown and shared: couplet, post, hashtags."""
    if parts.get("pages"):
        return compose_pages(parts, hashtags)
    tags = hashtags if hashtags is not None else ([parts["hashtag"]] if parts.get("hashtag") else [])
    blocks = [b for b in (parts.get("couplet"), parts.get("post")) if b]
    if tags:
        blocks.append(" ".join(tags))
    return "\n\n".join(blocks)


def write_post_pages(*, client, model: str, note: str, hashtags: list[str], tenant_slug: str | None) -> dict[str, Any] | None:
    """A BJP post from its card's detailed note and hashtags (sir's Prompt 2): two pages."""
    user_msg = "INPUT (stage 1 output):\n" + json.dumps({"detailed_note": note, "hashtags": list(hashtags or [])}, ensure_ascii=False, indent=1)
    resp = client.chat.completions.create(
        model=model,
        messages=[{"role": "system", "content": _prompt(POST_PROMPTS, "support", tenant_slug)},
                  {"role": "user", "content": user_msg}],
        temperature=0.8,
        max_tokens=1500,
        response_format={"type": "json_object"},
    )
    parts = parse_post_pages(resp.choices[0].message.content or "")
    if parts and not hashtags:
        return parts
    if parts and hashtags and not parts["hashtags"]:
        # The model returned no hashtags: the card's own (sir's Prompt 2 uses those of stage 1).
        parts["hashtags"] = _unique([clean_hashtag(h) for h in hashtags if clean_hashtag(h)])[:3]
        parts["more_hashtags"] = list(parts["hashtags"])
    return parts


def write_post(*, client, model: str, lines: list[str], frame: str, stance: str, tenant_slug: str | None) -> dict[str, Any] | None:
    user_msg = "INPUTS - (JSON_3) + (JSON_4):\n" + json.dumps({"JSON_3": lines[:_MAX_LINES], "JSON_4": frame}, ensure_ascii=False, indent=1)
    # A BJP card from before the two prompts (it has frames) is written by the frames prompt.
    kind = "support_frames" if stance == "support" else stance
    resp = client.chat.completions.create(
        model=model,
        messages=[{"role": "system", "content": _prompt(POST_PROMPTS, kind, tenant_slug)},
                  {"role": "user", "content": user_msg}],
        temperature=0.8,
        max_tokens=1500,
        response_format={"type": "json_object"},
    )
    return parse_post(resp.choices[0].message.content or "")
