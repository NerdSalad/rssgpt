"""The opposition post's card carries the other party's claim (services/topic_flow.parse_image_card)."""
from backend.services import topic_flow as tf


def test_claim_is_kept_trimmed_and_unquoted():
    card = tf.parse_image_card({"claim": ' “परिसीमन से यूपी की सीटें घटेंगी” '}, "पोस्ट")
    assert card["claim"] == "परिसीमन से यूपी की सीटें घटेंगी"


def test_claim_is_short_and_optional():
    assert tf.parse_image_card({}, "पोस्ट")["claim"] == ""
    assert tf.parse_image_card({"claim": "क" * 300}, "पोस्ट")["claim"] == "क" * 110


def test_post_json_with_claim_parses():
    import json

    raw = json.dumps({"JSON_5": {
        "couplet": "वादा बड़ा, काम छोटा, जनता सब जानती है।",
        "post": "उन्होंने महिलाओं को सम्मान का वादा किया, पर वोट के समय सदन से ग़ायब रहे।",
        "hashtag": "#x",
        "card": {"claim": "उनका दावा"},
    }}, ensure_ascii=False)
    assert tf.parse_post(raw)["card"]["claim"] == "उनका दावा"
