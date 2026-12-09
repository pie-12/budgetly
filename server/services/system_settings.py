"""System settings defaults and coercion for the admin settings page.

Stored as strings so one table can hold booleans, numbers and free text; the
helpers below keep the conversion rules in one tested place.
"""

from __future__ import annotations

import threading
import time
from typing import Optional

DEFAULT_SETTINGS: dict[str, str] = {
    "maintenance_mode": "false",
    "ai_model": "gemini-3.8-flash",
    "ocr_confidence_threshold": "0.75",
    "smtp_host": "",
    "smtp_port": "587",
    "smtp_user": "",
    "two_factor_required": "false",
    "free_tier_limit": "15000000",
    "premium_tier_limit": "100000000",
}

BOOLEAN_KEYS = {"maintenance_mode", "two_factor_required"}
TIER_LIMIT_KEYS = ("free_tier_limit", "premium_tier_limit")


def validate_tier_limit_amount(value, label: str) -> str:
    """Ensure tier budget caps are strictly positive finite integer-like amounts."""
    try:
        parsed = int(float(str(value).strip()))
    except (TypeError, ValueError):
        raise ValueError(f"{label} must be a valid positive number")
    if parsed <= 0:
        raise ValueError(f"{label} must be greater than 0")
    return str(parsed)


def normalize_value(value) -> str:
    """Booleans become "true"/"false"; everything else is stringified and trimmed."""
    if isinstance(value, bool):
        return "true" if value else "false"
    return str(value).strip()


def merge_defaults(stored: dict[str, str]) -> dict[str, str]:
    """Every known key always exists, with stored values taking precedence."""
    merged = dict(DEFAULT_SETTINGS)
    merged.update({key: normalize_value(value) for key, value in stored.items()})
    return merged


def parse_bool(value, default: bool = False) -> bool:
    if isinstance(value, bool):
        return value
    text = str(value or "").strip().lower()
    if text in ("true", "1", "yes", "on"):
        return True
    if text in ("false", "0", "no", "off"):
        return False
    return default


def validate_settings_payload(payload) -> dict[str, str]:
    """Reject unknown keys instead of silently storing typos forever."""
    if not isinstance(payload, dict):
        raise ValueError("settings must be an object")
    unknown = [key for key in payload if key not in DEFAULT_SETTINGS]
    if unknown:
        raise ValueError(f"unknown setting(s): {', '.join(sorted(unknown))}")
    return {key: normalize_value(value) for key, value in payload.items()}


MAINTENANCE_CACHE_TTL_SECONDS = 5.0
_maintenance_cache_lock = threading.Lock()
_maintenance_cache: dict[tuple[int, int], tuple[bool, float]] = {}


def get_cached_maintenance_mode(cache_key: tuple[int, int]) -> Optional[bool]:
    """Return cached ``maintenance_mode`` if still within the short TTL window."""
    now = time.monotonic()
    with _maintenance_cache_lock:
        entry = _maintenance_cache.get(cache_key)
        if entry is None:
            return None
        value, expires_at = entry
        if now >= expires_at:
            _maintenance_cache.pop(cache_key, None)
            return None
        return value


def set_cached_maintenance_mode(cache_key: tuple[int, int], value: bool) -> None:
    """Cache resolved ``maintenance_mode`` for a short TTL window."""
    expires_at = time.monotonic() + MAINTENANCE_CACHE_TTL_SECONDS
    with _maintenance_cache_lock:
        _maintenance_cache[cache_key] = (value, expires_at)


def invalidate_maintenance_cache() -> None:
    """Clear all cached ``maintenance_mode`` entries (called when settings change)."""
    with _maintenance_cache_lock:
        _maintenance_cache.clear()
