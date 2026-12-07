"""Category rules that are easy to get wrong and easy to test.

Only the pure parts live here: the routers still own the database lookups, but
name normalisation, duplicate detection, and default-category aggregation are
decided by these helpers.
"""

from __future__ import annotations

from datetime import datetime
from typing import Iterable


def normalize_category_name(name: str) -> str:
    """Trim and collapse whitespace so "  Food   &  Dining " matches "Food & Dining"."""
    return " ".join(str(name).strip().split())


def find_duplicate(existing, candidate: str, exclude_id=None):
    """Return the id of a category whose name collides case-insensitively.

    ``existing`` is an iterable of ``(id, name)`` pairs. The category being
    edited (``exclude_id``) is ignored so renaming to a different case of the
    same name is allowed.
    """
    target = normalize_category_name(candidate).casefold()
    for category_id, name in existing:
        if exclude_id is not None and str(category_id) == str(exclude_id):
            continue
        if normalize_category_name(name).casefold() == target:
            return category_id
    return None


def validate_category_type(value: str) -> str:
    """Normalise and validate the INCOME/EXPENSE discriminator."""
    clean = str(value).strip().upper()
    if clean not in ("INCOME", "EXPENSE"):
        raise ValueError("category type must be INCOME or EXPENSE")
    return clean


def category_group_key(name: str, category_type: str) -> tuple[str, str]:
    """Canonical grouping key for system default categories across users."""
    return (
        normalize_category_name(name).casefold(),
        str(category_type).strip().upper(),
    )


def aggregate_default_categories(rows: Iterable[dict]) -> list[dict]:
    """Group per-user system default category rows into canonical admin summaries.

    Each input row is expected to contain ``id``, ``name``, ``type``, ``icon``,
    ``color``, ``user_id``, ``created_at``, and ``usage_count``.
    """
    groups: dict[tuple[str, str], dict] = {}
    for row in rows:
        norm_name = normalize_category_name(row["name"])
        norm_type = str(row["type"]).strip().upper()
        key = (norm_name.casefold(), norm_type)
        created_at = row.get("created_at") or datetime.utcnow()
        usage = int(row.get("usage_count") or 0)
        is_global = row.get("user_id") is None

        if key not in groups:
            groups[key] = {
                "id": str(row["id"]),
                "name": norm_name,
                "type": norm_type,
                "icon": row.get("icon"),
                "color": row.get("color"),
                "is_default": True,
                "usage_count": usage,
                "users_count": 1 if row.get("user_id") is not None else 0,
                "created_at": created_at,
                "_is_global": is_global,
            }
            continue

        entry = groups[key]
        entry["usage_count"] += usage
        if row.get("user_id") is not None:
            entry["users_count"] += 1
        # Prefer global template (user_id is None), then earliest created_at.
        if (is_global and not entry["_is_global"]) or (
            is_global == entry["_is_global"] and created_at < entry["created_at"]
        ):
            entry["id"] = str(row["id"])
            entry["created_at"] = created_at
            entry["icon"] = row.get("icon") or entry["icon"]
            entry["color"] = row.get("color") or entry["color"]
            entry["_is_global"] = is_global

    results = []
    for entry in groups.values():
        entry.pop("_is_global", None)
        results.append(entry)

    results.sort(key=lambda item: (-item["usage_count"], item["name"].casefold()))
    return results
