import os
import logging
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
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


def create_configured_engine(database_url: str):
    """Build a SQLAlchemy engine tuned for either SQLite or managed PostgreSQL."""
    if database_url.startswith("sqlite"):
        return create_engine(database_url, connect_args={"check_same_thread": False})
    return create_engine(
        database_url,
        pool_pre_ping=True,
        pool_recycle=300,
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
