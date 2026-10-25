from typing import Any

import httpx
from fastapi import HTTPException, status

from backend.core.config import settings


def fetch_google_userinfo(access_token: str) -> dict[str, Any]:
    response = httpx.get(
        "https://www.googleapis.com/oauth2/v3/userinfo",
        headers={"Authorization": f"Bearer {access_token}"},
        timeout=10,
    )
    if response.status_code != 200:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid Google access token.")
    return response.json()


def verify_google_id_token(credential: str) -> dict[str, Any]:
    """
    Verify an ID token from Google Identity Services' sign-in button.

    RSS-GPT's client uses the button (an ID token), where AmbedkarGPT used the
    OAuth popup (an access token). The token must be issued for our client id.
    """
    from google.auth.transport import requests as google_requests
    from google.oauth2 import id_token

    if not settings.google_client_id:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Google sign-in is not configured.")
    try:
        info = id_token.verify_oauth2_token(credential, google_requests.Request(), settings.google_client_id)
    except ValueError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid Google credential.")
    if not info.get("email_verified"):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Google email is not verified.")
    return info
