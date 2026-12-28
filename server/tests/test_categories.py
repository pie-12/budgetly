"""Tests for category rules and admin system category endpoints.

The pure helpers live in ``server.services.categories``; the router tests use
an isolated in-memory SQLite database via dependency overrides so they never
touch the developer database.
"""

from datetime import datetime, timedelta
from decimal import Decimal
import unittest
from unittest.mock import patch
import uuid

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from server.core.security import create_access_token
from server.db.base import Base
from server.db.session import get_db
from server.main import app
from server.models.budget import Budget
from server.models.category import Category
from server.models.transaction import Transaction
from server.models.user import User
from server.models.wallet import Wallet
from server.services.categories import (
    SYSTEM_DEFAULT_CATEGORIES,
    aggregate_default_categories,
    canonicalize_category_name,
    category_group_key,
    find_duplicate,
    normalize_category_name,
    sync_all_system_categories,
    validate_category_type,
)


class NormalizeCategoryNameTests(unittest.TestCase):
    def test_trims_outer_whitespace(self):
        self.assertEqual(normalize_category_name("  Food & Dining  "), "Food & Dining")

    def test_collapses_inner_whitespace(self):
        self.assertEqual(normalize_category_name("Food    &\nDining"), "Food & Dining")

    def test_keeps_vietnamese_diacritics(self):
        self.assertEqual(normalize_category_name(" Ăn uống "), "Ăn uống")

    def test_empty_input(self):
        self.assertEqual(normalize_category_name("   "), "")

    def test_canonicalizes_duplicate_salary_and_bonus_aliases(self):
        self.assertEqual(canonicalize_category_name("Lương"), "Lương & Thu nhập")
        self.assertEqual(canonicalize_category_name("Salary"), "Lương & Thu nhập")
        self.assertEqual(canonicalize_category_name("Salary & Income"), "Lương & Thu nhập")
        self.assertEqual(canonicalize_category_name("Thương & Thu khác"), "Thưởng & Thu khác")
        self.assertEqual(canonicalize_category_name("Thưởng & Việc tự do"), "Thưởng & Thu khác")


class FindDuplicateTests(unittest.TestCase):
    def setUp(self):
        self.food_id = uuid.uuid4()
        self.shop_id = uuid.uuid4()
        self.existing = [(self.food_id, "Food & Dining"), (self.shop_id, "Shopping")]

    def test_exact_match_is_duplicate(self):
        self.assertEqual(find_duplicate(self.existing, "Shopping"), self.shop_id)

    def test_case_insensitive_match(self):
        self.assertEqual(find_duplicate(self.existing, "shopping"), self.shop_id)

    def test_whitespace_difference_is_duplicate(self):
        self.assertEqual(find_duplicate(self.existing, "  Shopping "), self.shop_id)

    def test_new_name_is_allowed(self):
        self.assertIsNone(find_duplicate(self.existing, "Transportation"))

    def test_editing_the_same_row_is_allowed(self):
        self.assertIsNone(
            find_duplicate(self.existing, "shopping", exclude_id=self.shop_id)
        )

    def test_editing_to_another_rows_name_is_still_duplicate(self):
        self.assertEqual(
            find_duplicate(self.existing, "Food & Dining", exclude_id=self.shop_id),
            self.food_id,
        )


class ValidateCategoryTypeTests(unittest.TestCase):
    def test_normalises_lowercase(self):
        self.assertEqual(validate_category_type("expense"), "EXPENSE")

    def test_trims_and_uppercases(self):
        self.assertEqual(validate_category_type("  income "), "INCOME")

    def test_rejects_unknown_types(self):
        for value in ["transfer", "", "EXPENSES"]:
            with self.subTest(value=value), self.assertRaises(ValueError):
                validate_category_type(value)


