"""A video's cards get headlines that do not open alike (services/topic_flow.distinct_headlines)."""
import json
from types import SimpleNamespace

from backend.services import topic_flow as tf


def _client(*answers):
    replies = iter(answers)

    def create(**_):
        return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content=json.dumps({"headlines": next(replies)}, ensure_ascii=False)))])

    return SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create)))


CARDS = [{"headline": "परिसीमन पर नीयत का सवाल", "summary": "क"}, {"headline": "परिसीमन पर कांग्रेस का दोगलापन", "summary": "ख"}]


def test_an_answer_whose_headlines_open_alike_is_asked_again():
    client = _client(["परिसीमन पर सवाल", "परिसीमन पर छल"], ["नीयत पर सवाल, परिसीमन पर हंगामा", "कांग्रेस का दोगलापन बेनकाब"])
    assert tf.distinct_headlines(client=client, model="m", cards=CARDS) == ["नीयत पर सवाल, परिसीमन पर हंगामा", "कांग्रेस का दोगलापन बेनकाब"]


def test_no_usable_answer_keeps_the_old_headlines():
    client = _client(["एक"], ["परिसीमन क", "परिसीमन ख"])
    assert tf.distinct_headlines(client=client, model="m", cards=CARDS) is None


def test_one_card_needs_nothing():
    assert tf.distinct_headlines(client=None, model="m", cards=CARDS[:1]) is None


def test_a_watch_page_description_is_read_whole():
    from backend.scripts.build_topic_cards import _description_of

    # As on the page: the description is a JSON string, its newline and quotes escaped.
    html = r'x "shortDescription":"हम सदन की गरिमा\n- प्रधानमंत्री श्री नरेन्द्र मोदी \"जी\"","isCrawlable":true'
    assert _description_of(html) == 'हम सदन की गरिमा\n- प्रधानमंत्री श्री नरेन्द्र मोदी "जी"'
    assert _description_of("<html>consent</html>") is None
