import os
import logging
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import NullPool
from dotenv import load_dotenv

load_dotenv()

logger = logging.getLogger(__name__)

DEFAULT_LOCAL_DATABASE_URL = "postgresql+psycopg2://budgetly_user:budgetly_secure_password_2026@localhost:5432/budgetly_db"


def normalize_database_url(raw_url: str) -> str:
    """Normalize cloud Postgres schemes (postgres://, postgresql://) for psycopg2."""
    url = raw_url.strip()
    if url.startswith("postgres://"):
        return url.replace("postgres://", "postgresql+psycopg2://", 1)
    if url.startswith("postgresql://"):
        return url.replace("postgresql://", "postgresql+psycopg2://", 1)
    return url


def is_sqlite_fallback_allowed(raw_flag: str | None = None) -> bool:
    """Return whether DB connection errors may fall back to local SQLite."""
    value = os.getenv("ALLOW_SQLITE_FALLBACK", "true") if raw_flag is None else raw_flag
    return value.strip().lower() not in {"0", "false", "no", "off"}


def is_null_pool_enabled(database_url: str, raw_flag: str | None = None) -> bool:
    """Use NullPool when explicitly enabled or when targeting Supabase Transaction Pooler (:6543)."""
    flag = os.getenv("DB_USE_NULL_POOL", "") if raw_flag is None else raw_flag
    if flag.strip():
        return flag.strip().lower() in {"1", "true", "yes", "on"}
    return ":6543/" in database_url or database_url.endswith(":6543")


def _env_int(name: str, default: int, minimum: int = 1) -> int:
    raw = os.getenv(name, "").strip()
    if not raw:
        return default
    try:
        return max(int(raw), minimum)
    except ValueError:
        logger.warning("Invalid integer for %s=%r; using default %d", name, raw, default)
        return default


def create_configured_engine(database_url: str):
    """Build a SQLAlchemy engine tuned for either SQLite or managed PostgreSQL."""
    if database_url.startswith("sqlite"):
        return create_engine(database_url, connect_args={"check_same_thread": False})
    if is_null_pool_enabled(database_url):
        return create_engine(database_url, poolclass=NullPool)
    return create_engine(
        database_url,
        pool_pre_ping=True,
        pool_size=_env_int("DB_POOL_SIZE", 5, minimum=1),
        max_overflow=_env_int("DB_MAX_OVERFLOW", 5, minimum=0),
        pool_timeout=_env_int("DB_POOL_TIMEOUT", 30, minimum=1),
        pool_recycle=_env_int("DB_POOL_RECYCLE", 300, minimum=30),
    )


DATABASE_URL = normalize_database_url(os.getenv("DATABASE_URL", DEFAULT_LOCAL_DATABASE_URL))
DATABASE_FALLBACK = False

try:
    engine = create_configured_engine(DATABASE_URL)
    # Test connection
    with engine.connect() as conn:
        pass
except Exception as e:
    if not is_sqlite_fallback_allowed():
        logger.error("Could not connect to PostgreSQL and ALLOW_SQLITE_FALLBACK=false: %s", e)
        raise
    logger.warning(f"Could not connect to PostgreSQL ({DATABASE_URL}): {e}. Falling back to SQLite for local development.")
    DATABASE_URL = "sqlite:///./budgetly.db"
    engine = create_configured_engine(DATABASE_URL)
    DATABASE_FALLBACK = True

# Dialect actually serving the API right now ("postgresql" or "sqlite").
DB_DIALECT = engine.dialect.name

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def check_database() -> bool:
    """Ping the active database so health checks report the real connection state."""
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return True
    except Exception:
        logger.exception("Database health probe failed")
        return False

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
