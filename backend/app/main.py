"""
FinSight AI — Main FastAPI Application
=======================================
Entry point for the backend server.
Hosts the auth, expenses/transactions, ML and premium (AI) routers.
"""

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from contextlib import asynccontextmanager
import asyncio
import logging
import os

from app.config import settings
from app.routes import ml, expenses, auth, premium, advisor, ai
from app.db import DatabaseManager
from app.ml.population import load_population_model
from app.rag.knowledge_base import get_knowledge_base
from app.ml import registry
from app.services.ledger import ensure_indexes, migrate_legacy_records

# Plain structured-ish logs to stdout (Render/Docker collect them). Gunicorn/uvicorn keep their own handlers.
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# MongoDB connection lifespan
# ---------------------------------------------------------------------------
def _warm_models() -> None:
    """Build the peer model and the RAG index (CPU work, run off the event loop)."""
    load_population_model()
    get_knowledge_base()
    registry.build()  # log what's running


async def _warm_up() -> None:
    """Startup work that requests don't need to wait for. Each piece also builds on first use."""
    try:
        await asyncio.to_thread(_warm_models)
    except Exception:
        logger.exception("Model warm-up failed; it will be retried on first use")
    if DatabaseManager.db is None:
        return
    try:
        await ensure_indexes(DatabaseManager.db)
        await migrate_legacy_records(DatabaseManager.db)
    except Exception:
        logger.exception("Index setup or legacy migration failed")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Start answering as soon as MongoDB replies; models, indexes and the legacy migration
    finish in the background so a sleeping free-tier server wakes quickly.
    If the database is unreachable and DEBUG is True, the API still binds so the Vite proxy
    gets a live server. Production (DEBUG=False) fails fast so bad deploys are obvious.
    """
    settings.validate_startup()
    try:
        await DatabaseManager.connect_to_database()
    except Exception:
        logger.exception("MongoDB connection failed at startup")
        if not settings.DEBUG:
            raise
        logger.warning(
            "DEBUG=True: starting API without MongoDB. Fix backend/.env (MONGODB_URI) or start "
            "mongod; DB routes will 500 until the database is reachable."
        )
    warm_up = asyncio.create_task(_warm_up())
    yield
    warm_up.cancel()
    await DatabaseManager.close_database_connection()

# ---------------------------------------------------------------------------
# App Initialization
# ---------------------------------------------------------------------------
app = FastAPI(
    title=settings.APP_NAME,
    description="Intelligent Financial Forecasting & Advisory System",
    version="1.0.0",
    lifespan=lifespan
)

# ---------------------------------------------------------------------------
# CORS — Allow frontend to communicate with backend
# ---------------------------------------------------------------------------
# Only the origins listed in ALLOWED_ORIGINS may call the API from a browser.
app.add_middleware(GZipMiddleware, minimum_size=1000)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Global Exception Handler
# ---------------------------------------------------------------------------
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    """Log any unhandled exception and answer with a plain JSON 500."""
    logger.exception("Unhandled exception on %s", request.url.path)
    
    return JSONResponse(
        status_code=500,
        content={
            "detail": "Internal Server Error",
        },
    )

# ---------------------------------------------------------------------------
# Include API Routers
# ---------------------------------------------------------------------------
app.include_router(auth.router)
app.include_router(ml.router)
app.include_router(expenses.router)
app.include_router(expenses.tx_router)
app.include_router(premium.router)
app.include_router(advisor.router)
app.include_router(ai.router)

# ---------------------------------------------------------------------------
# Health Check
# ---------------------------------------------------------------------------
@app.get("/")
def health_check():
    """Simple health-check endpoint."""
    return {
        "status": "ok",
        "message": "FinSight AI API is running",
    }


@app.api_route("/api/live", methods=["GET", "HEAD"])
async def api_live():
    """Liveness only, for Render's health check. Render calls it every few seconds while the
    server is awake, so it must not reach MongoDB: that traffic counts against the free plan's
    monthly data. The port only opens once MongoDB has answered at startup. `commit` is the
    deployed commit, set by Render; the monthly redeploy job reads it."""
    return {"status": "ok", "commit": os.getenv("RENDER_GIT_COMMIT")}


@app.api_route("/api/health", methods=["GET", "HEAD"])
async def api_health():
    """Liveness + MongoDB readiness. HEAD is accepted because uptime monitors often send it."""
    if DatabaseManager.db is None:
        try:
            await DatabaseManager.connect_to_database()
        except Exception as e:
            return JSONResponse(
                status_code=503,
                content={
                    "status": "degraded",
                    "mongodb": "disconnected",
                    "detail": str(e) if settings.DEBUG else "Database unavailable",
                },
            )
    try:
        await DatabaseManager.client.admin.command("ping")
        return {"status": "ok", "mongodb": "connected"}
    except Exception as e:
        return JSONResponse(
            status_code=503,
            content={
                "status": "degraded",
                "mongodb": "error",
                "detail": str(e) if settings.DEBUG else "Database error",
            },
        )
