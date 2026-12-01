"""Time-series aggregation for the analytics page.

The endpoint only needs a small amount of data (a page of daily or monthly
buckets), so rows are aggregated in Python: it keeps the query portable across
SQLite and PostgreSQL and makes the bucketing rules unit-testable without a
database.
"""

from __future__ import annotations

from calendar import monthrange
from datetime import date, datetime, timedelta
from decimal import Decimal

Day = date | datetime
Granularity = str  # "day" | "month"

MAX_DAILY_BUCKETS = 366
MAX_MONTHLY_BUCKETS = 60


def normalize_day(value: Day) -> date:
    """Coerce a date or a datetime (naive or aware) to a plain date."""
    return value.date() if isinstance(value, datetime) else value


def month_start(value: datetime) -> date:
    return date(value.year, value.month, 1)


def add_months(anchor: date, months: int) -> date:
    """Shift a month anchor by ``months`` (positive or negative), clamping the day."""
    index = (anchor.year * 12 + anchor.month - 1) + months
    year, month = divmod(index, 12)
    month += 1
    day = min(anchor.day, monthrange(year, month)[1])
    return date(year, month, day)


def default_window(granularity: Granularity, now: datetime | None = None) -> tuple[date, date]:
    """Sensible range when the caller does not pass one.

    Daily view: the last 30 days including today. Monthly view: the current
    month plus the previous 11.
    """
    today = (now or datetime.utcnow()).date()
    if granularity == "month":
        start = add_months(date(today.year, today.month, 1), -11)
        return start, today
    return today - timedelta(days=29), today


def validate_window(granularity: Granularity, start: date, end: date) -> None:
    """Reject inverted or oversized windows so a mistake cannot produce a huge payload."""
    if granularity not in ("day", "month"):
        raise ValueError("granularity must be 'day' or 'month'")
    if start > end:
        raise ValueError("from_date must be on or before to_date")

    if granularity == "day":
        span = (end - start).days + 1
        if span > MAX_DAILY_BUCKETS:
            raise ValueError(f"daily range cannot exceed {MAX_DAILY_BUCKETS} days")
    else:
        months = (end.year - start.year) * 12 + (end.month - start.month) + 1
        if months > MAX_MONTHLY_BUCKETS:
            raise ValueError(f"monthly range cannot exceed {MAX_MONTHLY_BUCKETS} months")


def period_key(value: Day, granularity: Granularity) -> str:
    """Bucket label: ``2026-12-01`` for days, ``2026-12`` for months."""
    day = normalize_day(value)
    return day.strftime("%Y-%m") if granularity == "month" else day.isoformat()


def iter_periods(granularity: Granularity, start: date, end: date):
    """Yield every bucket label in the window, including empty ones."""
    if granularity == "month":
        cursor = date(start.year, start.month, 1)
        last = date(end.year, end.month, 1)
        while cursor <= last:
            yield period_key(cursor, "month")
            cursor = add_months(cursor, 1)
    else:
        cursor = start
        while cursor <= end:
            yield cursor.isoformat()
            cursor += timedelta(days=1)


def build_timeseries(rows, granularity: Granularity, start: date, end: date) -> list[dict]:
    """Aggregate ``(when, amount, direction)`` rows into dense, ordered buckets.

    Buckets without transactions are returned with zeroes so a chart can draw a
    continuous line instead of guessing the gaps.
    """
    buckets = {label: {"period": label, "income": Decimal("0"), "expense": Decimal("0")}
               for label in iter_periods(granularity, start, end)}

    for when, amount, direction in rows:
        label = period_key(when, granularity)
        bucket = buckets.get(label)
        if bucket is None:
            continue  # outside the requested window
        if str(direction).upper() == "INCOME":
            bucket["income"] += Decimal(str(amount))
        else:
            bucket["expense"] += Decimal(str(amount))

    return list(buckets.values())
