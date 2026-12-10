"""
The rssgpt-cutout Lambda's entry (the API's image, CMD
backend.services.cutout_lambda.handler, 10 GB): a photo in, the person's mask
out. Invoked by the API only (services/cutout_service.mask_for), never from
the web; nothing here reads the database.
"""
from __future__ import annotations

import base64

from backend.services import cutout_service


def handler(event, _context):
    try:
        mask = cutout_service.person_mask(base64.b64decode(event.get("image_b64") or ""))
    except ValueError:
        return {"error": "not_image"}
    return {"mask_b64": base64.b64encode(mask).decode("ascii")}
