from datetime import UTC, datetime

from backend.services.auth_service import AuthService

BASE = {
    "_id": "u1",
    "username": "u1",
    "political_party": "Bharatiya Janata Party",
    "party_position": "mandal_adhyaksh",
    "state": "Uttar Pradesh",
    "city": "Ayodhya",
    "created_at": datetime.now(UTC),
}


def complete(**fields) -> bool:
    return AuthService.__new__(AuthService)._to_user_public({**BASE, **fields}).profile_complete


def test_a_profile_is_complete_only_with_name_email_and_phone():
    full = {"full_name": "Ramesh", "email": "r@example.com", "phone": "+919876543210"}
    assert complete(**full)
    for missing in full:
        assert not complete(**{**full, missing: None}), missing
    assert not complete(**{**full, "full_name": "  "})
