"""Tests for the month window helper used by analytics and budgets.

The bug this guards against: summing a category or an income/expense total
without a month filter silently returned all-time figures on a monthly
dashboard.
"""

import unittest
from datetime import datetime

from server.services.periods import month_bounds, parse_month


class ParseMonthTests(unittest.TestCase):
    def test_explicit_month_returns_half_open_range(self):
        label, start, end = parse_month("2026-10")
        self.assertEqual(label, "2026-10")
        self.assertEqual(start, datetime(2026, 10, 1))
        self.assertEqual(end, datetime(2026, 11, 1))

    def test_december_rolls_into_the_next_year(self):
        _, start, end = parse_month("2026-12")
        self.assertEqual(start, datetime(2026, 12, 1))
        self.assertEqual(end, datetime(2027, 1, 1))

    def test_none_means_current_month(self):
        label, start, end = parse_month(None, now=datetime(2026, 12, 1, 18, 30))
        self.assertEqual(label, "2026-12")
        self.assertEqual(start, datetime(2026, 12, 1))
        self.assertEqual(end, datetime(2027, 1, 1))

    def test_surrounding_whitespace_is_ignored(self):
        label, _, _ = parse_month("  2026-03 ")
        self.assertEqual(label, "2026-03")

    def test_invalid_formats_are_rejected(self):
        for value in ["2026-13", "2026/10", "10-2026", "abc", "2026", "2026-1", "2026-00"]:
            with self.subTest(value=value), self.assertRaises(ValueError):
                parse_month(value)

    def test_unicode_digits_are_rejected(self):
        # strptime/int accept full-width digits; they would be stored as a
        # month_year no other query matches.
        with self.assertRaises(ValueError):
            parse_month("\uff12\uff10\uff12\uff16-01")

    def test_years_outside_the_supported_range_are_rejected(self):
        for value in ["1899-12", "9999-12"]:
            with self.subTest(value=value), self.assertRaises(ValueError):
                parse_month(value)

    def test_leap_february_bounds(self):
        start, end = month_bounds("2028-02")
        self.assertEqual(start, datetime(2028, 2, 1))
        self.assertEqual(end, datetime(2028, 3, 1))
        self.assertLess(datetime(2028, 2, 29, 23, 59, 59), end)

    def test_month_bounds_matches_parse_month(self):
        self.assertEqual(month_bounds("2026-02"), (datetime(2026, 2, 1), datetime(2026, 3, 1)))

    def test_end_of_month_is_inclusive(self):
        start, end = month_bounds("2026-02")
        self.assertLess(datetime(2026, 2, 28, 23, 59, 59), end)
        self.assertGreaterEqual(datetime(2026, 2, 1), start)


if __name__ == "__main__":
    unittest.main()
