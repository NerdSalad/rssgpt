import threading
from contextlib import asynccontextmanager

from fastapi import FastAPI

from backend.api.v1.analytics import router as analytics_router
from backend.api.v1.auth import router as auth_router
from backend.api.v1.contact import router as contact_router
from backend.api.v1.health import router as health_router
from backend.api.v1.news import router as news_router
from backend.api.v1.photo import router as photo_router
from backend.api.v1.posts import router as posts_router
from backend.api.v1.profile import router as profile_router
from backend.api.v1.questions import router as questions_router
from backend.api.v1.scheduler import router as scheduler_router
from backend.api.v1.sentinel import router as sentinel_router
from backend.api.v1.track import router as track_router
from backend.core.http import register_http_layer
from backend.core.config import settings
from backend.db.indexes import ensure_auth_indexes, ensure_phase2_indexes, ensure_phase3_indexes


def _warm_rag_cache() -> None:
    """Load FAISS + chunks + title embeddings into memory in the background
    so the first user request doesn't pay the ~40-50s cold-start cost."""
    try:
        from backend.pipeline_cli import ensure_rag_stack
        ensure_rag_stack(settings)
    except Exception as exc:
        # Non-fatal — first request will warm the cache instead
        import logging
        logging.getLogger(__name__).warning("RAG pre-warm failed: %s", exc)


# Guards the startup work so it happens once per process, whatever calls it.
#
# Under Gunicorn the lifespan runs once and this changes nothing. Under Mangum
# it runs on *every* invocation, so the thirty-three create_index calls below
# were round-tripping to Atlas on every single HTTP request: measured at 1.4s,
# which was most of what a warm request cost. The dashboard makes five calls,
# so a page load paid it five times over.
#
# A lock as well as a flag, because the pre-warm thread and a request can be
# inside here at once and two threads creating the same indexes is the race
# this is meant to end, not start.
_startup_done = False
_startup_lock = threading.Lock()


def _run_startup_once() -> None:
    global _startup_done
    if _startup_done:
        return
    with _startup_lock:
        if _startup_done:
            return
        try:
            ensure_auth_indexes()
            ensure_phase2_indexes()
            ensure_phase3_indexes()
        except Exception as exc:
            # Tolerated, so a request is not failed by an unreachable database -
            # but not latched: the flag stays unset and the next request tries
            # again. Latching it here would leave a container serving every
            # later request without indexes, with nothing to say so.
            import logging
            logging.getLogger(__name__).warning("MongoDB index creation skipped, will retry: %s", exc)
            return
        _startup_done = True
    # Pre-warm the RAG stack in the background so the first generate request is fast
    threading.Thread(target=_warm_rag_cache, daemon=True).start()


@asynccontextmanager
async def app_lifespan(_: FastAPI):
    _run_startup_once()
    yield


# The interactive docs list every route; they stay local-only, like the
# source videos (backend/rssgpt.py show_sources).
_local = settings.app_env.strip().lower() in {"development", "dev", "local", "test", "testing"}
app = FastAPI(
    title="RSS-GPT Backend",
    lifespan=app_lifespan,
    docs_url="/docs" if _local else None,
    redoc_url="/redoc" if _local else None,
    openapi_url="/openapi.json" if _local else None,
)
register_http_layer(app)
app.include_router(health_router, prefix="/api/v1")
app.include_router(auth_router, prefix="/api/v1")
app.include_router(news_router, prefix="/api/v1")
app.include_router(photo_router, prefix="/api/v1")
app.include_router(profile_router, prefix="/api/v1")
app.include_router(questions_router, prefix="/api/v1")
app.include_router(posts_router, prefix="/api/v1")
app.include_router(contact_router, prefix="/api/v1")
app.include_router(track_router, prefix="/api/v1")
app.include_router(analytics_router, prefix="/api/v1")
app.include_router(sentinel_router, prefix="/api/v1")
app.include_router(scheduler_router, prefix="/api/v1")
