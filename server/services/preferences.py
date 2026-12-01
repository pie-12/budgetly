"""Per-user preference reading and writing.

Kept free of FastAPI so the merge rules can be tested on a detached ``User``
object without a database session.
"""

from __future__ import annotations

from typing import Mapping, Optional

PREFERENCE_FIELDS = ("nlp_enabled", "alerts_enabled", "ocr_auto_tag")

#: What a brand-new account gets. Mirrors the column defaults on ``User``.
DEFAULTS: dict[str, bool] = {
    "nlp_enabled": True,
    "alerts_enabled": True,
    "ocr_auto_tag": True,
}


def read_preferences(user) -> dict[str, bool]:
    """Return the current preferences, falling back to the default for unset columns."""
    preferences: dict[str, bool] = {}
    for field in PREFERENCE_FIELDS:
        stored = getattr(user, field, None)
        preferences[field] = DEFAULTS[field] if stored is None else bool(stored)
    return preferences


def apply_preferences(user, changes: Mapping[str, Optional[bool]]) -> list[str]:
    """Apply only the keys that were actually sent; return the names that changed.

    ``None`` means "not provided", so a client can send a single toggle without
    resetting the other two, and an empty payload is a harmless no-op.
    """
    changed: list[str] = []
    for field in PREFERENCE_FIELDS:
        value = changes.get(field)
        if value is None:
            continue
        current = read_preferences(user)[field]
        setattr(user, field, bool(value))
        if current != bool(value):
            changed.append(field)
    return changed
