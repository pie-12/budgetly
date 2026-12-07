"""Notification audience rules and inbox shaping."""

from __future__ import annotations

AUDIENCES = ("ALL", "ADMIN")
DIRECT_AUDIENCE = "USER"


def normalize_audience(value: str | None, *, allow_user: bool = False) -> str:
    audience = str(value or "ALL").strip().upper()
    allowed = (*AUDIENCES, DIRECT_AUDIENCE) if allow_user else AUDIENCES
    if audience not in allowed:
        raise ValueError(f"audience must be one of: {', '.join(allowed)}")
    return audience


def is_visible(
    audience: str,
    role: str | None,
    *,
    target_user_id=None,
    user_id=None,
) -> bool:
    """A notification is visible to everyone, to admins only, or to one target user."""
    if audience == "ALL":
        return True
    if audience == "ADMIN":
        return str(role or "").strip().lower() == "admin"
    if audience == DIRECT_AUDIENCE:
        return target_user_id is not None and user_id is not None and str(target_user_id) == str(user_id)
    return False


def build_inbox(
    notifications,
    read_ids: set,
    role: str | None,
    *,
    user_id=None,
) -> list[dict]:
    """Shape visible notifications for a user, newest first, with a read flag."""
    items: list[dict] = []
    for notification in notifications:
        target_id = getattr(notification, "target_user_id", None)
        if not is_visible(
            notification.audience,
            role,
            target_user_id=target_id,
            user_id=user_id,
        ):
            continue
        items.append({
            "id": str(notification.id),
            "title": notification.title,
            "message": notification.message,
            "audience": notification.audience,
            "target_user_id": str(target_id) if target_id else None,
            "created_at": notification.created_at,
            "is_read": notification.id in read_ids,
        })
    items.sort(key=lambda item: item["created_at"], reverse=True)
    return items
