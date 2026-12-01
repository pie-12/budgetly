import uuid
from datetime import datetime
from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Uuid
from server.db.base import Base


class AuditLog(Base):
    """One row per mutating API call, written by ``server.core.audit``.

    Best-effort by design: an audit failure must never fail the user's request.
    """

    __tablename__ = "audit_logs"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    action = Column(String(20), nullable=False)  # HTTP method
    path = Column(String(255), nullable=False, index=True)
    status_code = Column(Integer, nullable=False)
    client_ip = Column(String(45), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False, index=True)
