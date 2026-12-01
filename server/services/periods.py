"""Month-window helpers shared by the analytics and budget routers.

A ``YYYY-MM`` string from the client becomes a half-open range
``[first_day 00:00, first_day_of_next_month 00:00)`` so the end of the month is
included without relying on 23:59:59 rounding.
"""

from __future__ import annotations

import re
from datetime import datetime

from server.services.timeseries import add_months

# ASCII digits only: ``strptime`` and ``int`` also accept full-width digits such
# as "２０２６", which would be stored as a month_year that no other query matches.
MONTH_PATTERN = re.compile(r"[0-9]{4}-[0-9]{2}")

# ``9999-12`` cannot be shifted to a next month (year 10000 is out of range), so
# the upper bound stays one year below the datetime limit.
MIN_YEAR = 1900
MAX_YEAR = 9998


def parse_month(value: str | None, now: datetime | None = None) -> tuple[str, datetime, datetime]:
    """Return ``(label, start, end_exclusive)`` for a ``YYYY-MM`` month.

    ``None`` means the current month. Raises ``ValueError`` for anything that is
    not a real calendar month, so the router can answer 400 instead of silently
    summing the wrong period.
    """
    if value is None:
        reference = now or datetime.utcnow()
        label = reference.strftime("%Y-%m")
    else:
        label = str(value).strip()
        # strptime accepts "2026-1"; the contract is a zero-padded "YYYY-MM" that
        # matches the month_year column, so enforce the exact shape.
        if not MONTH_PATTERN.fullmatch(label):
            raise ValueError("month must use the YYYY-MM format")

    try:
        start = datetime.strptime(label, "%Y-%m")
    except ValueError:
        raise ValueError("month must use the YYYY-MM format")

    if not MIN_YEAR <= start.year <= MAX_YEAR:
        raise ValueError(f"month must be between {MIN_YEAR}-01 and {MAX_YEAR}-12")

    next_month = add_months(start.date(), 1)
    end = datetime(next_month.year, next_month.month, 1)
    return label, start, end


def month_bounds(month: str | None, now: datetime | None = None) -> tuple[datetime, datetime]:
    """Just the half-open range, for callers that do not need the label."""
    _, start, end = parse_month(month, now)
    return start, end
