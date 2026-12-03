"""The BJP's two prompts (services/topic_flow.py): the card from Prompt 1, the two page post from Prompt 2."""
import json

from backend.services import topic_flow as tf

CARD = {
    "title": "सौ साल की सेवा, राष्ट्र निर्माण का संकल्प",
    "note": "विस्तृत टिप्पणी: संघ के सौ वर्ष पूरे होने पर प्रधानमंत्री ने राष्ट्र निर्माण में स्वयंसेवकों के योगदान को याद किया।",
    "caption": "सौ वर्षों की सेवा, समर्पण और राष्ट्र निर्माण की यात्रा।",
    "hashtags": ["#शताब्दी_वर्ष", "RSS100", "#राष्ट्र_प्रथम", "#चौथा"],
}

POST = {
    "page1": {
        "couplet": ["सेवा सौ साल", "राष्ट्र खुशहाल"],
        "hook": "सौ वर्षों की साधना, आज देश की ताकत।",
        "hashtags": ["#शताब्दी_वर्ष", "#RSS100", "#राष्ट्र_प्रथम"],
    },
    "page2": {
        "title": "सेवा का शताब्दी वर्ष",
        "pointers": ["सौ वर्ष, निरंतर सेवा।", "हर आपदा में सबसे आगे।", "समाज को जोड़ने वाली शाखाएँ।", "राष्ट्र पहले, सदा पहले।"],
        "conclusion": ["मोदी जी का नेतृत्व।", "विकसित भारत का संकल्प।"],
        "hashtags": ["#शताब्दी_वर्ष", "#RSS100", "#राष्ट्र_प्रथम"],
    },
}


def test_support_card_keeps_title_caption_note_and_three_hashtags():
    card = tf.parse_card(json.dumps(CARD, ensure_ascii=False), "support")
    assert card["headline"] == CARD["title"]
    assert card["summary"] == CARD["caption"]
    assert card["note"].startswith("विस्तृत टिप्पणी")
    assert card["hashtags"] == ["#शताब्दी_वर्ष", "#RSS100", "#राष्ट्र_प्रथम"]


def test_support_card_without_a_note_is_refused():
    assert tf.parse_card(json.dumps({**CARD, "note": ""}, ensure_ascii=False), "support") is None


def test_opposition_card_is_still_read_by_its_frames():
    raw = json.dumps({"JSON_1": "शीर्षक पर सवाल", "JSON_2": "विवरण", "JSON_4": ["एक कोण"]}, ensure_ascii=False)
    assert tf.parse_card(raw)["narrative_frames"] == ["एक कोण"]
    assert tf.parse_card(raw, "oppose")["headline"] == "शीर्षक पर सवाल"


def test_two_page_post_is_parsed():
    parts = tf.parse_post(json.dumps(POST, ensure_ascii=False))
    assert parts["couplet"] == "सेवा सौ साल\nराष्ट्र खुशहाल"
    assert parts["hook"].startswith("सौ वर्षों")
    assert len(parts["pages"]["pointers"]) == 4
    assert parts["pages"]["conclusion"] == ["मोदी जी का नेतृत्व।", "विकसित भारत का संकल्प।"]
    assert parts["hashtags"] == ["#शताब्दी_वर्ष", "#RSS100", "#राष्ट्र_प्रथम"]
    assert parts["card"]["sub"] == parts["hook"]


def test_a_post_missing_a_part_is_refused():
    bad = {**POST, "page2": {**POST["page2"], "pointers": ["एक"]}}
    assert tf.parse_post(json.dumps(bad, ensure_ascii=False)) is None
    assert tf.parse_post(json.dumps({"page1": POST["page1"]}, ensure_ascii=False)) is None


def test_the_post_text_has_no_labels_and_ends_with_the_hashtags_once():
    parts = tf.parse_post(json.dumps(POST, ensure_ascii=False))
    text = tf.compose(parts, tf.starting_hashtags(parts))
    blocks = text.split("\n\n")
    assert blocks[0] == "सेवा सौ साल\nराष्ट्र खुशहाल"
    assert blocks[1] == parts["hook"]
    assert blocks[2].splitlines()[0] == "सेवा का शताब्दी वर्ष"
    assert blocks[2].count("• ") == 4
    assert blocks[3] == "मोदी जी का नेतृत्व।\nविकसित भारत का संकल्प।"
    assert blocks[4] == "#शताब्दी_वर्ष #RSS100 #राष्ट्र_प्रथम"
    assert text.count("#शताब्दी_वर्ष") == 1


def test_an_edit_of_the_hashtags_rewrites_the_last_line():
    parts = tf.parse_post(json.dumps(POST, ensure_ascii=False))
    assert tf.compose(parts, ["#नया"]).endswith("\n\n#नया")


def test_a_frames_post_is_composed_as_before():
    parts = {"couplet": "दो पंक्तियाँ", "post": "विवरण", "hashtag": "#एक"}
    assert tf.compose(parts, ["#एक", "#भाजपा"]) == "दो पंक्तियाँ\n\nविवरण\n\n#एक #भाजपा"


def test_prompts_carry_sirs_words_unchanged():
    from pathlib import Path

    d = Path(tf.__file__).resolve().parent.parent / "prompts"
    card = (d / tf.CARD_PROMPTS["support"]).read_text(encoding="utf-8")
    post = (d / tf.POST_PROMPTS["support"]).read_text(encoding="utf-8")
    assert "Your first task is to analyze the transcript and identify all the distinct Subjects/events/topics" in card
    assert "Title - 5- 8 words" in card and "Caption - Write a brief description of that topic (70 words only)" in card
    assert "Opening" in post and "3 words in each line" in post
    assert "Pointers - 4 items" in post and "Each line: 6 words" in post


def test_hashtags_must_be_in_hindi():
    assert tf.tags_in_hindi(["#महिला_आरक्षण", "#भाजपा"])
    assert tf.tags_in_hindi([])
    assert not tf.tags_in_hindi(["#महिला_आरक्षण", "#WomenReservation"])


def test_a_post_with_english_hashtags_takes_the_cards_hindi_ones():
    class Fake:
        class chat:
            class completions:
                @staticmethod
                def create(**_):
                    class R:
                        choices = [type("C", (), {"message": type("M", (), {"content": json.dumps(POST_ENGLISH_TAGS, ensure_ascii=False)})()})()]
                    return R()

    parts = tf.write_post_pages(client=Fake, model="m", note="नोट", hashtags=["#एक", "#दो", "#तीन"], tenant_slug="bjp")
    assert parts["hashtags"] == ["#एक", "#दो", "#तीन"]


POST_ENGLISH_TAGS = {
    "page1": {"couplet": ["एक", "दो"], "hook": "हुक", "hashtags": ["#BJP", "#NDA", "#Modi"]},
    "page2": {"title": "शीर्षक", "pointers": ["क", "ख", "ग", "घ"], "conclusion": ["अ", "ब"], "hashtags": ["#BJP", "#NDA", "#Modi"]},
}
