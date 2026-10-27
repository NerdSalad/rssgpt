import pytest
from fastapi import HTTPException
from pydantic import ValidationError

from backend.schemas.contact import RssContactRequest


def test_a_form_needs_an_email_or_a_phone():
    with pytest.raises(ValidationError):
        RssContactRequest(kind="join", name="Ramesh")
    assert RssContactRequest(kind="join", name="Ramesh", phone="9876543210").phone == "9876543210"
    assert RssContactRequest(kind="donate", name="Ramesh", email="r@example.com").email == "r@example.com"


def test_contact_and_role_change_need_a_message():
    with pytest.raises(ValidationError):
        RssContactRequest(kind="contact", name="Ramesh", phone="9876543210", message="hi")
    with pytest.raises(ValidationError):
        RssContactRequest(kind="role_change", name="Ramesh", phone="9876543210")
    RssContactRequest(kind="contact", name="Ramesh", phone="9876543210", message="Please call me back.")


def test_a_phone_is_ten_indian_digits():
    with pytest.raises(ValidationError):
        RssContactRequest(kind="join", name="Ramesh", phone="12345")


def test_a_submission_is_mailed_with_every_field(monkeypatch):
    from backend.services import contact_service

    sent = []
    monkeypatch.setattr(contact_service, "deliver", lambda subject, body, reply_to: sent.append((subject, body, reply_to)))
    contact_service.send_rss_contact(
        RssContactRequest(kind="join", name="Ramesh", phone="9876543210", city="Ayodhya", help="Writing", message="Ready to help."),
        user_id="u1",
    )
    subject, body, reply_to = sent[0]
    assert subject == "RSS-GPT join request: Ramesh, Ayodhya"
    for text in ("+91 9876543210", "Ayodhya", "Writing", "Ready to help.", "u1", "RSS-GPT website"):
        assert text in body
    # No email given: replying goes to our own sender, never to an empty address.
    assert reply_to == contact_service.settings.contact_from_email


def test_the_honeypot_sends_nothing(monkeypatch):
    from backend.services import contact_service

    sent = []
    monkeypatch.setattr(contact_service, "deliver", lambda *a: sent.append(a))
    contact_service.send_rss_contact(RssContactRequest(name="Bot", email="b@example.com", message="Buy now, buy now!", website="x"))
    assert sent == []


def test_one_address_is_capped_at_five_messages(monkeypatch):
    from backend.api.v1 import contact

    monkeypatch.setattr(contact, "_rate_store", contact.defaultdict(list))
    for _ in range(5):
        contact._check_rate_limit("1.2.3.4")
    with pytest.raises(HTTPException) as err:
        contact._check_rate_limit("1.2.3.4")
    assert err.value.status_code == 429
    contact._check_rate_limit("5.6.7.8")
