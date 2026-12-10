"""
The writer's photo, its person marked on the server: BiRefNet (MIT; the lite
ONNX, 224 MB, baked into the Lambda image by Dockerfile.lambda) gives a mask
cleaner than the phone's own small model can, round hair, an arm in bright
light, or a dark trouser leg at night.

The model needs some 6.3 GB while it runs on Lambda, so it runs in its own Lambda
(rssgpt-cutout, the same image as the API with cutout_lambda.handler as its
entry, 10 GB): the API checks the account and the day's cap and passes the
photo on (mask_for). Without CUTOUT_FUNCTION, outside AWS, it runs here.

Only the mask goes back (a greyscale PNG the size of the photo sent): the
phone lays it over its own copy and crops, as before. The photo is not kept.

A day's cap per account keeps a misused account from running up the bill.
"""
from __future__ import annotations

import io
import os
import threading
from datetime import datetime, timedelta, timezone

import numpy as np

# Put there by Dockerfile.lambda; elsewhere set CUTOUT_MODEL (rembg keeps it in ~/.rembg/models/birefnet-general-lite/).
MODEL_PATH = os.getenv("CUTOUT_MODEL", "/opt/cutout/birefnet-general-lite.onnx")
SIZE = 1024  # the model's own input
MAX_SIDE = 1600  # the photo is taken at up to this size; larger is shrunk
DAILY_CAP = int(os.getenv("CUTOUT_DAILY_CAP", "40"))
MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32)
STD = np.array([0.229, 0.224, 0.225], dtype=np.float32)
IST = timezone(timedelta(hours=5, minutes=30))

# The Lambda that runs the model; set by default when this is the rssgpt-api function itself.
CUTOUT_FUNCTION = os.getenv("CUTOUT_FUNCTION") or ("rssgpt-cutout" if os.getenv("AWS_LAMBDA_FUNCTION_NAME") == "rssgpt-api" else "")

_session = None
_lock = threading.Lock()


class CutoutUnavailable(RuntimeError):
    """No model here (a local run without it): the phone uses its own."""


class TooMany(RuntimeError):
    """The day's cap is used."""


def _get_session():
    global _session
    if _session is not None:
        return _session
    with _lock:
        if _session is None:
            if not os.path.exists(MODEL_PATH):
                raise CutoutUnavailable("the cutout model is not here")
            import onnxruntime as ort

            opts = ort.SessionOptions()
            opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
            # No memory arena: a run peaks lower (5.3 GB rather than 6.3 here).
            opts.enable_cpu_mem_arena = False
            opts.enable_mem_pattern = False
            # Every vCPU the function has (onnxruntime counts physical cores only, half of Lambda's).
            opts.intra_op_num_threads = os.cpu_count() or 1
            _session = ort.InferenceSession(MODEL_PATH, sess_options=opts, providers=["CPUExecutionProvider"])
    return _session


def person_mask(image_bytes: bytes, run=None) -> bytes:
    """A photo (JPEG / PNG / WebP bytes) -> the person's mask, a greyscale PNG of the photo's size.

    `run`: the model, for tests (a function from the 1x3x1024x1024 input to its logits).
    """
    from PIL import Image, ImageOps

    try:
        img = Image.open(io.BytesIO(image_bytes))
        img = ImageOps.exif_transpose(img).convert("RGB")
    except Exception as exc:  # not an image
        raise ValueError("not an image") from exc
    if max(img.size) > MAX_SIDE:
        img.thumbnail((MAX_SIDE, MAX_SIDE), Image.Resampling.LANCZOS)

    x = np.asarray(img.resize((SIZE, SIZE), Image.Resampling.BILINEAR), dtype=np.float32) / 255.0
    x = ((x - MEAN) / STD).transpose(2, 0, 1)[None].astype(np.float32)
    if run is None:
        session = _get_session()
        name = session.get_inputs()[0].name
        logits = session.run(None, {name: x})[0]
    else:
        logits = run(x)
    pred = 1.0 / (1.0 + np.exp(-np.asarray(logits, dtype=np.float32)[0, 0]))
    lo, hi = float(pred.min()), float(pred.max())
    pred = (pred - lo) / (hi - lo) if hi > lo else np.zeros_like(pred)
    mask = Image.fromarray((pred * 255).astype("uint8"), mode="L").resize(img.size, Image.Resampling.BILINEAR)
    out = io.BytesIO()
    mask.save(out, format="PNG", optimize=True)
    return out.getvalue()


def mask_for(image_bytes: bytes, invoke=None) -> bytes:
    """The mask, from the cutout Lambda (CUTOUT_FUNCTION) or, without one, here.

    `invoke`: for tests, a function from the request dict to the reply dict.
    """
    if not CUTOUT_FUNCTION and invoke is None:
        return person_mask(image_bytes)
    import base64
    import json

    req = {"image_b64": base64.b64encode(image_bytes).decode("ascii")}
    if invoke is None:
        import boto3
        from botocore.config import Config

        try:
            client = boto3.client("lambda", config=Config(read_timeout=90, connect_timeout=10, retries={"max_attempts": 0}))
            res = client.invoke(FunctionName=CUTOUT_FUNCTION, Payload=json.dumps(req).encode("ascii"))
            reply = json.loads(res["Payload"].read() or b"{}")
        except Exception as exc:  # unreachable, too slow, not allowed: the phone does it
            raise CutoutUnavailable(f"the cutout function could not be reached: {exc}") from exc
        if res.get("FunctionError"):
            raise CutoutUnavailable(f"the cutout function failed: {str(reply)[:200]}")
    else:
        reply = invoke(req)
    if reply.get("error") == "not_image":
        raise ValueError("not an image")
    if not reply.get("mask_b64"):
        raise CutoutUnavailable("no mask came back")
    return base64.b64decode(reply["mask_b64"])


def count_use(db, user_id: str, now: datetime | None = None) -> int:
    """One more cutout for this account today (India time); TooMany past the cap."""
    day = (now or datetime.now(timezone.utc)).astimezone(IST).strftime("%Y-%m-%d")
    doc = db["photo_cutouts"].find_one_and_update(
        {"user_id": user_id, "day": day},
        {"$inc": {"n": 1}, "$setOnInsert": {"created_at": datetime.now(timezone.utc)}},
        upsert=True,
        return_document=True,
    )
    n = int((doc or {}).get("n", 1))
    if n > DAILY_CAP:
        raise TooMany("too many photos today")
    return n
