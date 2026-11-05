"""
Seed test accounts with easy passwords:
1. National level role (Rashtriya Pravakta) - bjp_national@gmail.com, kalpiknational@gmail.com
2. State level role (Pradesh Pravakta) - kalpikstate@gmail.com
3. Booth level role (Booth Adhyaksh) - bjp_booth@gmail.com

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

    # Common Party preferences: High-voltage critique of opposition & praise of BJP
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

    # Position prefs for State Role
    state_pos_prefs = {
        "pos_bjp_state_q1": "The double-engine government's work in the state",
        "pos_bjp_state_q2": "A before-and-after comparison in the state",
        "pos_bjp_state_q3": "Law and order under their rule",
        "pos_bjp_state_q4": "Sharp and combative",
        "pos_bjp_state_q5": "A clear answer to the opposition",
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

    accounts = [
        {
            "username": "bjp_national",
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
            "prefs": {**party_prefs, **national_pos_prefs, **core_profile_prefs},
        },
        {
            "username": "bjp_booth",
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
            "prefs": {**party_prefs, **booth_pos_prefs, **core_profile_prefs},
        },
        {
            "username": "kalpiknational",
            "email": "kalpiknational@gmail.com",
            "phone": "+919876543220",
            "full_name": "Kalpik National (BJP)",
            "political_party": "Bharatiya Janata Party",
            "party_level": "national",
            "party_position": "rashtriya_pravakta",
            "state": "Delhi",
            "city": "New Delhi",
            "area": "Central Delhi",
            "date_of_birth": "1988-06-12",
            "prefs": {**party_prefs, **national_pos_prefs, **core_profile_prefs},
        },
        {
            "username": "kalpikstate",
            "email": "kalpikstate@gmail.com",
            "phone": "+919876543221",
            "full_name": "Kalpik State (BJP)",
            "political_party": "Bharatiya Janata Party",
            "party_level": "state",
            "party_position": "pradesh_pravakta",
            "state": "Uttar Pradesh",
            "city": "Lucknow",
            "area": "Hazratganj",
            "date_of_birth": "1990-09-25",
            "prefs": {**party_prefs, **state_pos_prefs, **core_profile_prefs},
        },
    ]

    for acc in accounts:
        prefs = acc.pop("prefs")
        user_doc = {
            **acc,
            "password_hash": pwd_hash,
            "auth_providers": ["password"],
            "is_email_verified": True,
            "is_phone_verified": True,
            "is_active": True,
            "preset": "master",
            "ui_lang": "hi",
            "updated_at": now,
        }

        existing = db["users"].find_one({"$or": [{"email": acc["email"]}, {"username": acc["username"]}]})
        if existing:
            db["users"].update_one({"_id": existing["_id"]}, {"$set": user_doc})
            user_id = existing["_id"]
            print(f"Updated account {acc['username']} ({acc['email']}): {user_id}")
        else:
            user_doc["created_at"] = now
            res = db["users"].insert_one(user_doc)
            user_id = res.inserted_id
            print(f"Created account {acc['username']} ({acc['email']}): {user_id}")

        for qid, ans in prefs.items():
            db["user_profile_answers"].update_one(
                {"user_id": user_id, "question_id": qid},
                {
                    "$set": {
                        "answer": ans,
                        "source": "profile_update",
                        "answered_at": now,
                        "updated_at": now,
                    },
                    "$setOnInsert": {
                        "user_id": user_id,
                        "question_id": qid,
                        "created_at": now,
                    },
                },
                upsert=True,
            )

    print("All accounts and preferences successfully seeded!")

if __name__ == "__main__":
    run()
