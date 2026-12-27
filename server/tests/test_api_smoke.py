"""Endpoint-level smoke tests with Starlette's TestClient.

The client is deliberately **not** used as a context manager: that would run the
lifespan and reseed the developer database on every test run. These checks only
exercise routing, the auth guards and the public status contract.
"""

import unittest
from unittest.mock import patch
import uuid

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import NullPool, StaticPool

from server.core.security import create_access_token, hash_password
from server.db.base import Base
from server.db.session import create_configured_engine, get_db, is_null_pool_enabled
from server.main import app, should_skip_startup_init_db
from server.models.system_setting import SystemSetting
from server.models.user import User


class ApiSmokeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)

    def test_root_describes_the_service(self):
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["project"], "Budgetly")

    def test_health_reports_the_database(self):
        response = self.client.get("/api/v1/health")
        self.assertIn(response.status_code, (200, 503))
        body = response.json()
        self.assertIn("database", body)
        self.assertIn(body["database"]["dialect"], ("sqlite", "postgresql"))

    def test_health_supports_head_for_keepalive_monitors(self):
        response = self.client.head("/api/v1/health")
        self.assertIn(response.status_code, (200, 503))

    def test_startup_init_db_flag_parsing(self):
        self.assertFalse(should_skip_startup_init_db("false"))
        self.assertFalse(should_skip_startup_init_db("0"))
        self.assertTrue(should_skip_startup_init_db("true"))
        self.assertTrue(should_skip_startup_init_db("1"))

    def test_null_pool_detection_for_supabase_poolers(self):
        session_pooler = "postgresql+psycopg2://u:p@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres"
        tx_pooler = "postgresql+psycopg2://u:p@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres"
        self.assertFalse(is_null_pool_enabled(session_pooler, ""))
        self.assertTrue(is_null_pool_enabled(tx_pooler, ""))
        self.assertTrue(is_null_pool_enabled(session_pooler, "true"))
        self.assertFalse(is_null_pool_enabled(tx_pooler, "false"))
        engine = create_configured_engine("sqlite://")
        self.assertNotIsInstance(engine.pool, NullPool)
        engine.dispose()

    def test_system_status_is_public_and_wrapped(self):
        response = self.client.get("/api/v1/system/status")
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertTrue(body["success"])
        self.assertIn("maintenance_mode", body["data"])
        self.assertIsInstance(body["data"]["maintenance_mode"], bool)

    def test_admin_endpoints_require_a_token(self):
        for path in ("/api/v1/admin/overview", "/api/v1/admin/audit-logs", "/api/v1/admin/settings"):
            with self.subTest(path=path):
                response = self.client.get(path)
                self.assertEqual(response.status_code, 401, path)

    def test_admin_rejects_a_garbage_token(self):
        response = self.client.get(
            "/api/v1/admin/overview",
            headers={"Authorization": "Bearer not-a-real-token"},
        )
        self.assertEqual(response.status_code, 401)

    def test_login_rejects_unknown_credentials(self):
        # Run against an isolated in-memory schema so smoke tests pass on fresh CI
        # checkouts without requiring a pre-seeded database.
        engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(engine)
        SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

        def override_get_db():
            db = SessionLocal()
            try:
                yield db
            finally:
                db.close()

        app.dependency_overrides[get_db] = override_get_db
        try:
            with patch("server.core.audit.SessionLocal", SessionLocal):
                response = self.client.post(
                    "/api/v1/auth/login",
                    json={"email": "nobody@budgetly.test", "password": "wrong-password"},
                )
        finally:
            app.dependency_overrides.clear()
            Base.metadata.drop_all(engine)
            engine.dispose()

        self.assertEqual(response.status_code, 401)
        self.assertIn("Incorrect email or password", response.json()["detail"])

    def test_login_validates_the_email_format(self):
        response = self.client.post(
            "/api/v1/auth/login",
            json={"email": "not-an-email", "password": "whatever"},
        )
        self.assertEqual(response.status_code, 422)

    def test_transactions_require_a_token(self):
        self.assertEqual(self.client.get("/api/v1/transactions").status_code, 401)

    def test_unknown_route_is_404(self):
        self.assertEqual(self.client.get("/api/v1/does-not-exist").status_code, 404)


