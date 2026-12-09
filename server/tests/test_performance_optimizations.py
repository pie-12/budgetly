"""Tests for query optimization (N+1 budgets, SQL reports), maintenance cache, and Alembic 0003 indexes."""

from datetime import datetime, timedelta
from decimal import Decimal
from pathlib import Path
import unittest
from unittest.mock import patch
import uuid

from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event, inspect
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from server.core.security import create_access_token, hash_password
from server.db.base import Base
from server.db.session import get_db
from server.main import app, read_maintenance_mode
from server.models.budget import Budget
from server.models.category import Category
from server.models.system_setting import SystemSetting
from server.models.transaction import Transaction
from server.models.user import User
from server.models.wallet import Wallet
from server.services.system_settings import invalidate_maintenance_cache


class PerformanceOptimizationTests(unittest.TestCase):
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
            self.admin_id = uuid.uuid4()
            self.user_id = uuid.uuid4()
            db.add_all([
                User(
                    id=self.admin_id,
                    email="perf-admin@budgetly.test",
                    password_hash=hash_password("AdminPass123"),
                    full_name="Perf Admin",
                    role="admin",
                    is_active=True,
                ),
                User(
                    id=self.user_id,
                    email="perf-user@budgetly.test",
                    password_hash=hash_password("UserPass123"),
                    full_name="Perf User",
                    role="user",
                    is_active=True,
                ),
            ])
            db.flush()

            self.wallet_id = uuid.uuid4()
            db.add(
                Wallet(
                    id=self.wallet_id,
                    user_id=self.user_id,
                    name="Cash",
                    balance=Decimal("5000000"),
                    currency="VND",
                )
            )

            now = datetime.utcnow()
            month_label = now.strftime("%Y-%m")
            self.cat_ids = []
            for idx in range(6):
                cat_id = uuid.uuid4()
                self.cat_ids.append(cat_id)
                db.add(
                    Category(
                        id=cat_id,
                        user_id=self.user_id,
                        name=f"Category {idx}",
                        type="EXPENSE",
                        icon="💰",
                        color="bg-emerald-500",
                    )
                )
                db.add(
                    Budget(
                        id=uuid.uuid4(),
                        user_id=self.user_id,
                        category_id=cat_id,
                        amount_limit=Decimal("1000000"),
                        month_year=month_label,
                    )
                )
                db.add(
                    Transaction(
                        id=uuid.uuid4(),
                        wallet_id=self.wallet_id,
                        category_id=cat_id,
                        amount=Decimal(str((idx + 1) * 50000)),
                        transaction_type="EXPENSE",
                        transaction_date=now,
                        description=f"Spend {idx}",
                        input_method="OCR" if idx % 2 == 0 else "MANUAL",
                    )
                )

            # One previous-window transaction for growth calculation verification
            db.add(
                Transaction(
                    id=uuid.uuid4(),
                    wallet_id=self.wallet_id,
                    category_id=self.cat_ids[0],
                    amount=Decimal("200000"),
                    transaction_type="EXPENSE",
                    transaction_date=now - timedelta(days=40),
                    description="Previous period expense",
                    input_method="MANUAL",
                )
            )
            db.commit()

            self.admin_headers = {
                "Authorization": f"Bearer {create_access_token({'sub': str(self.admin_id)})}"
            }
            self.user_headers = {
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

    def test_get_budgets_eliminates_n_plus_1_queries(self):
        executed_selects: list[str] = []

        def _capture(conn, cursor, statement, parameters, context, executemany):
            stmt_upper = statement.strip().upper()
            if stmt_upper.startswith("SELECT") and "SYSTEM_SETTINGS" not in stmt_upper and "USERS" not in stmt_upper:
                executed_selects.append(statement)

        # Warm maintenance cache first so middleware lookup doesn't pollute query count.
        read_maintenance_mode(app)

        event.listen(self.engine, "before_cursor_execute", _capture)
        try:
            res = self.client.get("/api/v1/budgets", headers=self.user_headers)
        finally:
            event.remove(self.engine, "before_cursor_execute", _capture)

        self.assertEqual(res.status_code, 200)
        data = res.json()["data"]
        self.assertEqual(len(data), 6)

        # Should execute at most 2 domain SELECTs (budgets+categories + 1 grouped transaction sum).
        self.assertLessEqual(len(executed_selects), 2, f"Expected <= 2 SELECTs, got {len(executed_selects)}: {executed_selects}")

        spent_by_name = {item["category_name"]: Decimal(str(item["spent_amount"])) for item in data}
        self.assertEqual(spent_by_name["Category 0"], Decimal("50000"))
        self.assertEqual(spent_by_name["Category 5"], Decimal("300000"))

    def test_admin_reports_sql_aggregation_matches_seeded_totals(self):
        res = self.client.get("/api/v1/admin/reports?days=30", headers=self.admin_headers)
        self.assertEqual(res.status_code, 200)
        report = res.json()["data"]

        self.assertEqual(report["users_total"], 2)
        self.assertEqual(report["users_admin"], 1)
        self.assertEqual(report["users_free"], 1)
        self.assertEqual(report["transactions_count"], 6)
        self.assertEqual(report["ocr_scans"], 3)
        # Sum(50k, 100k, 150k, 200k, 250k, 300k) = 1,050,000.00
        self.assertEqual(Decimal(report["total_volume"]), Decimal("1050000.00"))
        self.assertTrue(len(report["monthly_breakdown"]) >= 1)

    def test_maintenance_mode_cache_hits_and_invalidates_on_settings_update(self):
        setting_queries: list[str] = []

        def _capture(conn, cursor, statement, parameters, context, executemany):
            if "system_settings" in statement.lower() and statement.strip().upper().startswith("SELECT"):
                setting_queries.append(statement)

        event.listen(self.engine, "before_cursor_execute", _capture)
        try:
            self.assertFalse(read_maintenance_mode(app))
            self.assertFalse(read_maintenance_mode(app))
            self.assertFalse(read_maintenance_mode(app))
            # Only the first read hits the database inside the TTL window.
            self.assertEqual(len(setting_queries), 1)

            # Updating via admin settings invalidates cache immediately.
            update_res = self.client.put(
                "/api/v1/admin/settings",
                headers=self.admin_headers,
                json={"settings": {"maintenance_mode": True}},
            )
            self.assertEqual(update_res.status_code, 200)
            self.assertTrue(read_maintenance_mode(app))
            self.assertGreaterEqual(len(setting_queries), 2)
        finally:
            event.remove(self.engine, "before_cursor_execute", _capture)


class AlembicMigration0003Tests(unittest.TestCase):
    def test_alembic_upgrade_and_downgrade_0003(self):
        server_dir = Path(__file__).resolve().parents[1]
        db_path = server_dir / "test_alembic_0003.db"
        if db_path.exists():
            db_path.unlink()

        try:
            cfg = Config(str(server_dir / "alembic.ini"))
            cfg.set_main_option("script_location", str(server_dir / "alembic"))
            db_url = f"sqlite:///{db_path.as_posix()}"
            with patch.dict("os.environ", {"DATABASE_URL": db_url}):
                command.upgrade(cfg, "head")
                eng = create_engine(db_url)
                insp = inspect(eng)
                tx_indexes = {idx["name"] for idx in insp.get_indexes("transactions")}
                notif_indexes = {idx["name"] for idx in insp.get_indexes("notifications")}
                eng.dispose()
                self.assertIn("ix_transactions_date_type", tx_indexes)
                self.assertIn("ix_notifications_created_audience", notif_indexes)

                command.downgrade(cfg, "0002")
                eng = create_engine(db_url)
                insp = inspect(eng)
                tx_after = {idx["name"] for idx in insp.get_indexes("transactions")}
                notif_after = {idx["name"] for idx in insp.get_indexes("notifications")}
                eng.dispose()
                self.assertNotIn("ix_transactions_date_type", tx_after)
                self.assertNotIn("ix_notifications_created_audience", notif_after)
        finally:
            if db_path.exists():
                db_path.unlink()
