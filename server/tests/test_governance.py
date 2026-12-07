"""Tests for the phase-2 building blocks: RBAC, CSV export, notifications, settings, admin budgets."""

import unittest
from datetime import datetime
from decimal import Decimal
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
from server.services import csv_export, notifications, rbac, system_settings


class RbacTests(unittest.TestCase):
    def test_roles_and_permissions_are_exposed(self):
        self.assertIn("admin", rbac.ROLES)
        self.assertIn("users:write", rbac.PERMISSIONS)

    def test_normalize_role_accepts_known_values(self):
        self.assertEqual(rbac.normalize_role(" ADMIN "), "admin")
        self.assertEqual(rbac.normalize_role("premium"), "premium")

    def test_normalize_role_rejects_unknown(self):
        with self.assertRaises(ValueError):
            rbac.normalize_role("superuser")

    def test_admin_has_every_permission(self):
        for permission in rbac.PERMISSIONS:
            self.assertTrue(rbac.can("admin", permission), permission)

    def test_regular_user_cannot_manage_users(self):
        self.assertTrue(rbac.can("user", "transactions:read"))
        self.assertFalse(rbac.can("user", "users:write"))

    def test_unknown_permission_is_denied(self):
        self.assertFalse(rbac.can("admin", "nonsense"))

    def test_default_matrix_covers_every_pair(self):
        matrix = rbac.default_matrix()
        for role in rbac.ROLES:
            self.assertEqual(set(matrix[role]), set(rbac.PERMISSIONS))

    def test_last_admin_guard(self):
        rbac.ensure_admin_remains(1)
        with self.assertRaises(ValueError):
            rbac.ensure_admin_remains(0)


class CsvExportTests(unittest.TestCase):
    def test_header_is_emitted(self):
        text = csv_export.transactions_to_csv([])
        self.assertTrue(text.startswith("id,date,user,wallet,category,type,amount"))
        self.assertTrue(text.endswith("\n"))

    def test_row_is_rendered_with_two_decimals(self):
        text = csv_export.transactions_to_csv([{
            "id": "abc",
            "date": datetime(2026, 12, 1, 9, 30),
            "user": "a@b.c",
            "wallet": "Cash",
            "category": "Food",
            "type": "EXPENSE",
            "amount": Decimal("45000"),
            "input_method": "NLP",
            "flagged": False,
            "flag_reason": None,
        }])
        line = text.strip().split("\n")[1]
        self.assertIn("abc,2026-12-01 09:30,a@b.c,Cash,Food,EXPENSE,45000.00,NLP,no,", line)

    def test_commas_and_quotes_are_escaped(self):
        self.assertEqual(csv_export.csv_escape('a,b'), '"a,b"')
        self.assertEqual(csv_export.csv_escape('say "hi"'), '"say ""hi"""')
        self.assertEqual(csv_export.csv_escape(None), "")

    def test_flagged_column(self):
        text = csv_export.transactions_to_csv([{
            "id": "x", "date": datetime(2026, 1, 1), "user": "u", "wallet": "w",
            "category": "c", "type": "EXPENSE", "amount": 1, "input_method": "OCR",
            "flagged": True, "flag_reason": "duplicate",
        }])
        self.assertIn(",yes,duplicate", text)


class NotificationRulesTests(unittest.TestCase):
    def test_audience_normalisation(self):
        self.assertEqual(notifications.normalize_audience(" all "), "ALL")
        self.assertEqual(notifications.normalize_audience(None), "ALL")
        with self.assertRaises(ValueError):
            notifications.normalize_audience("everyone")

    def test_visibility(self):
        self.assertTrue(notifications.is_visible("ALL", "user"))
        self.assertTrue(notifications.is_visible("ADMIN", "admin"))
        self.assertFalse(notifications.is_visible("ADMIN", "user"))

    def test_inbox_marks_read_and_sorts(self):
        class Fake:
            def __init__(self, id, audience, created_at):
                self.id = id
                self.title = "t"
                self.message = "m"
                self.audience = audience
                self.created_at = created_at

        rows = [
            Fake("a", "ALL", datetime(2026, 1, 1)),
            Fake("b", "ALL", datetime(2026, 3, 1)),
            Fake("c", "ADMIN", datetime(2026, 2, 1)),
        ]
        inbox = notifications.build_inbox(rows, {rows[1].id}, "user")
        self.assertEqual([item["id"] for item in inbox], ["b", "a"])
        self.assertTrue(inbox[0]["is_read"])

    def test_admin_sees_admin_only_broadcasts(self):
        class Fake:
            def __init__(self, id):
                self.id = id
                self.title = "t"
                self.message = "m"
                self.audience = "ADMIN"
                self.created_at = datetime(2026, 1, 1)

        self.assertEqual(len(notifications.build_inbox([Fake("x")], set(), "admin")), 1)
        self.assertEqual(notifications.build_inbox([Fake("x")], set(), "user"), [])


