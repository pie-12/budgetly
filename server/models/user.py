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

    # Preferences surfaced in /settings. Persisted per user so they survive a
    # reload and can be read by the AI flows (server/routers/ai.py).
    nlp_enabled = Column(Boolean, nullable=False, default=True, server_default=text("true"))
    alerts_enabled = Column(Boolean, nullable=False, default=True, server_default=text("true"))
    ocr_auto_tag = Column(Boolean, nullable=False, default=True, server_default=text("true"))

    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    # Relationships
    wallets = relationship("Wallet", back_populates="user", cascade="all, delete-orphan")
    categories = relationship("Category", back_populates="user", cascade="all, delete-orphan")
    budgets = relationship("Budget", back_populates="user", cascade="all, delete-orphan")
    ai_insights = relationship("AIInsightsLog", back_populates="user", cascade="all, delete-orphan")
