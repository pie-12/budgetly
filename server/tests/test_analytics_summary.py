"""Tests for /api/v1/analytics/summary expense and income category breakdowns."""

from datetime import datetime
from decimal import Decimal
import unittest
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
from server.models.category import Category
from server.models.transaction import Transaction
from server.models.user import User
from server.models.wallet import Wallet
from server.services.system_settings import invalidate_maintenance_cache


class AnalyticsSummaryBreakdownTests(unittest.TestCase):
    def setUp(self):
        invalidate_maintenance_cache()
        self.engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(self.engine)
        self.SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=self.engine)

        def override_get_db():
            db = self.SessionLocal()
            try:
                yield db
            finally:
                db.close()

        app.dependency_overrides[get_db] = override_get_db
        self.audit_patch = patch("server.core.audit.SessionLocal", self.SessionLocal)
        self.audit_patch.start()
        self.client = TestClient(app)

        db = self.SessionLocal()
        try:
            self.user_id = uuid.uuid4()
            db.add(
                User(
                    id=self.user_id,
                    email="analytics-user@budgetly.test",
                    password_hash=hash_password("Pass1234"),
                    full_name="Analytics User",
                    role="user",
                    is_active=True,
                )
            )
            db.flush()

            wallet_id = uuid.uuid4()
            db.add(
                Wallet(
                    id=wallet_id,
                    user_id=self.user_id,
                    name="Cash",
                    balance=Decimal("10000000"),
                    currency="VND",
                )
            )

            food_cat = Category(
                id=uuid.uuid4(),
                user_id=self.user_id,
                name="Food & Dining",
                type="EXPENSE",
                icon="🍲",
                color="bg-amber-500",
            )
            salary_cat = Category(
                id=uuid.uuid4(),
                user_id=self.user_id,
                name="Salary & Income",
                type="INCOME",
                icon="💵",
                color="bg-emerald-500",
            )
            bonus_cat = Category(
                id=uuid.uuid4(),
                user_id=self.user_id,
                name="Freelance",
                type="INCOME",
                icon="💻",
                color="bg-teal-500",
            )
            db.add_all([food_cat, salary_cat, bonus_cat])
            db.flush()

            now = datetime.utcnow()
            db.add_all([
                Transaction(
                    id=uuid.uuid4(),
                    wallet_id=wallet_id,
                    category_id=food_cat.id,
                    amount=Decimal("250000"),
                    transaction_type="EXPENSE",
                    transaction_date=now,
                    description="Lunch",
                ),
                Transaction(
                    id=uuid.uuid4(),
                    wallet_id=wallet_id,
                    category_id=salary_cat.id,
                    amount=Decimal("15000000"),
                    transaction_type="INCOME",
                    transaction_date=now,
                    description="Monthly salary",
                ),
                Transaction(
                    id=uuid.uuid4(),
                    wallet_id=wallet_id,
                    category_id=bonus_cat.id,
                    amount=Decimal("5000000"),
                    transaction_type="INCOME",
                    transaction_date=now,
                    description="Consulting",
                ),
            ])
            db.commit()
            self.headers = {
                "Authorization": f"Bearer {create_access_token({'sub': str(self.user_id)})}"
            }
        finally:
            db.close()

    def tearDown(self):
        invalidate_maintenance_cache()
        self.audit_patch.stop()
        app.dependency_overrides.clear()
        Base.metadata.drop_all(self.engine)
        self.engine.dispose()

    def test_summary_returns_expense_and_income_category_breakdowns(self):
        res = self.client.get("/api/v1/analytics/summary", headers=self.headers)
        self.assertEqual(res.status_code, 200)
        data = res.json()["data"]

        self.assertEqual(Decimal(data["monthly_expense"]), Decimal("250000"))
        self.assertEqual(Decimal(data["monthly_income"]), Decimal("20000000"))

        self.assertEqual(len(data["category_breakdown"]), 1)
        self.assertEqual(data["category_breakdown"][0]["name"], "Food & Dining")
        self.assertEqual(data["category_breakdown"][0]["percentage"], 100.0)

        income_items = data["income_category_breakdown"]
        self.assertEqual(len(income_items), 2)
        self.assertEqual(income_items[0]["name"], "Salary & Income")
        self.assertEqual(income_items[0]["percentage"], 75.0)
        self.assertEqual(income_items[1]["name"], "Freelance")
        self.assertEqual(income_items[1]["percentage"], 25.0)
