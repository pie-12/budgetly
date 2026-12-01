"""Audit middleware: one row per mutating API call.

Deliberately best-effort — the request has already been handled, and an audit
failure (locked database, malformed token) must never turn a success into a 500.
"""

from __future__ import annotations

import logging
import uuid

from starlette.middleware.base import BaseHTTPMiddleware

from server.core.security import decode_access_token
from server.db.session import SessionLocal
from server.models.audit_log import AuditLog

logger = logging.getLogger(__name__)

MUTATING_METHODS = {"POST", "PUT", "PATCH", "DELETE"}


class AuditMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        response = await call_next(request)

        if request.method in MUTATING_METHODS and request.url.path.startswith("/api/v1"):
            self._record(request, response.status_code)

        return response

    @staticmethod
    def _record(request, status_code: int) -> None:
        try:
            user_id = None
            header = request.headers.get("authorization", "")
            if header.lower().startswith("bearer "):
                payload = decode_access_token(header.split(" ", 1)[1])
                if payload and payload.get("sub"):
                    try:
                        user_id = uuid.UUID(str(payload["sub"]))
                    except ValueError:
                        user_id = None

            session = SessionLocal()
            try:
                session.add(AuditLog(
                    id=uuid.uuid4(),
                    user_id=user_id,
                    action=request.method,
                    path=request.url.path[:255],
                    status_code=status_code,
                    client_ip=request.client.host if request.client else None,
                ))
                session.commit()
            finally:
                session.close()
        except Exception:  # pragma: no cover - never break the request
            logger.warning("Could not write audit log", exc_info=True)