class AggregateDefaultCategoriesTests(unittest.TestCase):
    def test_groups_user_copies_and_sums_usage_counts(self):
        now = datetime(2026, 12, 1, 10, 0, 0)
        u1 = uuid.uuid4()
        u2 = uuid.uuid4()
        first_id = uuid.uuid4()
        second_id = uuid.uuid4()
        income_id = uuid.uuid4()

        result = aggregate_default_categories(
            [
                {
                    "id": second_id,
                    "name": "Food  &  Dining",
                    "type": "expense",
                    "icon": "🍲",
                    "color": "bg-amber-500",
                    "user_id": u2,
                    "created_at": now + timedelta(minutes=5),
                    "usage_count": 3,
                },
                {
                    "id": first_id,
                    "name": "Food & Dining",
                    "type": "EXPENSE",
                    "icon": "🍲",
                    "color": "bg-amber-500",
                    "user_id": u1,
                    "created_at": now,
                    "usage_count": 4,
                },
                {
                    "id": income_id,
                    "name": "Salary & Income",
                    "type": "INCOME",
                    "icon": "💵",
                    "color": "bg-emerald-500",
                    "user_id": u1,
                    "created_at": now,
                    "usage_count": 1,
                },
            ]
        )

        self.assertEqual(len(result), 2)
        self.assertEqual(result[0]["id"], str(first_id))
        self.assertEqual(result[0]["usage_count"], 7)
        self.assertEqual(result[0]["users_count"], 2)
        self.assertEqual(result[1]["name"], "Salary & Income")
        self.assertEqual(category_group_key(" Food  & Dining ", "expense"), ("food & dining", "EXPENSE"))