class MaintenanceEnforcementTests(unittest.TestCase):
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
            self.admin_email = "ops-admin@budgetly.test"
            self.user_email = "member@budgetly.test"
            admin_user = User(
                id=uuid.uuid4(),
                email=self.admin_email,
                password_hash=hash_password("AdminPass123"),
                full_name="Ops Admin",
                role="admin",
                is_active=True,
            )
            regular_user = User(
                id=uuid.uuid4(),
                email=self.user_email,
                password_hash=hash_password("UserPass123"),
                full_name="Regular Member",
                role="user",
                is_active=True,
            )
            db.add_all([
                admin_user,
                regular_user,
                SystemSetting(key="maintenance_mode", value="true"),
            ])
            db.commit()
            self.admin_headers = {"Authorization": f"Bearer {create_access_token({'sub': str(admin_user.id)})}"}
            self.user_headers = {"Authorization": f"Bearer {create_access_token({'sub': str(regular_user.id)})}"}
        finally:
            db.close()

    def tearDown(self):
        self.audit_patch.stop()
        app.dependency_overrides.clear()
        self.engine.dispose()

    def test_blocks_regular_user_and_unauthenticated_user_apis_with_503(self):
        for path in ("/api/v1/transactions", "/api/v1/wallets", "/api/v1/budgets"):
            with self.subTest(path=path):
                res_anon = self.client.get(path)
                self.assertEqual(res_anon.status_code, 503, path)
                res_user = self.client.get(path, headers=self.user_headers)
                self.assertEqual(res_user.status_code, 503, path)
                self.assertIn("maintenance", res_user.json()["detail"].lower())

    def test_exempt_endpoints_and_admin_remain_accessible_during_maintenance(self):
        status_res = self.client.get("/api/v1/system/status")
        self.assertEqual(status_res.status_code, 200)
        self.assertTrue(status_res.json()["data"]["maintenance_mode"])

        self.assertEqual(self.client.get("/api/v1/health").status_code, 200)

        login_res = self.client.post(
            "/api/v1/auth/login",
            json={"email": self.admin_email, "password": "AdminPass123"},
        )
        self.assertEqual(login_res.status_code, 200)
        self.assertEqual(login_res.json()["data"]["user"]["role"], "admin")

        self.assertEqual(self.client.get("/api/v1/auth/me", headers=self.user_headers).status_code, 200)
        self.assertEqual(self.client.get("/api/v1/admin/overview", headers=self.user_headers).status_code, 403)
        self.assertEqual(self.client.get("/api/v1/admin/overview", headers=self.admin_headers).status_code, 200)
        self.assertEqual(self.client.get("/api/v1/transactions", headers=self.admin_headers).status_code, 200)

    def test_disabling_maintenance_restores_user_access(self):
        self.assertEqual(self.client.get("/api/v1/transactions", headers=self.user_headers).status_code, 503)

        turn_off = self.client.put(
            "/api/v1/admin/settings",
            json={"settings": {"maintenance_mode": False}},
            headers=self.admin_headers,
        )
        self.assertEqual(turn_off.status_code, 200)
        self.assertEqual(turn_off.json()["data"]["settings"]["maintenance_mode"], "false")

        self.assertFalse(self.client.get("/api/v1/system/status").json()["data"]["maintenance_mode"])
        self.assertEqual(self.client.get("/api/v1/transactions", headers=self.user_headers).status_code, 200)


class CloudConfigTests(unittest.TestCase):
    def test_normalize_database_url_rewrites_cloud_schemes(self):
        from server.db.session import normalize_database_url

        self.assertEqual(
            normalize_database_url("postgres://u:p@host:5432/db?sslmode=require"),
            "postgresql+psycopg2://u:p@host:5432/db?sslmode=require",
        )
        self.assertEqual(
            normalize_database_url("postgresql://u:p@host:5432/db"),
            "postgresql+psycopg2://u:p@host:5432/db",
        )
        self.assertEqual(
            normalize_database_url("sqlite:///./budgetly.db"),
            "sqlite:///./budgetly.db",
        )

    def test_sqlite_fallback_flag_parses_false_values(self):
        from server.db.session import is_sqlite_fallback_allowed

        self.assertTrue(is_sqlite_fallback_allowed("true"))
        self.assertFalse(is_sqlite_fallback_allowed("false"))
        self.assertFalse(is_sqlite_fallback_allowed("0"))

    def test_resolve_cors_origins_supports_explicit_and_wildcard(self):
        from server.main import resolve_cors_origins

        with patch.dict("os.environ", {"CORS_ORIGINS": "", "FRONTEND_URL": ""}, clear=False):
            origins, credentials = resolve_cors_origins()
            self.assertEqual(origins, ["*"])
            self.assertFalse(credentials)

        with patch.dict(
            "os.environ",
            {
                "CORS_ORIGINS": "https://budgetly.vercel.app/",
                "FRONTEND_URL": "https://custom.budgetly.app/",
            },
            clear=False,
        ):
            origins, credentials = resolve_cors_origins()
            self.assertEqual(
                origins,
                ["https://budgetly.vercel.app", "https://custom.budgetly.app"],
            )
            self.assertTrue(credentials)


if __name__ == "__main__":
    unittest.main()
