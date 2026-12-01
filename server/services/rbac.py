"""Role catalogue, permission matrix and the guards around it.

Pure functions only: the routers own the database, these rules are what the
tests pin down (who may do what, and when a role change would lock everyone out).
"""

from __future__ import annotations

ROLES = ("user", "premium", "admin")

PERMISSIONS = (
    "users:read",
    "users:write",
    "transactions:read",
    "transactions:flag",
    "reports:read",
    "audit:read",
    "notifications:send",
    "roles:manage",
    "settings:read",
    "settings:write",
)

_USER_PERMISSIONS = {"transactions:read"}
_PREMIUM_PERMISSIONS = {"transactions:read", "reports:read"}
_ADMIN_PERMISSIONS = set(PERMISSIONS)

DEFAULT_MATRIX: dict[str, set[str]] = {
    "user": _USER_PERMISSIONS,
    "premium": _PREMIUM_PERMISSIONS,
    "admin": _ADMIN_PERMISSIONS,
}


def normalize_role(value: str) -> str:
    role = str(value or "").strip().lower()
    if role not in ROLES:
        raise ValueError(f"role must be one of: {', '.join(ROLES)}")
    return role


def is_admin_role(role: str | None) -> bool:
    return str(role or "").strip().lower() == "admin"


def default_matrix() -> dict[str, dict[str, bool]]:
    """Flattened ``{role: {permission: allowed}}`` seeded into the database."""
    return {
        role: {permission: permission in DEFAULT_MATRIX[role] for permission in PERMISSIONS}
        for role in ROLES
    }


def can(role: str, permission: str, matrix: dict[str, dict[str, bool]] | None = None) -> bool:
    """Check one permission, falling back to the built-in defaults."""
    if permission not in PERMISSIONS:
        return False
    source = matrix or default_matrix()
    return bool(source.get(str(role or "").lower(), {}).get(permission, False))


def ensure_admin_remains(remaining_admins: int) -> None:
    """Refuse an operation that would leave the system without an active admin."""
    if remaining_admins < 1:
        raise ValueError("At least one active administrator must remain")
