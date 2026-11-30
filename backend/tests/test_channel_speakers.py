"""
A video on a person's own channel (Yogi ji's, Akhilesh ji's) is that person speaking: a card the
model found no speaker for gets the channel's person, and a name the model did find is never replaced.
"""
import mongomock
from bson import ObjectId

from backend.scripts import build_topic_cards as bc


def _doc(video: str) -> dict:
    return {"_id": ObjectId(), "source_url": f"https://www.youtube.com/watch?v={video}"}


def test_a_nameless_card_on_a_personal_channel_gets_that_persons_name(monkeypatch):
    fake = mongomock.MongoClient().db
    monkeypatch.setattr(bc, "db", fake)
    monkeypatch.setattr(bc, "remember_personal_videos", lambda: 0)
    fake[bc.VIDEO_SPEAKERS].insert_many([
        {"_id": "YOGIvideo01", "hi": "योगी आदित्यनाथ", "en": "Yogi Adityanath", "channel": "myogiadityanath"},
        {"_id": "AKHIvideo01", "hi": "अखिलेश यादव", "en": "Akhilesh Yadav", "channel": "SamajwadiAkhilesh"},
    ])
    nameless, named, party, missing_field = _doc("YOGIvideo01"), _doc("YOGIvideo01"), _doc("PARTYvideo1"), _doc("AKHIvideo01")
    cards = fake["topic_cards"]
    cards.insert_many([
        {"news_oid": nameless["_id"], "speaker": {"hi": "", "en": ""}, "speaker_v": 3},
        {"news_oid": named["_id"], "speaker": {"hi": "मोहन यादव", "en": "Mohan Yadav"}, "speaker_v": 3},   # another leader on that channel
        {"news_oid": party["_id"], "speaker": {"hi": "", "en": ""}, "speaker_v": 3},                       # a party channel
        {"news_oid": missing_field["_id"]},                                                                # no speaker field yet
    ])

    bc.apply_channel_speakers(cards, [nameless, named, party, missing_field])

    got = {c["news_oid"]: c for c in cards.find()}
    assert got[nameless["_id"]]["speaker"] == {"hi": "योगी आदित्यनाथ", "en": "Yogi Adityanath"}
    assert got[nameless["_id"]]["speaker_src"] == "channel"
    assert got[named["_id"]]["speaker"]["hi"] == "मोहन यादव"          # the model's name stands
    assert got[party["_id"]]["speaker"]["hi"] == ""                    # not a personal channel
    assert got[missing_field["_id"]]["speaker"]["hi"] == "अखिलेश यादव"