class SystemSettingsTests(unittest.TestCase):
    def test_boolean_values_are_normalised(self):
        self.assertEqual(system_settings.normalize_value(True), "true")
        self.assertEqual(system_settings.normalize_value(False), "false")

    def test_merge_fills_missing_keys(self):
        merged = system_settings.merge_defaults({"maintenance_mode": "true"})
        self.assertEqual(merged["maintenance_mode"], "true")
        self.assertEqual(merged["smtp_port"], "587")

    def test_parse_bool(self):
        self.assertTrue(system_settings.parse_bool("TRUE"))
        self.assertTrue(system_settings.parse_bool(1))
        self.assertFalse(system_settings.parse_bool("off"))
        self.assertFalse(system_settings.parse_bool("garbage"))

    def test_unknown_keys_are_rejected(self):
        with self.assertRaises(ValueError):
            system_settings.validate_settings_payload({"nonsense": "1"})

    def test_valid_payload_is_normalised(self):
        result = system_settings.validate_settings_payload({"maintenance_mode": False, "smtp_port": 2525})
        self.assertEqual(result, {"maintenance_mode": "false", "smtp_port": "2525"})

    def test_tier_limit_defaults_and_validation(self):
        merged = system_settings.merge_defaults({})
        self.assertEqual(merged["free_tier_limit"], "15000000")
        self.assertEqual(merged["premium_tier_limit"], "100000000")
        self.assertEqual(system_settings.validate_tier_limit_amount(25000000, "free_tier_limit"), "25000000")
        with self.assertRaises(ValueError):
            system_settings.validate_tier_limit_amount(0, "free_tier_limit")
        with self.assertRaises(ValueError):
            system_settings.validate_tier_limit_amount("not-a-number", "free_tier_limit")


class DirectNotificationVisibilityTests(unittest.TestCase):
    def test_direct_user_notification_visible_only_to_target(self):
        u1 = uuid.uuid4()
        u2 = uuid.uuid4()
        self.assertTrue(notifications.is_visible("USER", "user", target_user_id=u1, user_id=u1))
        self.assertFalse(notifications.is_visible("USER", "user", target_user_id=u1, user_id=u2))
        self.assertFalse(notifications.is_visible("USER", "admin", target_user_id=u1, user_id=u2))
        self.assertEqual(notifications.normalize_audience(" user ", allow_user=True), "USER")


