"""
A swayamsevak's post on one Sangh story (rssgpt.sangh_news).

Separate from the party writer on purpose: no party corpus, no party prompts, no
leader voices. The model gets the story, the speaker's quote and the stretch of
the speech around it (the story's stored "context"), and
prompts/sangh_post_system.txt.

The feed is not political. National questions may be discussed; parties,
elections and politicians may not. The prompt says so and POLITICAL checks it:
a draft that names one is asked again once, then refused.
"""

from __future__ import annotations

import json
import logging
import re
from pathlib import Path
from typing import Any, Optional

from openai import OpenAI

from backend.pipeline.generator import (
    _LANGUAGE_INSTRUCTIONS,
    _danda_normalise,
    _platform_char_limit,
    _strip_ai_tells,
    _strip_special_tokens,
)

_log = logging.getLogger(__name__)

PROMPT_NAME = "sangh_post_system.txt"

# Parties, elections and politicians. Government, policy and national questions
# are allowed ("thoda bahut"); these are not.
POLITICAL = re.compile(
    r"भाजपा|बीजेपी|भारतीय जनता पार्टी|कांग्रेस|काँग्रेस|समाजवादी पार्टी|बहुजन समाज पार्टी|बसपा|आम आदमी पार्टी|"
    r"तृणमूल|राजनीतिक दल|राजनैतिक दल|पार्टी|विपक्ष|चुनाव|मतदान|मतदाता|वोट|"
    r"मोदी|राहुल गांधी|सोनिया|अमित शाह|केजरीवाल|ममता|अखिलेश|मायावती|नीतीश|योगी आदित्यनाथ|"
    r"\bBJP\b|\bCongress\b|\bAAP\b|\bTMC\b|\bINC\b|election|\bvote|\bparty\b|opposition|Modi|Rahul Gandhi",
    re.IGNORECASE,
)

FORMAT_RULES = (
    "OUTPUT FORMAT: plain text, no labels. First the couplet, its two lines one under the other "
    "(no title above it). Blank line. The post body. Blank line. One line of Hindi hashtags (none for Reddit). "
    "No markdown, no quotation of these instructions."
)


def political_words(text: str) -> list[str]:
    return sorted({m.group(0) for m in POLITICAL.finditer(text or "")} | {m.group(0) for m in NAMED.finditer(text or "")})


# Nobody named, no office and no programme: the narratives are the Sangh's
# thought, never a report of who said what where.
NAMED = re.compile(
    r"सरसंघचालक|सरकार्यवाह|संघचालक|प्रचार\s*प्रमुख|भागवत|होसबा?ले|आंबेकर|अंबेकर|कृष्ण\s*गोपाल|"
    r"उद्बोधन|भाषण|संबोधन|प्रेस\s*वार्ता|पत्रकार\s*वार्ता|व्याख्यान|समारोह"
)


def _system_prompt(prompts_dir: Path, profile: dict[str, Any], language: str, refinement_note: Optional[str]) -> str:
    system = (prompts_dir / PROMPT_NAME).read_text(encoding="utf-8").strip()
    system = f"{system}\n\n{FORMAT_RULES}"
    platform = str(profile.get("target_platform") or "")
    if platform.strip().lower() == "reddit":
        system = (
            "PLATFORM FORMAT - Reddit: the first line is the post's title, under 300 characters. "
            "Then two to four short paragraphs. No hashtags anywhere.\n\n---\n\n" + system
        )
    limit = _platform_char_limit(profile)
    if limit:
        system = (
            f"CRITICAL LENGTH LIMIT - the post goes to {platform}, which accepts at most {limit} "
            f"characters in total, hashtags included. Stay under {limit}. Never end mid-sentence.\n\n---\n\n" + system
        )
    lang = _LANGUAGE_INSTRUCTIONS.get(language or "hi", "")
    if lang:
        system = f"CRITICAL LANGUAGE OVERRIDE:\n{lang}\n\n---\n\n{system}"
    if refinement_note and refinement_note.strip():
        system += f"\n\n---\n\nREFINEMENT INSTRUCTION: The user wants this change: {refinement_note.strip()}"
    return system


