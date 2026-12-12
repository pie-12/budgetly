"""Tests for the Z-score anomaly detector."""

import unittest

from datetime import date

from server.services.anomaly import (
    detect_anomalies,
    detect_weekly_anomalies,
    week_bounds,
    z_score,
)


class ZScoreTests(unittest.TestCase):
    def test_known_deviation(self):
        # history 100,100,100 has stdev 0 -> undefined; use a spread instead.
        self.assertAlmostEqual(z_score(40, [10, 20, 30]), 2.0, places=6)

    def test_short_history_is_undefined(self):
        self.assertIsNone(z_score(10, [5]))

    def test_flat_history_is_undefined(self):
        self.assertIsNone(z_score(100, [50, 50, 50]))

    def test_below_mean_is_negative(self):
        self.assertLess(z_score(5, [10, 20, 30]), 0)


class DetectAnomaliesTests(unittest.TestCase):
    def test_clear_spike_is_flagged(self):
        series = {"Food": [100, 120, 110, 900]}
        result = detect_anomalies(series)
        self.assertEqual(len(result), 1)
        self.assertEqual(result[0]["category"], "Food")
        self.assertGreater(result[0]["z_score"], 2)
        self.assertIn("Food", result[0]["message"])

    def test_normal_values_are_not_flagged(self):
        series = {"Food": [100, 120, 110, 115]}
        self.assertEqual(detect_anomalies(series), [])

    def test_insufficient_history_is_skipped(self):
        series = {"Food": [100, 900]}
        self.assertEqual(detect_anomalies(series), [])

    def test_zero_month_history_is_skipped(self):
        series = {"Food": [0, 0, 0, 500]}
        self.assertEqual(detect_anomalies(series), [])

    def test_results_are_sorted_by_score(self):
        series = {
            "Small": [100, 110, 105, 400],
            "Huge": [100, 110, 105, 900],
        }
        result = detect_anomalies(series)
        self.assertEqual([item["category"] for item in result], ["Huge", "Small"])

    def test_threshold_is_configurable(self):
        # history mean 105, stdev 5 -> z = 5 for a current value of 130.
        series = {"Food": [100, 110, 105, 130]}
        self.assertEqual(len(detect_anomalies(series)), 1)
        self.assertEqual(detect_anomalies(series, threshold=10), [])

    def test_zero_current_month_is_not_an_anomaly(self):
        series = {"Food": [100, 120, 900, 0]}
        self.assertEqual(detect_anomalies(series), [])


class WeeklyAnomalyTests(unittest.TestCase):
    def test_week_bounds_returns_monday_to_sunday(self):
        monday, sunday = week_bounds(date(2026, 12, 12))  # Saturday
        self.assertEqual(monday.isoformat(), "2026-12-07")
        self.assertEqual(sunday.isoformat(), "2026-12-13")

    def test_detects_weekly_category_spike_vs_last_week(self):
        result = detect_weekly_anomalies(
            current_transactions=[
                {"description": "Ăn uống", "amount": 500000, "category": "Food & Dining", "date": "2026-12-10"}
            ],
            current_by_category={"Food & Dining": 500000},
            previous_by_category={"Food & Dining": 200000},
            trailing_series_by_category={"Food & Dining": [180000, 190000, 210000, 200000]},
            current_week_total=500000,
            previous_week_total=200000,
        )
        self.assertTrue(any(a["category"] == "Food & Dining" for a in result["anomalies"]))
        self.assertIn("500,000", result["summary_vi"])

    def test_detects_unusual_single_transaction_in_week(self):
        result = detect_weekly_anomalies(
            current_transactions=[
                {"description": "Cà phê", "amount": 40000, "category": "Food & Dining", "date": "2026-12-08"},
                {"description": "Cơm trưa", "amount": 45000, "category": "Food & Dining", "date": "2026-12-09"},
                {"description": "Gửi xe", "amount": 10000, "category": "Transportation", "date": "2026-12-10"},
                {"description": "Mua bàn phím cơ", "amount": 2500000, "category": "Shopping", "date": "2026-12-11"},
            ],
            current_by_category={"Food & Dining": 85000, "Transportation": 10000, "Shopping": 2500000},
            previous_by_category={"Food & Dining": 90000, "Transportation": 15000, "Shopping": 200000},
            trailing_series_by_category={},
            current_week_total=2595000,
            previous_week_total=305000,
        )
        kinds = {a["kind"] for a in result["anomalies"]}
        self.assertIn("unusual_transaction", kinds)


if __name__ == "__main__":
    unittest.main()
