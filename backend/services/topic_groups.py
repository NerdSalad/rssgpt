"""
The Topics page (local trial, not live): the feed's hot stories of the last three days, grouped
by issue, each group with a rhyming name. Two passes per side (BJP, opposition): a short label for
every story, then one call that merges the labels into topics and names them.
"""
from __future__ import annotations

import json

LABEL_SYSTEM = """You are given Indian political news stories, each with a number "i", a headline and a summary.
For each story write a short label (2 to 4 words, Hindi) naming the subject it is about: the bill, statement, scheme, incident or dispute,
e.g. "जिन्ना बयान", "वोट चोरी", "महिला आरक्षण", "परिसीमन", "धर्मांतरण गिरोह", "पंजाब नशा".
Use the broadest name that still tells the subject apart from the others: every story on women's reservation gets "महिला आरक्षण",
not "सपा का महिला आरक्षण विरोध". Stories on the same subject must get exactly the same label. Name the subject, not the speaker or the day.
Return only one JSON object mapping each number to its label: {"1": "...", "2": "...", ...}"""

GROUP_SYSTEM = """You are given subject labels from Indian political news of the last three days, each with a number "k",
how many stories carry it ("n") and one or two example headlines. All are from the {side} side.
1. Merge generously: labels on the same subject (the same bill, statement, scheme, incident or dispute, whatever the angle) are one topic.
   Aim for topics of three or more stories; a label stays alone only when no other label shares its subject. Never a catch-all like "politics" or "others".
2. Give every topic a Hindi name: one punchy line in two halves (4 to 9 words in all) whose last words truly rhyme
   (प्यार / इनकार, शोर / ज़ोर, झूठ / लूट), in plain everyday words whose meaning is clear at once; no made-up words, no question marks.
   e.g. "जिन्ना से प्यार, देश से इनकार", "वोट चोरी का शोर, हार का ज़ोर".
   Name the party or leader involved when the stories do (कांग्रेस, सपा, जन सुराज, राहुल, अखिलेश, प्रशांत किशोर, मोदी, योगी ...). Name the topic after its sharpest clash.
   {tone}
   The name always speaks for the BJP: never repeat a charge against the BJP or its governments as if it were true.
   Never target a religion, caste or community as a whole.
Every label goes in exactly one topic. Return only one JSON object:
{{"topics": [{{"name": "...", "keys": [1, 4, 9]}}, ...]}}"""

TONE = {
    "bjp": "These are the BJP's own stories: the name always praises the BJP, its leaders or its governments (their work, stand, strength or win); "
           "an opponent may appear only as the one who loses to it, never as the subject.",
    "opposition": "These are the opposition's attacks with the BJP's answer: the name always runs down the opposition party or leader (their lies, drama, "
                  "double standards or failure). It never casts a BJP government, chief minister, police or leader as the one at fault "
                  "(not \"सवालों से भागते मुख्यमंत्री\").",
}


NAME_SYSTEM = """You name topics for the BJP's social media team. Each topic has a number "t" and the headlines of its stories,
written from the BJP's side. All topics are from the {side} side.
For each topic write a Hindi name: one punchy line in two halves (4 to 9 words in all) whose last words truly rhyme
(प्यार / इनकार, शोर / ज़ोर, झूठ / लूट), in plain everyday words whose meaning is clear at once; no made-up words, no question marks.
e.g. "जिन्ना से प्यार, देश से इनकार", "वोट चोरी का शोर, हार का ज़ोर".
Name the party or leader involved when the headlines do (कांग्रेस, सपा, जन सुराज, राहुल, अखिलेश, प्रशांत किशोर, मोदी, योगी ...), after the sharpest clash.
{tone}
The name always speaks for the BJP: never repeat a charge against the BJP, its governments, chief ministers, police or schemes as if it were true
(not "5 किलो राशन से पेट नहीं भरता", not "सवालों से भागते मुख्यमंत्री"). Never target a religion, caste or community as a whole.
Return only one JSON object mapping each topic number to its name: {{"1": "...", "2": "...", ...}}"""

NAME_BATCH = 25


def parse_labels(raw: str, n: int) -> list[str | None]:
    """Labels for stories 1..n from {"1": "..."}; a missing or empty one is None."""
    try:
        data = json.loads(raw)
    except (TypeError, ValueError):
        return [None] * n
    if not isinstance(data, dict):
        return [None] * n
    out = []
    for i in range(1, n + 1):
        v = data.get(str(i))
        out.append(v.strip() if isinstance(v, str) and v.strip() else None)
    return out


def parse_groups(raw: str, n: int) -> list[dict]:
    """[{"name", "keys"}] with keys in 1..n, each key in one topic only; nameless or empty topics dropped."""
    try:
        data = json.loads(raw)
    except (TypeError, ValueError):
        return []
    topics = data.get("topics") if isinstance(data, dict) else None
    if not isinstance(topics, list):
        return []
    seen: set[int] = set()
    out = []
    for t in topics:
        if not isinstance(t, dict) or not isinstance(t.get("name"), str) or not t["name"].strip():
            continue
        keys = [k for k in (t.get("keys") or []) if isinstance(k, int) and not isinstance(k, bool) and 1 <= k <= n and k not in seen]
        if keys:
            seen.update(keys)
            out.append({"name": t["name"].strip(), "keys": keys})
    return out


def _ask(client, model: str, system: str, user: str, max_tokens: int) -> str:
    resp = client.chat.completions.create(
        model=model,
        messages=[{"role": "system", "content": system}, {"role": "user", "content": user}],
        temperature=0.3,
        max_tokens=max_tokens,
        response_format={"type": "json_object"},
    )
    return resp.choices[0].message.content or ""


def label_stories(*, client, model: str, rows: list[dict]) -> list[str | None]:
    user = json.dumps([{"i": k, "headline": r.get("headline", ""), "summary": str(r.get("summary") or "")[:200]}
                       for k, r in enumerate(rows, 1)], ensure_ascii=False)
    return parse_labels(_ask(client, model, LABEL_SYSTEM, user, min(40 * len(rows) + 200, 8000)), len(rows))


def group_labels(*, client, model: str, side: str, labels: list[dict]) -> list[dict]:
    """labels: [{"label", "n", "examples"}]; returns [{"name", "keys"}] with keys 1-based into labels."""
    user = json.dumps([{"k": k, "label": x["label"], "n": x["n"], "examples": x["examples"]}
                       for k, x in enumerate(labels, 1)], ensure_ascii=False)
    system = GROUP_SYSTEM.format(side="BJP" if side == "bjp" else "opposition (Congress, Samajwadi Party, Jan Suraaj)", tone=TONE[side])
    return parse_groups(_ask(client, model, system, user, min(30 * len(labels) + 1500, 8000)), len(labels))


def name_topics(*, client, model: str, side: str, topics: list[list[str]]) -> list[str | None]:
    """topics: each topic's headlines (hottest first); returns a rhyming name per topic, None where none came back."""
    system = NAME_SYSTEM.format(side="BJP" if side == "bjp" else "opposition (Congress, Samajwadi Party, Jan Suraaj)", tone=TONE[side])
    names: list[str | None] = []
    for i in range(0, len(topics), NAME_BATCH):
        batch = topics[i:i + NAME_BATCH]
        user = json.dumps([{"t": k, "headlines": h[:4]} for k, h in enumerate(batch, 1)], ensure_ascii=False)
        names += parse_labels(_ask(client, model, system, user, 60 * len(batch) + 200), len(batch))
    return names

