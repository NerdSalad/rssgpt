"""
Seed two test accounts with easy passwords:
1. National level role (Rashtriya Pravakta)
2. Low level role (Booth Adhyaksh)

Configured with high-impact BJP preferences: fierce, combative tone,
counter-attacking opposition (SP & Congress), exposing their scams/dynasty politics,
and championing BJP good governance, Antyodaya, and national pride.
"""

from datetime import datetime, timezone
from backend.db.mongo import db
from backend.services.security import hash_password

def run():
    now = datetime.now(timezone.utc)
    easy_pwd = "bjp12345"
    pwd_hash = hash_password(easy_pwd)

    # 1. National level role account
    acc1 = {
        "username": "bjp_national",
        "password_hash": pwd_hash,
        "email": "bjp_national@gmail.com",
        "phone": "+919876543210",
        "full_name": "National Pravakta (BJP)",
        "political_party": "Bharatiya Janata Party",
        "party_level": "national",
        "party_position": "rashtriya_pravakta",
        "state": "Delhi",
        "city": "New Delhi",
        "area": "Central Delhi",
        "date_of_birth": "1985-05-15",
        "auth_providers": ["password"],
        "is_email_verified": True,
        "is_phone_verified": True,
        "is_active": True,
        "preset": "master",
        "ui_lang": "hi",
        "created_at": now,
        "updated_at": now,
    }

    u1 = db["users"].find_one({"username": acc1["username"]})
    if u1:
        db["users"].update_one({"_id": u1["_id"]}, {"$set": acc1})
        u1_id = u1["_id"]
        print(f"Updated account 1: {u1_id}")
    else:
        res1 = db["users"].insert_one(acc1)
        u1_id = res1.inserted_id
        print(f"Created account 1: {u1_id}")

    # 2. Low level role account (Booth Adhyaksh)
    acc2 = {
        "username": "bjp_booth",
        "password_hash": pwd_hash,
        "email": "bjp_booth@gmail.com",
        "phone": "+919876543211",
        "full_name": "Booth Adhyaksh (BJP)",
        "political_party": "Bharatiya Janata Party",
        "party_level": "booth",
        "party_position": "booth_adhyaksh",
        "state": "Uttar Pradesh",
        "city": "Lucknow",
        "area": "Hazratganj",
        "date_of_birth": "1992-08-20",
        "auth_providers": ["password"],
        "is_email_verified": True,
        "is_phone_verified": True,
        "is_active": True,
        "preset": "master",
        "ui_lang": "hi",
        "created_at": now,
        "updated_at": now,
    }

    u2 = db["users"].find_one({"username": acc2["username"]})
    if u2:
        db["users"].update_one({"_id": u2["_id"]}, {"$set": acc2})
        u2_id = u2["_id"]
        print(f"Updated account 2: {u2_id}")
    else:
        res2 = db["users"].insert_one(acc2)
        u2_id = res2.inserted_id
        print(f"Created account 2: {u2_id}")

    # Party preferences: High-voltage critique of opposition & praise of BJP
    party_prefs = {
        "party_bjp_q1": "The contrast with the opposition's record",
        "party_bjp_q2": "Show why it is better than the opposition's approach",
        "party_bjp_q3": "Turn the question back to the opposition's own record",
        "party_bjp_q4": "Defend the party unless the criticism is clearly proven",
        "party_bjp_q5": "Fierce and combative",
        "party_bjp_q6": "Clean governance versus their scams",
        "party_bjp_q7": "The party of Nation First",
        "party_bjp_q8": "Connect historic achievements like Ram Mandir and Article 370 to today",
        "party_bjp_q9": "A counter-attack on the opposition's role",
        "party_bjp_q10": "Strongly supportive",
    }

    # Position prefs for National Role
    national_pos_prefs = {
        "pos_bjp_national_q1": "The government's national achievements",
        "pos_bjp_national_q2": "A comparison with the UPA years",
        "pos_bjp_national_q3": "Hold their leadership to its record in government",
        "pos_bjp_national_q4": "Sharp, in the spokesperson's style",
        "pos_bjp_national_q5": "A clear answer to the opposition",
    }

    # Position prefs for Booth Role
    booth_pos_prefs = {
        "pos_bjp_booth_q1": "Work in your street or mohalla",
        "pos_bjp_booth_q2": "What changed in the area in recent years",
        "pos_bjp_booth_q3": "Remind people how things were before",
        "pos_bjp_booth_q4": "Cheerful and energetic",
        "pos_bjp_booth_q5": "A greeting: Jai Shree Ram / Bharat Mata ki Jai",
    }

    # Core profile answers
    core_profile_prefs = {
        "profile_tone": "Fierce, uncompromising, urgent",
        "profile_target_audience": "Citizens of India, youth, and karyakartas",
        "profile_primary_focus": "Highlighting BJP's decisive development & good governance while dismantling Samajwadi Party and Congress falsehoods, corruption, and dynasty politics",
        "profile_content_length": "2–3 paragraphs: punchy opening with the news event, political analysis exposing opposition hypocrisy with facts, closing with a strong verdict",
        "profile_call_to_action": "Reject divisive opposition politics and stand with Nation First development",
    }

    # Upsert answers for National
    for qid, ans in {**party_prefs, **national_pos_prefs, **core_profile_prefs}.items():
        db["user_profile_answers"].update_one(
            {"user_id": u1_id, "question_id": qid},
            {
                "$set": {
                    "answer": ans,
                    "source": "profile_update",
                    "answered_at": now,
                    "updated_at": now,
                },
                "$setOnInsert": {
                    "user_id": u1_id,
                    "question_id": qid,
                    "created_at": now,
                },
            },
            upsert=True,
        )

    # Upsert answers for Booth
    for qid, ans in {**party_prefs, **booth_pos_prefs, **core_profile_prefs}.items():
        db["user_profile_answers"].update_one(
            {"user_id": u2_id, "question_id": qid},
            {
                "$set": {
                    "answer": ans,
                    "source": "profile_update",
                    "answered_at": now,
                    "updated_at": now,
                },
                "$setOnInsert": {
                    "user_id": u2_id,
                    "question_id": qid,
                    "created_at": now,
                },
            },
            upsert=True,
        )

    print("Preferences successfully seeded for both accounts!")

if __name__ == "__main__":
    run()