class AdminBudgetsApiTests(unittest.TestCase):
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
            user_one = User(
                id=uuid.uuid4(),
                email="one@budgetly.app",
                password_hash="hashed",
                full_name="User One",
                role="user",
                is_active=True,
            )
            user_two = User(
                id=uuid.uuid4(),
                email="two@budgetly.app",
                password_hash="hashed",
                full_name="User Two",
                role="premium",
                is_active=True,
            )
            db.add_all([admin_user, user_one, user_two])
            db.flush()

            cat_food = Category(id=uuid.uuid4(), user_id=user_one.id, name="Food", type="EXPENSE", icon="🍲", color="bg-amber-500", is_default=True)
            cat_shop = Category(id=uuid.uuid4(), user_id=user_one.id, name="Shopping", type="EXPENSE", icon="🛍️", color="bg-purple-500", is_default=True)
            cat_travel = Category(id=uuid.uuid4(), user_id=user_two.id, name="Travel", type="EXPENSE", icon="✈️", color="bg-blue-500", is_default=True)
            db.add_all([cat_food, cat_shop, cat_travel])
            db.flush()

            wallet_one = Wallet(id=uuid.uuid4(), user_id=user_one.id, name="Cash", balance=Decimal("5000000"), currency="VND")
            wallet_two = Wallet(id=uuid.uuid4(), user_id=user_two.id, name="Bank", balance=Decimal("10000000"), currency="VND")
            db.add_all([wallet_one, wallet_two])
            db.flush()

            month_label = "2026-12"
            tx_date = datetime(2026, 12, 5, 10, 0)
            db.add_all([
                # Exceeded: 1,100,000 / 1,000,000 = 110%
                Transaction(id=uuid.uuid4(), wallet_id=wallet_one.id, category_id=cat_food.id, amount=Decimal("1100000"), transaction_type="EXPENSE", transaction_date=tx_date, description="Dinner", input_method="MANUAL"),
                # Warning: 900,000 / 1,000,000 = 90%
                Transaction(id=uuid.uuid4(), wallet_id=wallet_one.id, category_id=cat_shop.id, amount=Decimal("900000"), transaction_type="EXPENSE", transaction_date=tx_date, description="Shoes", input_method="MANUAL"),
                # Normal: 200,000 / 2,000,000 = 10%
                Transaction(id=uuid.uuid4(), wallet_id=wallet_two.id, category_id=cat_travel.id, amount=Decimal("200000"), transaction_type="EXPENSE", transaction_date=tx_date, description="Bus", input_method="MANUAL"),
            ])

            b_exceeded = Budget(id=uuid.uuid4(), user_id=user_one.id, category_id=cat_food.id, amount_limit=Decimal("1000000"), month_year=month_label)
            b_warning = Budget(id=uuid.uuid4(), user_id=user_one.id, category_id=cat_shop.id, amount_limit=Decimal("1000000"), month_year=month_label)
            b_normal = Budget(id=uuid.uuid4(), user_id=user_two.id, category_id=cat_travel.id, amount_limit=Decimal("2000000"), month_year=month_label)
            db.add_all([b_exceeded, b_warning, b_normal])
            db.commit()

            self.admin_headers = {"Authorization": f"Bearer {create_access_token({'sub': str(admin_user.id)})}"}
            self.user_one_headers = {"Authorization": f"Bearer {create_access_token({'sub': str(user_one.id)})}"}
            self.user_two_headers = {"Authorization": f"Bearer {create_access_token({'sub': str(user_two.id)})}"}
            self.exceeded_budget_id = str(b_exceeded.id)
        finally:
            db.close()

    def tearDown(self):
        self.audit_patch.stop()
        app.dependency_overrides.clear()
        self.engine.dispose()

    def test_requires_admin(self):
        res = self.client.get("/api/v1/admin/budgets", headers=self.user_one_headers)
        self.assertEqual(res.status_code, 403)

    def test_list_budgets_computes_real_spending_and_filters(self):
        res = self.client.get("/api/v1/admin/budgets?month=2026-12", headers=self.admin_headers)
        self.assertEqual(res.status_code, 200)
        items = res.json()["data"]
        self.assertEqual(len(items), 3)
        self.assertEqual(items[0]["status"], "Exceeded")
        self.assertEqual(items[0]["percentage_used"], 110.0)
        self.assertEqual(items[1]["status"], "Warning")
        self.assertEqual(items[2]["status"], "Normal")

        filtered = self.client.get("/api/v1/admin/budgets?status=Warning", headers=self.admin_headers)
        self.assertEqual(filtered.status_code, 200)
        self.assertEqual(len(filtered.json()["data"]), 1)
        self.assertEqual(filtered.json()["data"][0]["category_name"], "Shopping")

    def test_tier_limits_get_and_update_persists(self):
        initial = self.client.get("/api/v1/admin/budgets/tier-limits", headers=self.admin_headers)
        self.assertEqual(initial.status_code, 200)
        self.assertEqual(initial.json()["data"]["free_tier_limit"], 15000000)

        bad = self.client.put(
            "/api/v1/admin/budgets/tier-limits",
            json={"free_tier_limit": 0, "premium_tier_limit": 50000000},
            headers=self.admin_headers,
        )
        self.assertEqual(bad.status_code, 400)

        updated = self.client.put(
            "/api/v1/admin/budgets/tier-limits",
            json={"free_tier_limit": 20000000, "premium_tier_limit": 150000000},
            headers=self.admin_headers,
        )
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.json()["data"]["free_tier_limit"], 20000000)
        self.assertEqual(updated.json()["data"]["premium_tier_limit"], 150000000)

        reloaded = self.client.get("/api/v1/admin/budgets/tier-limits", headers=self.admin_headers)
        self.assertEqual(reloaded.json()["data"]["free_tier_limit"], 20000000)

    def test_nudge_delivers_only_to_target_user_inbox(self):
        res = self.client.post(
            f"/api/v1/admin/budgets/{self.exceeded_budget_id}/nudge",
            json={"title": "Cảnh báo chi tiêu Food", "message": "Bạn đã vượt ngân sách Food!"},
            headers=self.admin_headers,
        )
        self.assertEqual(res.status_code, 201)
        notif = res.json()["data"]
        self.assertEqual(notif["audience"], "USER")

        u1_unread = self.client.get("/api/v1/notifications/unread-count", headers=self.user_one_headers)
        self.assertEqual(u1_unread.json()["data"]["unread"], 1)
        u1_inbox = self.client.get("/api/v1/notifications", headers=self.user_one_headers)
        self.assertEqual(len(u1_inbox.json()["data"]), 1)
        self.assertEqual(u1_inbox.json()["data"][0]["title"], "Cảnh báo chi tiêu Food")

        # User Two must NOT see User One's budget nudge
        u2_unread = self.client.get("/api/v1/notifications/unread-count", headers=self.user_two_headers)
        self.assertEqual(u2_unread.json()["data"]["unread"], 0)
        u2_inbox = self.client.get("/api/v1/notifications", headers=self.user_two_headers)
        self.assertEqual(u2_inbox.json()["data"], [])

        # User One can mark the targeted notification read
        mark_res = self.client.post(f"/api/v1/notifications/{notif['id']}/read", headers=self.user_one_headers)
        self.assertEqual(mark_res.status_code, 200)
        u1_unread_after = self.client.get("/api/v1/notifications/unread-count", headers=self.user_one_headers)
        self.assertEqual(u1_unread_after.json()["data"]["unread"], 0)


if __name__ == "__main__":
    unittest.main()
