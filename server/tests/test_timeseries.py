"""Tests for the analytics time-series bucketing.

The endpoint delegates all grouping to ``server.services.timeseries`` so the
rules can be pinned down here without a database: dense buckets, month labels,
window validation and the default ranges the UI relies on.
"""

import unittest
from datetime import date, datetime
from decimal import Decimal

from server.services import timeseries


def row(day: str, amount: str, direction: str):
    return (datetime.fromisoformat(day), Decimal(amount), direction)


class PeriodKeyTests(unittest.TestCase):
    def test_day_label_is_iso_date(self):
        self.assertEqual(timeseries.period_key(datetime(2026, 12, 1, 9, 30), "day"), "2026-12-01")

    def test_month_label_is_year_month(self):
        self.assertEqual(timeseries.period_key(datetime(2026, 12, 1), "month"), "2026-12")

    def test_date_and_datetime_produce_the_same_label(self):
        self.assertEqual(
            timeseries.period_key(date(2026, 3, 5), "day"),
            timeseries.period_key(datetime(2026, 3, 5, 23, 59), "day"),
        )


class DefaultWindowTests(unittest.TestCase):
    def test_daily_window_is_thirty_days_including_today(self):
        start, end = timeseries.default_window("day", datetime(2026, 12, 1))
        self.assertEqual(end, date(2026, 12, 1))
        self.assertEqual(start, date(2026, 11, 2))
        self.assertEqual((end - start).days + 1, 30)

    def test_monthly_window_covers_twelve_months(self):
        start, end = timeseries.default_window("month", datetime(2026, 12, 1))
        self.assertEqual(start, date(2026, 1, 1))
        self.assertEqual(end, date(2026, 12, 1))

    def test_window_handles_year_boundary(self):
        start, _ = timeseries.default_window("month", datetime(2026, 2, 10))
        self.assertEqual(start, date(2025, 3, 1))


class ValidateWindowTests(unittest.TestCase):
    def test_inverted_range_is_rejected(self):
        with self.assertRaises(ValueError):
            timeseries.validate_window("day", date(2026, 12, 2), date(2026, 12, 1))

    def test_daily_cap(self):
        with self.assertRaises(ValueError):
            timeseries.validate_window("day", date(2024, 1, 1), date(2026, 1, 1))

    def test_monthly_cap(self):
        with self.assertRaises(ValueError):
            timeseries.validate_window("month", date(2019, 1, 1), date(2026, 12, 1))

    def test_unknown_granularity_is_rejected(self):
        with self.assertRaises(ValueError):
            timeseries.validate_window("week", date(2026, 12, 1), date(2026, 12, 7))

    def test_valid_range_passes(self):
        timeseries.validate_window("day", date(2026, 11, 1), date(2026, 11, 30))
        timeseries.validate_window("month", date(2026, 1, 1), date(2026, 12, 31))


class BuildTimeseriesTests(unittest.TestCase):
    def test_empty_window_returns_dense_zero_buckets(self):
        points = timeseries.build_timeseries([], "day", date(2026, 12, 1), date(2026, 12, 3))
        self.assertEqual([p["period"] for p in points], ["2026-12-01", "2026-12-02", "2026-12-03"])
        self.assertTrue(all(p["income"] == 0 and p["expense"] == 0 for p in points))

    def test_splits_income_and_expense(self):
        rows = [
            row("2026-12-01T08:00:00", "50000", "EXPENSE"),
            row("2026-12-01T09:00:00", "120000", "expense"),
            row("2026-12-01T10:00:00", "1000000", "INCOME"),
        ]
        points = timeseries.build_timeseries(rows, "day", date(2026, 12, 1), date(2026, 12, 1))
        self.assertEqual(points[0]["expense"], Decimal("170000"))
        self.assertEqual(points[0]["income"], Decimal("1000000"))

    def test_rows_outside_the_window_are_ignored(self):
        rows = [row("2026-11-30T23:00:00", "999", "EXPENSE")]
        points = timeseries.build_timeseries(rows, "day", date(2026, 12, 1), date(2026, 12, 2))
        self.assertEqual(sum(p["expense"] for p in points), 0)

    def test_month_granularity_sums_days(self):
        rows = [
            row("2026-10-05T10:00:00", "100", "EXPENSE"),
            row("2026-10-28T10:00:00", "250", "EXPENSE"),
            row("2026-11-02T10:00:00", "400", "EXPENSE"),
        ]
        points = timeseries.build_timeseries(rows, "month", date(2026, 10, 1), date(2026, 11, 30))
        self.assertEqual([p["period"] for p in points], ["2026-10", "2026-11"])
        self.assertEqual(points[0]["expense"], Decimal("350"))
        self.assertEqual(points[1]["expense"], Decimal("400"))

    def test_decimal_amounts_do_not_lose_precision(self):
        rows = [row("2026-12-01T00:00:00", "0.10", "EXPENSE"), row("2026-12-01T00:00:01", "0.20", "EXPENSE")]
        points = timeseries.build_timeseries(rows, "day", date(2026, 12, 1), date(2026, 12, 1))
        self.assertEqual(points[0]["expense"], Decimal("0.30"))


if __name__ == "__main__":
    unittest.main()