class AdminCategoriesApiTests(unittest.TestCase):
    def setUp(self):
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
            admin_user = User(
                id=uuid.uuid4(),
                email="admin@budgetly.app",
                password_hash="hashed",
                full_name="Admin User",
                role="admin",
                is_active=True,
            )
            regular_user = User(
                id=uuid.uuid4(),
                email="user@budgetly.app",
                password_hash="hashed",
                full_name="Regular User",
                role="user",
                is_active=True,
            )
            db.add_all([admin_user, regular_user])
            db.flush()

            admin_food = Category(
                id=uuid.uuid4(),
                user_id=admin_user.id,
                name="Food & Dining",
                type="EXPENSE",
                icon="🍲",
                color="bg-amber-500",
                is_default=True,
            )
            user_food = Category(
                id=uuid.uuid4(),
                user_id=regular_user.id,
                name="Food & Dining",
                type="EXPENSE",
                icon="🍲",
                color="bg-amber-500",
                is_default=True,
            )
            user_unused = Category(
                id=uuid.uuid4(),
                user_id=regular_user.id,
                name="Entertainment",
                type="EXPENSE",
                icon="🎬",
                color="bg-rose-500",
                is_default=True,
            )
            personal_cat = Category(
                id=uuid.uuid4(),
                user_id=regular_user.id,
                name="Personal Pets",
                type="EXPENSE",
                icon="🐾",
                color="bg-blue-500",
                is_default=False,
            )
            db.add_all([admin_food, user_food, user_unused, personal_cat])
            db.flush()

            wallet = Wallet(
                id=uuid.uuid4(),
                user_id=regular_user.id,
                name="Cash Wallet",
                balance=Decimal("1000000"),
                currency="VND",
            )
            db.add(wallet)
            db.flush()

            db.add(
                Transaction(
                    id=uuid.uuid4(),
                    wallet_id=wallet.id,
                    category_id=user_food.id,
                    amount=Decimal("50000"),
                    transaction_type="EXPENSE",
                    transaction_date=datetime.utcnow(),
                    description="Lunch",
                    input_method="MANUAL",
                )
            )
            db.add(
                Budget(
                    id=uuid.uuid4(),
                    user_id=regular_user.id,
                    category_id=user_food.id,
                    amount_limit=Decimal("500000"),
                    month_year="2026-12",
                )
            )

            self.admin_id = admin_user.id
            self.admin_email = admin_user.email
            self.regular_id = regular_user.id
            self.regular_email = regular_user.email
            self.admin_food_id = admin_food.id
            self.user_food_id = user_food.id
            self.user_unused_id = user_unused.id
            db.commit()
        finally:
            db.close()

        self.admin_headers = {
            "Authorization": f"Bearer {create_access_token({'sub': str(self.admin_id), 'email': self.admin_email})}"
        }
        self.user_headers = {
            "Authorization": f"Bearer {create_access_token({'sub': str(self.regular_id), 'email': self.regular_email})}"
        }

    def tearDown(self):
        self.audit_patch.stop()
        app.dependency_overrides.clear()
        Base.metadata.drop_all(self.engine)
        self.engine.dispose()

    def test_requires_admin_access(self):
        self.assertEqual(self.client.get("/api/v1/admin/categories").status_code, 401)
        self.assertEqual(
            self.client.get("/api/v1/admin/categories", headers=self.user_headers).status_code,
            403,
        )

    def test_list_aggregates_default_categories_and_ignores_personal(self):
        res = self.client.get("/api/v1/admin/categories", headers=self.admin_headers)
        self.assertEqual(res.status_code, 200)
        items = res.json()["data"]
        names = [item["name"] for item in items]
        self.assertEqual(names, ["Food & Dining", "Entertainment"])
        self.assertNotIn("Personal Pets", names)
        self.assertEqual(items[0]["usage_count"], 1)
        self.assertEqual(items[0]["users_count"], 2)

    def test_create_propagates_to_all_users_and_rejects_duplicate(self):
        res = self.client.post(
            "/api/v1/admin/categories",
            headers=self.admin_headers,
            json={"name": "  Healthcare ", "type": "expense", "icon": "🏥", "color": "bg-teal-500"},
        )
        self.assertEqual(res.status_code, 201)
        data = res.json()["data"]
        self.assertEqual(data["name"], "Healthcare")
        self.assertEqual(data["type"], "EXPENSE")
        self.assertEqual(data["users_count"], 2)

        dup = self.client.post(
            "/api/v1/admin/categories",
            headers=self.admin_headers,
            json={"name": "healthcare", "type": "EXPENSE"},
        )
        self.assertEqual(dup.status_code, 409)

    def test_bulk_update_updates_all_user_copies(self):
        res = self.client.put(
            f"/api/v1/admin/categories/{self.admin_food_id}",
            headers=self.admin_headers,
            json={"name": "Dining & Beverages", "color": "bg-emerald-500"},
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["data"]["name"], "Dining & Beverages")
        self.assertEqual(res.json()["data"]["users_count"], 2)

        db = self.SessionLocal()
        try:
            refreshed = db.query(Category).filter(Category.id == self.user_food_id).first()
            self.assertEqual(refreshed.name, "Dining & Beverages")
        finally:
            db.close()

    def test_delete_refuses_referenced_and_deletes_unreferenced(self):
        blocked = self.client.delete(
            f"/api/v1/admin/categories/{self.admin_food_id}",
            headers=self.admin_headers,
        )
        self.assertEqual(blocked.status_code, 409)

        deleted = self.client.delete(
            f"/api/v1/admin/categories/{self.user_unused_id}",
            headers=self.admin_headers,
        )
        self.assertEqual(deleted.status_code, 200)
        self.assertEqual(deleted.json()["data"]["deleted_count"], 1)

    def test_sync_deduplicates_salary_and_propagates_admin_categories_to_users(self):
        db = self.SessionLocal()
        try:
            # Simulate duplicate "Lương" and "Lương & Thu nhập" on regular_user,
            # plus an admin-only "Thương & Thu khác" missing from regular_user.
            dup_salary = Category(
                id=uuid.uuid4(),
                user_id=self.regular_id,
                name="Lương",
                type="INCOME",
                icon="💵",
                color="bg-emerald-500",
                is_default=True,
            )
            canonical_salary = Category(
                id=uuid.uuid4(),
                user_id=self.regular_id,
                name="Lương & Thu nhập",
                type="INCOME",
                icon="💵",
                color="bg-emerald-500",
                is_default=True,
            )
            admin_only_bonus = Category(
                id=uuid.uuid4(),
                user_id=self.admin_id,
                name="Thương & Thu khác",
                type="INCOME",
                icon="🎯",
                color="bg-cyan-500",
                is_default=True,
            )
            db.add_all([dup_salary, canonical_salary, admin_only_bonus])
            db.commit()

            stats = sync_all_system_categories(db)
            self.assertGreaterEqual(stats["merged_duplicates"], 1)
        finally:
            db.close()

        user_res = self.client.get("/api/v1/categories", headers=self.user_headers)
        self.assertEqual(user_res.status_code, 200)
        user_names = [item["name"] for item in user_res.json()["data"]]
        self.assertEqual(user_names.count("Lương & Thu nhập"), 1)
        self.assertNotIn("Lương", user_names)
        self.assertIn("Thưởng & Thu khác", user_names)

        admin_res = self.client.get("/api/v1/admin/categories", headers=self.admin_headers)
        self.assertEqual(admin_res.status_code, 200)
        admin_names = [item["name"] for item in admin_res.json()["data"]]
        self.assertEqual(admin_names.count("Lương & Thu nhập"), 1)
        self.assertIn("Thưởng & Thu khác", admin_names)


if __name__ == "__main__":
    unittest.main()
