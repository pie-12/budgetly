from sqlalchemy import Boolean, Column, String
from server.db.base import Base


class RolePermission(Base):
    """Permission matrix per role, editable from the admin roles page."""

    __tablename__ = "role_permissions"

    role = Column(String(20), primary_key=True)
    permission = Column(String(50), primary_key=True)
    allowed = Column(Boolean, nullable=False, default=False)
