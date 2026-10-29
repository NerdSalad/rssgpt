"""
RSS-GPT's side of the narrative.

This backend is ported from AmbedkarGPT, where the BJP is the opposition and
the writer speaks for Congress or the Samajwadi Party. RSS-GPT reverses that:
the writer speaks for the BJP, and Congress / Samajwadi are the opposition.
Every place the code (not the prompts) encodes whose side a post is on reads
from here, so the switch is in one file.
"""

from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path

from backend.core.config import settings

# The party every RSS-GPT account belongs to (signup locks it).
OWN_PARTY_SLUG = (os.getenv("RSSGPT_OWN_PARTY") or "bjp").strip().lower()
OWN_PARTY_NAME = "Bharatiya Janata Party"

# Whose transcripts ground a post's ideology. A story from any feed is argued
# with the own party's material, never with the channel the story came from.
RAG_TENANT = (os.getenv("RSSGPT_RAG_TENANT") or OWN_PARTY_SLUG).strip().lower()

# News is produced by AmbedkarGPT's pipeline. RSS-GPT reads it from that
# database (read-only) while users, sessions and posts live in its own.
NEWS_DATABASE = (os.getenv("NEWS_MONGODB_DATABASE") or settings.mongodb_database).strip()

# Research findings are labelled by which side they help. "Ours" is what a post
# leads with; "theirs" may only constrain it.
OUR_STANCE = "SUPPORTS_RULING"
THEIR_STANCE = "SUPPORTS_OPPOSITION"

# Default post language when the client does not ask for one.
DEFAULT_LANGUAGE = "hi"

# Leader voices the client can pick (slug -> how the prompt names them).
# Mirrors frontend/src/data/leaders.js. The model is told to write in the
# style of the leader's public speech, never to invent quotes from them.
VOICES = {
    "hedgewar": "Dr. K. B. Hedgewar, founder of the RSS",
    "golwalkar": "M. S. Golwalkar, 2nd Sarsanghchalak",
    "deoras": "M. D. Deoras, 3rd Sarsanghchalak",
    "rajendra-singh": "Rajendra Singh, 4th Sarsanghchalak",
    "sudarshan": "K. S. Sudarshan, 5th Sarsanghchalak",
    "bhagwat": "Dr. Mohan Bhagwat, Sarsanghchalak",
    "modi": "Narendra Modi, Prime Minister",
    "yogi": "Yogi Adityanath, Chief Minister of Uttar Pradesh",
    "sushma": "Sushma Swaraj, former External Affairs Minister",
    "trivedi": "Dr. Sudhanshu Trivedi, BJP spokesperson",
    "patra": "Dr. Sambit Patra, BJP spokesperson",
    "vajpayee": "Atal Bihari Vajpayee, former Prime Minister",
    "rajnath": "Rajnath Singh, Defence Minister",
    "gadkari": "Nitin Gadkari, Road Transport and Highways Minister",
    "shah": "Amit Shah, Home Minister",
}

# The writer profile every generation starts from, before the user's party,
# role, region, tone, platform and voice are applied. Replaces AmbedkarGPT's
# default profile, whose fields are written for the opposite side.
# TODO(prompts): tune alongside the RSS-GPT post prompts.
DEFAULT_PROFILE = {
    "user_role": "BJP karyakarta",
    "political_party": OWN_PARTY_NAME,
    "party_position": "",
    "tone": "Proud, warm and direct",
    "target_audience": "Voters, karyakartas and supporters, many reading in Hindi first",
    "primary_focus": "What the story means for the nation and for the reader's own area",
    "language": "Hindi",
    "formality_level": "Simple, everyday words; short sentences",
    "include_statistics": "Yes, when the source material gives them",
    "call_to_action": "Share, take part, and stand with the work being done",
    "hashtags": "Three to five clear hashtags",
    "target_platform": "X",
    "regional_context": "National (India)",
    "content_length": "Two short paragraphs, unless the platform limit asks for less",
    "engagement_style": "Confident statements and a closing line people can repeat",
    "emotional_appeal": "Pride, hope and resolve",
}

# Client platform ids -> the label the generator's length table knows.
PLATFORMS = {"x": "X", "instagram": "Instagram", "whatsapp": "WhatsApp", "facebook": "Facebook", "reddit": "Reddit"}

# Client tone ids -> the tone phrase put in the profile.
TONES = {
    "informative": "Informative",
    "inspiring": "Inspiring",
    "assertive": "Assertive",
    "conversational": "Conversational",
}


# Where stories come from (the YouTube videos, their titles and links) is
# internal. It is shown only in local development; everywhere else the API
# leaves it out of every response. RSSGPT_SHOW_SOURCES=true forces it on.
_LOCAL_ENVS = {"development", "dev", "local", "test", "testing"}


def show_sources() -> bool:
    forced = (os.getenv("RSSGPT_SHOW_SOURCES") or "").strip().lower()
    if forced in {"1", "true", "yes", "on"}:
        return True
    if forced in {"0", "false", "no", "off"}:
        return False
    return settings.app_env.strip().lower() in _LOCAL_ENVS


def public_generation_meta(meta: dict | None) -> dict | None:
    """generation_meta as the client may see it: no source videos outside dev."""
    if not meta or show_sources():
        return meta
    out = {k: v for k, v in meta.items() if k not in {"retrieval_snapshot", "news_query_text"}}
    context = out.get("context")
    if isinstance(context, dict):
        out["context"] = {
            **context,
            "opposition_record": [
                {k: v for k, v in row.items() if k not in {"video_title", "video_link"}}
                for row in context.get("opposition_record") or []
                if isinstance(row, dict)
            ],
        }
    return out


# A voice with a studied style guide (prompts/voices/<slug>.txt, built from
# the leader's own speeches) gets it in full; the others get the one line.
_VOICE_GUIDES = Path(__file__).resolve().parent / "prompts" / "voices"


@lru_cache(maxsize=None)
def _voice_guide(slug: str) -> str:
    path = _VOICE_GUIDES / f"{slug}.txt"
    return path.read_text(encoding="utf-8").strip() if path.is_file() else ""


def voice_instruction(slug: str | None) -> str:
    """Profile line for the chosen leader voice, or "" for none."""
    slug = (slug or "").strip().lower()
    who = VOICES.get(slug)
    if not who:
        return ""
    line = (
        f"Write in the speaking style of {who}: their rhythm, vocabulary and way of "
        "framing an issue. Do not quote them or attribute any statement to them."
    )
    guide = _voice_guide(slug)
    return f"{line}\n\n{guide}" if guide else line