def story_payload(doc: dict[str, Any]) -> dict[str, Any]:
    published = doc.get("published_at")
    return {
        "headline": doc.get("headline") or "",
        "subheadline": doc.get("description") or "",
        "summary": doc.get("summary") or "",
        # Who said it, their office and the programme are left out: the post
        # speaks the idea as the Sangh's own thought and names no one.
        "quote": doc.get("quote") or "",
        "date": published.date().isoformat() if hasattr(published, "date") else "",
    }


def _drop_title(text: str) -> str:
    """The post opens with its couplet: a one-line title the model adds above it goes."""
    blocks = [b for b in re.split(r"\n\s*\n", text.strip()) if b.strip()]
    if len(blocks) >= 3 and "\n" not in blocks[0].strip() and blocks[1].strip().count("\n") == 1:
        return "\n\n".join(blocks[1:])
    return text


COUPLET_LINE_WORDS = 12
# A couplet with a line under this many words reads as a bare slogan ("सत्य पर टिके रहें,
# धर्म पर टिके रहें"), not the full rhyming couplet the card is made for: it is asked again once.
COUPLET_MIN_WORDS = 6


def thin_couplet(text: str) -> bool:
    """True unless the post opens with two lines of COUPLET_MIN_WORDS words or more."""
    first = re.split(r"\n\s*\n", (text or "").strip())[0]
    lines = [ln for ln in first.splitlines() if ln.strip()]
    return len(lines) != 2 or any(len(ln.split()) < COUPLET_MIN_WORDS for ln in lines)


def join_couplet(text: str) -> str:
    """
    The couplet's two lines in one block. The model sometimes puts a blank line between
    them; the first block alone was then taken as the couplet, so the card showed half of
    it and the post's words opened with the other half. Two one-line blocks of a few words
    each, followed by the words, are one couplet.
    """
    blocks = [b.strip() for b in re.split(r"\n\s*\n", (text or "").strip()) if b.strip()]
    if len(blocks) < 3:
        return text
    a, b = blocks[0], blocks[1]
    short = lambda s: "\n" not in s and not s.startswith("#") and len(s.split()) <= COUPLET_LINE_WORDS  # noqa: E731
    if short(a) and short(b):
        return "\n\n".join([f"{a}\n{b}", *blocks[2:]])
    return text


def generate_sangh_post(
    *,
    client: OpenAI,
    model: str,
    prompts_dir: Path,
    story: dict[str, Any],
    profile: dict[str, Any],
    language: str = "hi",
    temperature: float = 0.7,
    refinement_note: Optional[str] = None,
    previous_post: Optional[str] = None,
) -> str:
    """The post text, or "" if every draft named a party, an election or a politician."""
    system = _system_prompt(prompts_dir, profile, language, refinement_note)
    payload: dict[str, Any] = {
        "settings": profile,
        "story": story_payload(story),
        # What was said around the quote, for grounding. Facts come only from here and the story.
        "speech_excerpt": str(story.get("context") or "")[:6000],
    }
    if previous_post:
        payload["previous_post"] = previous_post
    messages = [
        {"role": "system", "content": system},
        {"role": "user", "content": json.dumps(payload, ensure_ascii=False, default=str)},
    ]
    for attempt in range(2):
        resp = client.chat.completions.create(
            model=model, messages=messages, temperature=temperature, max_tokens=2000
        )
        text = _strip_ai_tells(_strip_special_tokens(resp.choices[0].message.content or "")).strip()
        if language.startswith("hi"):
            text = _danda_normalise(text)
        text = join_couplet(_drop_title(text))
        hits = political_words(text)
        if text and not hits and thin_couplet(text) and attempt == 0:
            _log.info("sangh post couplet too thin; asking again")
            messages += [
                {"role": "assistant", "content": text},
                {
                    "role": "user",
                    "content": (
                        "The couplet is too short. Write it again as a full rhyming couplet: two lines, "
                        "each of 7 to 12 words, ending in rhyming words, with a rhythm a crowd can repeat. "
                        "Keep the rest of the post."
                    ),
                },
            ]
            continue
        if text and not hits:
            return text
        _log.warning("sangh post attempt %d named %s; asking again", attempt + 1, hits)
        messages += [
            {"role": "assistant", "content": text},
            {
                "role": "user",
                "content": (
                    f"This draft uses {', '.join(hits) or 'nothing usable'}. Rewrite it without any party, "
                    "election, vote, opposition or politician, in name, hint or hashtag. Keep the rest."
                ),
            },
        ]
    return ""
