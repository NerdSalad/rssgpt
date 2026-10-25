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
    "vajpayee": "Atal Bihari Vajpayee, first BJP President",
    "rajnath": "Rajnath Singh, former BJP President",
    "gadkari": "Nitin Gadkari, former BJP President",
    "shah": "Amit Shah, former BJP President",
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
PLATFORMS = {"x": "X", "instagram": "Instagram", "whatsapp": "WhatsApp", "facebook": "Facebook"}

# Client tone ids -> the tone phrase put in the profile.
TONES = {
    "informative": "Informative",
    "inspiring": "Inspiring",
    "assertive": "Assertive",
    "conversational": "Conversational",
}


def voice_instruction(slug: str | None) -> str:
    """Profile line for the chosen leader voice, or "" for none."""
    who = VOICES.get((slug or "").strip().lower())
    if not who:
        return ""
    return (
        f"Write in the speaking style of {who}: their rhythm, vocabulary and way of "
        "framing an issue. Do not quote them or attribute any statement to them."
    )
