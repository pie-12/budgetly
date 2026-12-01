"""Tests for the Z-score anomaly detector."""

import unittest

from server.services.anomaly import detect_anomalies, z_score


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


if __name__ == "__main__":
    unittest.main()
