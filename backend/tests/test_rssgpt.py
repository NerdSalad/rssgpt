"""
RSS-GPT's own rules on top of the ported AmbedkarGPT backend:
whose side a story is on, the BJP role vocabulary, and the OTP flow that
issues a session only after the code is checked.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

import pytest
from fastapi import HTTPException


def test_opposition_is_congress_and_samajwadi_not_the_bjp():
    from backend.tenants import is_opposition_slug

    assert is_opposition_slug("congress")
    assert is_opposition_slug("samajwadi")
    assert is_opposition_slug("jansuraaj")
    assert not is_opposition_slug("bjp")
    assert not is_opposition_slug("general")


def test_research_leads_with_findings_that_help_the_ruling_side():
    from backend.rssgpt import OUR_STANCE, THEIR_STANCE

    assert OUR_STANCE == "SUPPORTS_RULING"
    assert THEIR_STANCE == "SUPPORTS_OPPOSITION"


def test_every_signup_role_has_bjp_guidance():
    from backend.pipeline.party_roles import guidance_for

    roles = [
        "rashtriya_adhyaksh", "pradesh_pravakta", "zila_karyakarini", "mandal_mantri",
        "shakti_kendra", "booth_adhyaksh", "panna_pramukh", "karyakarta", "prathamik",
        "morcha_yuva", "morcha_alpsankhyak", "union_minister", "mp_ls", "mp_rs", "cm",
        "state_minister", "mla", "mayor", "parshad",
    ]
    for role in roles:
        text = guidance_for(role, "Bharatiya Janata Party")
        assert text, role


def test_voice_instruction_never_asks_for_quotes():
    from backend.rssgpt import voice_instruction

    line = voice_instruction("modi")
    assert "Narendra Modi" in line
    assert "Do not quote" in line
    assert voice_instruction("nobody") == ""


def test_studied_voices_carry_their_style_guide():
    from backend.rssgpt import voice_instruction

    for slug in ("trivedi", "patra"):
        text = voice_instruction(slug)
        assert "Do not quote" in text
        assert "SPEAKING STYLE" in text
        assert "Never quote him" in text
    # A voice without a guide stays one line.
    assert "\n" not in voice_instruction("modi")


def test_phone_numbers_are_stored_one_way():
    from backend.services.auth_service import normalize_phone

    assert normalize_phone("98765 43210") == "+919876543210"
    assert normalize_phone("+91 98765-43210") == "+919876543210"
    with pytest.raises(HTTPException):
        normalize_phone("12345")


class _Otps:
    def __init__(self):
        self.docs = []

    def get_active_otp(self, target, channel, purpose):
        live = [d for d in self.docs if d["target"] == target and d["purpose"] == purpose and not d.get("used")]
        return live[-1] if live else None

    def delete_for_target(self, target, channel, purpose):
        self.docs = [d for d in self.docs if not (d["target"] == target and d["purpose"] == purpose)]

    def create_otp(self, **kw):
        kw["created_at"] = datetime.now(timezone.utc)
        kw["_id"] = len(self.docs)
        self.docs.append(kw)

    def increment_attempt(self, _id):
        self.docs[-1]["attempt_count"] = self.docs[-1].get("attempt_count", 0) + 1

    def consume(self, _id):
        for d in self.docs:
            if d["_id"] == _id:
                d["used"] = True


class _Users:
    def __init__(self):
        self.rows = []

    def find_by_phone(self, phone):
        return next((u for u in self.rows if u.get("phone") == phone), None)

    def find_by_email(self, email):
        return next((u for u in self.rows if u.get("email") == email), None)

    def find_by_username(self, name):
        return next((u for u in self.rows if u.get("username") == name), None)

    def create_user(self, **kw):
        kw["_id"] = f"u{len(self.rows)}"
        self.rows.append(kw)
        return kw

    def verify_channel(self, *_a):
        pass


@pytest.fixture
def auth(monkeypatch):
    from backend.services import auth_service as mod

    svc = mod.AuthService.__new__(mod.AuthService)
    svc.otp_repo = _Otps()
    svc.users_repo = _Users()
    issued = []
    monkeypatch.setattr(svc, "_issue_session", lambda user, **k: issued.append(user) or "SESSION")
    monkeypatch.setattr(mod, "try_send_otp_sms", lambda *a, **k: None)
    monkeypatch.setattr(mod, "build_hashed_otp", lambda: ("123456", "hash"))
    monkeypatch.setattr(mod, "verify_otp_hash", lambda code, h: code == "123456")
    svc.issued = issued
    return svc


def test_sending_a_code_issues_no_session(auth):
    res = auth.send_code("phone", "9876543210", "signup_verify")
    assert "tokens" not in res
    assert auth.issued == []
    assert auth.users_repo.rows == []  # no account until the code is checked


def test_a_wrong_code_issues_no_session(auth):
    auth.send_code("phone", "9876543210", "signup_verify")
    with pytest.raises(HTTPException):
        auth.verify_code("phone", "9876543210", "000000", "signup_verify")
    assert auth.issued == []


def test_the_right_code_creates_a_bjp_account_and_a_session(auth):
    from backend.rssgpt import OWN_PARTY_NAME

    auth.send_code("phone", "9876543210", "signup_verify")
    assert auth.verify_code("phone", "9876543210", "123456", "signup_verify") == "SESSION"
    assert auth.users_repo.rows[0]["political_party"] == OWN_PARTY_NAME
    assert auth.users_repo.rows[0]["phone"] == "+919876543210"


def test_login_needs_an_existing_account(auth):
    with pytest.raises(HTTPException) as caught:
        auth.send_code("phone", "9876543210", "login_verify")
    assert caught.value.status_code == 404


def test_signup_refuses_a_number_that_has_an_account(auth):
    auth.users_repo.rows.append({"_id": "u0", "phone": "+919876543210"})
    with pytest.raises(HTTPException) as caught:
        auth.send_code("phone", "9876543210", "signup_verify")
    assert caught.value.status_code == 409


def test_a_second_code_inside_the_cooldown_is_refused(auth):
    auth.send_code("phone", "9876543210", "signup_verify")
    with pytest.raises(HTTPException) as caught:
        auth.send_code("phone", "9876543210", "signup_verify")
    assert caught.value.status_code == 429
    auth.otp_repo.docs[-1]["created_at"] -= timedelta(seconds=31)
    auth.send_code("phone", "9876543210", "signup_verify")  # allowed after the wait


class _FakeLLM:
    """Answers the history planner, then the fact extractor."""

    def __init__(self, replies):
        self.replies = list(replies)
        self.chat = self
        self.completions = self

    def create(self, **_kw):
        text = self.replies.pop(0)

        class _M:
            content = text

        class _C:
            message = _M()

        class _R:
            choices = [_C()]

        return _R()


def test_history_keeps_only_facts_quoted_from_a_fetched_page(monkeypatch, tmp_path):
    import json

    from backend.core.config import settings
    from backend.pipeline import context_research as cr

    page = (
        "--- SOURCE: Archive\nURL: https://example.org/a\nSITE: example.org\n\n"
        "In 2012 the state government announced the scheme after a long delay of eight years."
    )
    monkeypatch.setattr(cr, "search_urls", lambda q, **k: ["r"])
    monkeypatch.setattr(cr, "fetch_documents", lambda results, **k: page)
    llm = _FakeLLM([
        json.dumps({"queries": [{"angle": "their_record", "query": "scheme delay 2012"}]}),
        json.dumps({"facts": [
            {"fact": "Announced in 2012 after an eight-year delay", "year": "2012", "use_as": "their_record",
             "quote": "In 2012 the state government announced the scheme after a long delay of eight years.",
             "source_url": "https://example.org/a", "outlet": "Archive"},
            {"fact": "Invented fact", "year": "1999", "use_as": "their_record",
             "quote": "This sentence is not on any page that was fetched at all.",
             "source_url": "https://example.org/a", "outlet": "Archive"},
        ]}),
    ])
    facts = cr.history_research(
        llm, "m", story="story", transcript="", story_side="opposition",
        prompts_dir=settings.prompts_dir, searxng_url="http://x",
    )
    assert [f["year"] for f in facts] == ["2012"]


def test_opposition_record_finds_the_party_a_story_names():
    from backend.pipeline.context_research import parties_in_story

    assert parties_in_story("अखिलेश यादव ने कहा", "general") == ["samajwadi"]
    assert parties_in_story("story", "congress") == ["congress"]
    assert parties_in_story("BJP rally in Delhi", "bjp") == []


def test_bjp_question_tables_are_sound():
    from backend.pipeline import party_questions as pq
    from backend.pipeline import position_questions as posq

    assert pq.validate() == [] and pq.validate_facets() == []
    assert posq.validate() == [] and posq.validate_parts() == []
    assert posq.question_party("Bharatiya Janata Party") == "bjp"
    assert len(pq.question_ids_for("bjp")) == 10


def test_every_role_group_has_five_questions_and_defaults():
    from backend.pipeline.bjp_questions import POSITION, position_defaults
    from backend.pipeline.party_roles import ROLES
    from backend.pipeline.position_questions import group_for_position, question_ids_for

    signup_roles = [
        "rashtriya_adhyaksh", "pradesh_mantri", "zila_karyakarini", "mandal_adhyaksh", "panna_pramukh",
        "prathamik", "karyakarta", "morcha_kisan", "mp_rs", "parshad", "mla", "cm",
    ]
    for role in signup_roles:
        assert role in ROLES, role
        group = group_for_position(role)
        assert group in POSITION, (role, group)
        ids = question_ids_for("bjp", group)
        assert len(ids) == 5 and set(position_defaults(group)) == set(ids), role


def test_party_preferences_render_with_their_facets():
    from backend.pipeline.party_questions import defaults_for, render_preferences, seed_documents

    docs = [d for d in seed_documents() if d["party"] == "bjp"]
    text = render_preferences(docs, defaults_for("bjp"))
    assert text.startswith("- OVERALL STANCE")
    assert "REBUTTAL" in text and "ENERGY" in text


def test_source_videos_are_hidden_outside_local_dev(monkeypatch):
    import backend.rssgpt as r

    meta = {
        "retrieval_snapshot": {"chunks": [{"video_link": "https://youtube.com/x"}]},
        "news_query_text": "q",
        "context": {"opposition_record": [{"party": "INC", "video_link": "l", "video_title": "t", "text": "said"}]},
        "research": {"claims": []},
    }
    monkeypatch.setattr(r.settings, "app_env", "production", raising=False)
    monkeypatch.delenv("RSSGPT_SHOW_SOURCES", raising=False)
    assert r.show_sources() is False
    public = r.public_generation_meta(meta)
    assert "retrieval_snapshot" not in public and "news_query_text" not in public
    assert public["context"]["opposition_record"] == [{"party": "INC", "text": "said"}]
    assert "research" in public

    monkeypatch.setattr(r.settings, "app_env", "development", raising=False)
    assert r.show_sources() is True
    assert r.public_generation_meta(meta) is meta
