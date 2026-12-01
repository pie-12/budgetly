"""Notification audience rules and inbox shaping."""

from __future__ import annotations

AUDIENCES = ("ALL", "ADMIN")


def normalize_audience(value: str | None) -> str:
    audience = str(value or "ALL").strip().upper()
    if audience not in AUDIENCES:
        raise ValueError(f"audience must be one of: {', '.join(AUDIENCES)}")
    return audience


def is_visible(audience: str, role: str | None) -> bool:
    """A broadcast is visible to everyone, or to administrators only."""
    if audience == "ALL":
        return True
    if audience == "ADMIN":
        return str(role or "").strip().lower() == "admin"
    return False


def build_inbox(notifications, read_ids: set, role: str | None) -> list[dict]:
    """Shape visible notifications for a user, newest first, with a read flag."""
    items: list[dict] = []
    for notification in notifications:
        if not is_visible(notification.audience, role):
            continue
        items.append({
            "id": str(notification.id),
            "title": notification.title,
            "message": notification.message,
            "audience": notification.audience,
            "created_at": notification.created_at,
            "is_read": notification.id in read_ids,
        })
    items.sort(key=lambda item: item["created_at"], reverse=True)
    return items
