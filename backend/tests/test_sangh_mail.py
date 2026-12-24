"""The daily Sangh mail takes its subjects in turn (send_sangh_post.py)."""
from datetime import datetime, timedelta

import mongomock

from backend.scripts import send_sangh_post as mail


def test_subject_of_a_story():
    assert mail.theme_of({"headline": "परिवार साथ भोजन करे", "tags": []}) == "परिवार और संस्कार"
    assert mail.theme_of({"headline": "शिक्षा से एकता", "tags": ["राष्ट्रीय एकता"]}) == ""
    assert mail.theme_of({"headline": "भारतीय संस्कृति"}) == ""
    assert mail.theme_of({"headline": "उद्योग संग्राम से निकला सुसंस्कृत समाज"}) == ""


def test_the_subject_mailed_longest_ago_comes_first():
    order = mail.themes_in_turn([{"theme": "नारी शक्ति"}, {"headline": "किसानों को सौगात"}])
    assert order[-2:] == ["किसान और गाँव", "नारी शक्ति"]


def test_ten_mails_are_on_ten_subjects_and_never_political(monkeypatch):
    db = mongomock.MongoClient().db
    monkeypatch.setattr(mail, "db", db)
    now = datetime.now()
    heads = ["परिवार साथ बैठे", "पेड़ लगाएँ", "शिक्षा सबको मिले", "सेवा ही धर्म", "स्वदेशी अपनाएँ", "युवा आगे आएँ",
             "नशा छोड़ें", "मातृभाषा बोलें", "किसान का मान", "कर्तव्य निभाएँ", "इतिहास जानें", "नारी का सम्मान"]
    db["sangh_news"].insert_many([{"headline": h, "tags": [], "published_at": now - timedelta(days=90 + i)} for i, h in enumerate(heads)])
    db["sangh_news"].insert_one({"headline": "परिवार और चुनाव", "tags": [], "published_at": now})
    themes = []
    for i in range(10):
        doc = mail.pick_story(["a@example.com"], None)
        assert "चुनाव" not in doc["headline"]
        themes.append(doc["theme"])
        db[mail.LOG].insert_one({"to": "a@example.com", "news_oid": doc["_id"], "headline": doc["headline"], "theme": doc["theme"], "sent_at": now + timedelta(days=i)})
    assert len(set(themes)) == 10
