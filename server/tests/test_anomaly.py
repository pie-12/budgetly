"""Tests for the Z-score anomaly detector."""

import unittest
from datetime import date, datetime
from unittest.mock import patch
import uuid

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from server.core.security import create_access_token, hash_password
from server.db.base import Base
from server.db.session import get_db
from server.main import app
from server.models.ai_insight import AIInsightsLog
from server.models.transaction import Transaction
from server.models.user import User
from server.models.wallet import Wallet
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


class DailyInsightsCacheTests(unittest.TestCase):
    def test_calls_ai_once_per_day_and_refreshes_next_day(self):
        engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(engine)
        SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

        db = SessionLocal()
        user_id = uuid.uuid4()
        wallet_id = uuid.uuid4()
        user = User(
            id=user_id,
            email="cache-test@budgetly.app",
            password_hash=hash_password("Secret123!"),
            full_name="Cache Tester",
        )
        wallet = Wallet(id=wallet_id, user_id=user_id, name="Cash", balance=1_000_000)
        tx = Transaction(
            id=uuid.uuid4(),
            wallet_id=wallet_id,
            amount=500_000,
            transaction_type="EXPENSE",
            transaction_date=datetime(2026, 12, 12, 10, 0, 0),
            description="Mua sắm tuần",
            input_method="MANUAL",
        )
        db.add_all([user, wallet, tx])
        db.commit()
        db.close()

        token = create_access_token({"sub": str(user_id), "email": "cache-test@budgetly.app"})
        headers = {"Authorization": f"Bearer {token}"}

        def override_get_db():
            session = SessionLocal()
            try:
                yield session
            finally:
                session.close()

        client = TestClient(app)
        app.dependency_overrides[get_db] = override_get_db
        try:
            with patch(
                "server.services.ai_engine.analyze_weekly_insights",
                return_value={
                    "summary_vi": "Gợi ý AI trong ngày",
                    "summary_en": "Daily AI summary",
                    "anomalies": [],
                },
            ) as mock_ai:
                # 1st access today -> calls AI once and saves cache in DB
                r1 = client.get("/api/v1/ai/insights?anchor_date=2026-12-12", headers=headers)
                self.assertEqual(r1.status_code, 200)
                self.assertEqual(mock_ai.call_count, 1)
                self.assertEqual(r1.json()["data"]["summary_vi"], "Gợi ý AI trong ngày")
                self.assertEqual(r1.json()["data"]["current_week_total"], 500000.0)

                # 2nd access same day -> reads DB cache, does NOT call AI again
                r2 = client.get("/api/v1/ai/insights?anchor_date=2026-12-12", headers=headers)
                self.assertEqual(r2.status_code, 200)
                self.assertEqual(mock_ai.call_count, 1)
                self.assertEqual(r2.json()["data"]["summary_vi"], "Gợi ý AI trong ngày")

                # Next day -> calls AI again to refresh
                r3 = client.get("/api/v1/ai/insights?anchor_date=2026-12-13", headers=headers)
                self.assertEqual(r3.status_code, 200)
                self.assertEqual(mock_ai.call_count, 2)

            check_db = SessionLocal()
            cache_rows = (
                check_db.query(AIInsightsLog)
                .filter(AIInsightsLog.insight_type == "WEEKLY_INSIGHTS_DAILY_CACHE")
                .all()
            )
            self.assertEqual(sorted(r.message for r in cache_rows), ["2026-12-12", "2026-12-13"])
            check_db.close()
        finally:
            app.dependency_overrides.clear()
            Base.metadata.drop_all(engine)
            engine.dispose()


if __name__ == "__main__":
    unittest.main()
