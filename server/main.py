from contextlib import asynccontextmanager
import os
import uuid
from fastapi import FastAPI, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware
from server.core.audit import AuditMiddleware
from server.core.deps import ADMIN_EMAILS
from server.core.security import decode_access_token
from server.db.init_db import init_db
from server.db.session import DB_DIALECT, DATABASE_FALLBACK, SessionLocal, check_database, get_db
from server.models.system_setting import SystemSetting
from server.models.user import User
from server.schemas.common import APIResponse
from server.services.rbac import is_admin_role
from server.services.system_settings import (
    DEFAULT_SETTINGS,
    get_cached_maintenance_mode,
    invalidate_maintenance_cache,
    parse_bool,
    set_cached_maintenance_mode,
)
from server.routers import (
    auth,
    users,
    wallets,
    categories,
    transactions,
    budgets,
    analytics,
    ai,
    admin,
    notifications,
)

def should_skip_startup_init_db(raw_flag: str | None = None) -> bool:
    """Return whether ``init_db()`` should be skipped during FastAPI lifespan startup.

    On managed cloud hosts (e.g. Render Free), migrations and baseline seeding
    run once during the deploy build so cold-start wakeups do not stall on
    repeated schema inspection round-trips to Supabase.
    """
    value = os.getenv("SKIP_STARTUP_INIT_DB", "false") if raw_flag is None else raw_flag
    return value.strip().lower() in {"1", "true", "yes", "on"}


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize DB & Seed baseline data on startup unless handled at deploy time.
    if not should_skip_startup_init_db():
        init_db()
    yield

app = FastAPI(
    title="Budgetly Core API",
    version="1.0.0",
    description="RESTful API for Budgetly - AI-powered Smart Personal Financial Management Platform",
    lifespan=lifespan
)

MAINTENANCE_EXEMPT_PATHS = {
    "/",
    "/docs",
    "/redoc",
    "/openapi.json",
    "/api/v1/system/status",
    "/api/v1/health",
    "/api/v1/auth/login",
    "/api/v1/auth/google/config",
    "/api/v1/auth/google/url",
    "/api/v1/auth/google/callback",
    "/api/v1/auth/google",
    "/api/v1/auth/2fa/setup",
    "/api/v1/auth/2fa/verify",
    "/api/v1/auth/me",
}


def _open_request_db(target_app: FastAPI):
    override = target_app.dependency_overrides.get(get_db)
    if override is not None:
        gen = override()
        return next(gen), gen
    return SessionLocal(), None


def _close_request_db(db, gen) -> None:
    if gen is not None:
        gen.close()
    elif db is not None:
        db.close()


def is_maintenance_exempt_path(path: str, method: str) -> bool:
    """Routes that remain reachable during maintenance (health, login, status, admin)."""
    if method.upper() == "OPTIONS":
        return True
    if path in MAINTENANCE_EXEMPT_PATHS:
        return True
    if path.startswith("/api/v1/admin"):
        return True
    return False


def read_maintenance_mode(target_app: FastAPI) -> bool:
    """Safely resolve global ``maintenance_mode`` with short TTL cache keyed per DB binding."""
    override = target_app.dependency_overrides.get(get_db)
    cache_key = (id(target_app), id(override))
    cached = get_cached_maintenance_mode(cache_key)
    if cached is not None:
        return cached

    db = None
    gen = None
    try:
        db, gen = _open_request_db(target_app)
        row = db.query(SystemSetting).filter(SystemSetting.key == "maintenance_mode").first()
        value = parse_bool(row.value if row else DEFAULT_SETTINGS["maintenance_mode"])
        set_cached_maintenance_mode(cache_key, value)
        return value
    except Exception:
        return False
    finally:
        _close_request_db(db, gen)


