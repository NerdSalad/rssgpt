"""A story with no named speaker whose words are an anchor's says "Anchor"; a name always wins."""
from types import SimpleNamespace

from backend.services import topic_flow as tf
from backend.services.news_service import _speaker


def _client(reply: str):
    msg = SimpleNamespace(content=reply)
    resp = SimpleNamespace(choices=[SimpleNamespace(message=msg)])
    return SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=lambda **kw: resp)))


def test_find_speaker_reads_the_anchor_flag():
    ask = lambda reply: tf.find_speaker(client=_client(reply), model="m", title="t", lines=["x"])
    assert ask('{"hi": "", "en": "", "anchor": true}') == {"hi": "", "en": "", "anchor": True}
    # a named leader is never the anchor, whatever the model says
    assert ask('{"hi": "श्री राहुल गांधी", "en": "Rahul Gandhi", "anchor": true}') == {"hi": "राहुल गांधी", "en": "Rahul Gandhi", "anchor": False}
    assert ask('{"hi": "", "en": ""}')["anchor"] is False


def test_the_feed_shows_the_anchor_only_when_nobody_is_named():
    assert _speaker({"rss_card": {"speaker": {"hi": "", "en": ""}, "speaker_anchor": True}}) == {"hi": "एंकर", "en": "Anchor", "anchor": True}
    named = {"rss_card": {"speaker": {"hi": "अमित शाह", "en": "Amit Shah"}, "speaker_anchor": True}}
    assert _speaker(named) == {"hi": "अमित शाह", "en": "Amit Shah"}
    assert _speaker({"rss_card": {"speaker": {"hi": "", "en": ""}}}) is None
