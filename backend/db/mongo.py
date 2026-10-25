from pymongo import MongoClient
from pymongo.errors import PyMongoError

from backend.core.config import settings


_mongo_client = MongoClient(settings.mongodb_uri)
db = _mongo_client[settings.mongodb_database]

# RSS-GPT reads news from AmbedkarGPT's database (see backend/rssgpt.py) and
# never writes to it. Users, sessions and posts stay in `db`.
import os as _os

news_db = _mongo_client[(_os.getenv("NEWS_MONGODB_DATABASE") or settings.mongodb_database).strip()]


def ping_database() -> bool:
    """Return True when MongoDB is reachable."""
    try:
        _mongo_client.admin.command("ping")
        return True
    except PyMongoError:
        return False