def _request_is_active_admin(request, target_app: FastAPI) -> bool:
    header = request.headers.get("authorization", "")
    if not header.lower().startswith("bearer "):
        return False

    payload = decode_access_token(header.split(" ", 1)[1].strip())
    if not payload or payload.get("purpose") not in (None, "access") or not payload.get("sub"):
        return False

    try:
        user_uuid = uuid.UUID(str(payload["sub"]))
    except ValueError:
        return False

    db = None
    gen = None
    try:
        db, gen = _open_request_db(target_app)
        user = db.query(User).filter(User.id == user_uuid).first()
        if not user or not getattr(user, "is_active", True):
            return False
        email_match = bool(user.email) and user.email.lower().strip() in ADMIN_EMAILS
        return is_admin_role(getattr(user, "role", None)) or email_match
    except Exception:
        return False
    finally:
        _close_request_db(db, gen)


class MaintenanceMiddleware(BaseHTTPMiddleware):
    """Block non-admin user endpoints with HTTP 503 while maintenance_mode is enabled."""

    async def dispatch(self, request, call_next):
        if (
            not is_maintenance_exempt_path(request.url.path, request.method)
            and read_maintenance_mode(request.app)
            and not _request_is_active_admin(request, request.app)
        ):
            return JSONResponse(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                content={"detail": "System is currently under maintenance. Please try again later."},
            )
        return await call_next(request)


def resolve_cors_origins() -> tuple[list[str], bool]:
    """Resolve CORS origins from CORS_ORIGINS (plus FRONTEND_URL) or allow all locally."""
    raw = os.getenv("CORS_ORIGINS", "").strip()
    if not raw or raw == "*":
        return ["*"], False

    origins = [origin.strip().rstrip("/") for origin in raw.split(",") if origin.strip()]
    frontend_url = os.getenv("FRONTEND_URL", "").strip().rstrip("/")
    if frontend_url and frontend_url not in origins:
        origins.append(frontend_url)
    return origins or ["*"], bool(origins)


CORS_ALLOW_ORIGINS, CORS_ALLOW_CREDENTIALS = resolve_cors_origins()

# Register API v1 Routers
API_V1_PREFIX = "/api/v1"
app.add_middleware(AuditMiddleware)
app.add_middleware(MaintenanceMiddleware)
# Registered last so CORS headers still wrap early 503 maintenance responses.
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ALLOW_ORIGINS,
    allow_credentials=CORS_ALLOW_CREDENTIALS,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(auth.router, prefix=API_V1_PREFIX)
app.include_router(users.router, prefix=API_V1_PREFIX)
app.include_router(wallets.router, prefix=API_V1_PREFIX)
app.include_router(categories.router, prefix=API_V1_PREFIX)
app.include_router(transactions.router, prefix=API_V1_PREFIX)
app.include_router(budgets.router, prefix=API_V1_PREFIX)
app.include_router(analytics.router, prefix=API_V1_PREFIX)
app.include_router(ai.router, prefix=API_V1_PREFIX)
app.include_router(admin.router, prefix=API_V1_PREFIX)
app.include_router(notifications.router, prefix=API_V1_PREFIX)

@app.get("/")
def read_root():
    return {
        "project": "Budgetly",
        "description": "Smart Personal Financial Management Platform",
        "version": "1.0.0",
        "docs_url": "/docs"
    }

@app.get("/api/v1/system/status")
def system_status():
    """Public flags the UI needs before signing in (maintenance mode, version).

    Read directly from the settings table with a short-lived session so the
    endpoint stays usable while the rest of the app is being put into
    maintenance.
    """
    maintenance = read_maintenance_mode(app)

    return APIResponse(
        data={
            "service": "budgetly-core",
            "version": app.version,
            "maintenance_mode": maintenance,
        },
        message="System status retrieved successfully",
    )


@app.api_route("/api/v1/health", methods=["GET", "HEAD"])
def health_check(response: Response):
    """Liveness/readiness probe.

    Pings the database on every call and returns HTTP 503 when it is unreachable,
    so orchestrators (Docker Compose healthcheck, load balancers) can react.
    """
    database_reachable = check_database()
    if not database_reachable:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    return {
        "status": "ok" if database_reachable else "degraded",
        "service": "budgetly-core",
        "version": app.version,
        "database": {
            "status": "connected" if database_reachable else "unreachable",
            "dialect": DB_DIALECT,
            "fallback": DATABASE_FALLBACK,
        }
    }
