import uuid
from datetime import datetime
from sqlalchemy import Boolean, Column, String, DateTime, Uuid, text
from sqlalchemy.orm import relationship
from server.db.base import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String(255), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    full_name = Column(String(100), nullable=True)

    # RBAC: "user" | "premium" | "admin". Kept as a string so a new tier does not
    # need a database enum migration.
    role = Column(String(20), nullable=False, default="user", server_default=text("'user'"))
    is_active = Column(Boolean, nullable=False, default=True, server_default=text("true"))

    # Preferences surfaced in /settings. Persisted per user so they survive a
    # reload and can be read by the AI flows (server/routers/ai.py).
    nlp_enabled = Column(Boolean, nullable=False, default=True, server_default=text("true"))
    alerts_enabled = Column(Boolean, nullable=False, default=True, server_default=text("true"))
    ocr_auto_tag = Column(Boolean, nullable=False, default=True, server_default=text("true"))

    # Two-factor authentication (RFC 6238 TOTP). When `two_factor_required` is
    # enabled globally in system settings, Admin accounts must verify TOTP on login.
    totp_secret = Column(String(64), nullable=True)
    totp_enabled = Column(Boolean, nullable=False, default=False, server_default=text("false"))

    # Third-party OAuth identity (e.g. Google Sign-In).
    auth_provider = Column(String(20), nullable=False, default="local", server_default=text("'local'"))
    google_id = Column(String(255), unique=True, nullable=True, index=True)
    avatar_url = Column(String(512), nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    # Relationships
    wallets = relationship("Wallet", back_populates="user", cascade="all, delete-orphan")
    categories = relationship("Category", back_populates="user", cascade="all, delete-orphan")
    budgets = relationship("Budget", back_populates="user", cascade="all, delete-orphan")
    ai_insights = relationship("AIInsightsLog", back_populates="user", cascade="all, delete-orphan")
