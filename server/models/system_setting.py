from datetime import datetime
from sqlalchemy import Column, DateTime, String, Text
from server.db.base import Base


class SystemSetting(Base):
    """Simple key/value store for the admin settings page (maintenance mode, AI thresholds, SMTP)."""

    __tablename__ = "system_settings"

    key = Column(String(100), primary_key=True)
    value = Column(Text, nullable=False, default="")
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
