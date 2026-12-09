"""Unit and integration tests for RFC 6238 TOTP and mandatory 2FA enforcement."""

from pathlib import Path
import time
import unittest
from unittest.mock import patch
import uuid

from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, inspect
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from server.core.security import create_access_token, hash_password
from server.db.base import Base
from server.db.session import get_db
from server.main import app
from server.models.system_setting import SystemSetting
from server.models.user import User
from server.services.totp import generate_totp_code, generate_totp_secret, verify_totp_code


class TotpCryptoTests(unittest.TestCase):
    def test_valid_expired_and_wrong_otp_codes(self):
        secret = generate_totp_secret()
        now = 1_765_000_000.0
        current_code = generate_totp_code(secret, for_time=now)

        # Valid in current window and +/- 1 step (30s tolerance).
        self.assertTrue(verify_totp_code(secret, current_code, for_time=now))
        self.assertTrue(verify_totp_code(secret, current_code, for_time=now + 25))

        # Expired code (120 seconds old, outside valid_window=1).
        expired_code = generate_totp_code(secret, for_time=now - 120)
        self.assertFalse(verify_totp_code(secret, expired_code, for_time=now))

        # Wrong / malformed codes.
        wrong_code = "000000" if current_code != "000000" else "999999"
        self.assertFalse(verify_totp_code(secret, wrong_code, for_time=now))
        self.assertFalse(verify_totp_code(secret, "12345", for_time=now))
        self.assertFalse(verify_totp_code(secret, "abcdef", for_time=now))


class TwoFactorAuthFlowTests(unittest.TestCase):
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
            self.admin_id = uuid.uuid4()
            self.admin_email = "sec-admin@budgetly.test"
            self.user_id = uuid.uuid4()
            self.user_email = "sec-user@budgetly.test"

            db.add_all([
                User(
                    id=self.admin_id,
                    email=self.admin_email,
                    password_hash=hash_password("AdminPass123"),
                    full_name="Security Admin",
                    role="admin",
                    is_active=True,
                ),
                User(
                    id=self.user_id,
                    email=self.user_email,
                    password_hash=hash_password("UserPass123"),
                    full_name="Normal User",
                    role="user",
                    is_active=True,
                ),
            ])
            db.commit()
        finally:
            db.close()

    def tearDown(self):
        app.dependency_overrides.clear()
        self.audit_patch.stop()
        Base.metadata.drop_all(self.engine)
        self.engine.dispose()

    def _set_two_factor_required(self, enabled: bool) -> None:
        db = self.SessionLocal()
        try:
            row = db.query(SystemSetting).filter(SystemSetting.key == "two_factor_required").first()
            value = "true" if enabled else "false"
            if row:
                row.value = value
            else:
                db.add(SystemSetting(key="two_factor_required", value=value))
            db.commit()
        finally:
            db.close()

    def test_user_can_setup_verify_login_with_otp_and_disable_2fa(self):
        user_token = create_access_token(data={"sub": str(self.user_id), "email": self.user_email})

        # 1. Setup 2FA while logged in.
        setup_res = self.client.post(
            "/api/v1/auth/2fa/setup",
            headers={"Authorization": f"Bearer {user_token}"},
        )
        self.assertEqual(setup_res.status_code, 200)
        secret = setup_res.json()["data"]["secret"]
        self.assertFalse(setup_res.json()["data"]["totp_enabled"])
        self.assertIn(secret, setup_res.json()["data"]["otpauth_uri"])

        # 2. Wrong OTP fails verification with 400 and keeps 2FA disabled.
        wrong_otp = "000000" if generate_totp_code(secret) != "000000" else "999999"
        bad_verify = self.client.post(
            "/api/v1/auth/2fa/verify",
            headers={"Authorization": f"Bearer {user_token}"},
            json={"code": wrong_otp},
        )
        self.assertEqual(bad_verify.status_code, 400)

        # 3. Valid OTP enables 2FA.
        valid_otp = generate_totp_code(secret)
        ok_verify = self.client.post(
            "/api/v1/auth/2fa/verify",
            headers={"Authorization": f"Bearer {user_token}"},
            json={"code": valid_otp},
        )
        self.assertEqual(ok_verify.status_code, 200)
        self.assertTrue(ok_verify.json()["data"]["totp_enabled"])

        # 4. Subsequent login issues challenge_token instead of full access_token.
        login_step1 = self.client.post(
            "/api/v1/auth/login",
            json={"email": self.user_email, "password": "UserPass123"},
        )
        self.assertEqual(login_step1.status_code, 200)
        data1 = login_step1.json()["data"]
        self.assertTrue(data1["requires_2fa"])
        self.assertFalse(data1["two_factor_setup_required"])
        self.assertIsNone(data1["access_token"])
        challenge = data1["challenge_token"]
        self.assertTrue(challenge)

        # Challenge token cannot access protected APIs or overwrite secret.
        self.assertEqual(
            self.client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {challenge}"}).status_code,
            401,
        )
        self.assertEqual(
            self.client.post("/api/v1/auth/2fa/setup", json={"challenge_token": challenge}).status_code,
            400,
        )

        # Complete login with valid OTP and verify full JWT works.
        login_step2 = self.client.post(
            "/api/v1/auth/2fa/verify",
            json={"code": generate_totp_code(secret), "challenge_token": challenge},
        )
        self.assertEqual(login_step2.status_code, 200)
        full_jwt = login_step2.json()["data"]["access_token"]
        self.assertTrue(full_jwt)
        self.assertEqual(
            self.client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {full_jwt}"}).status_code,
            200,
        )

        # User can disable 2FA with valid OTP.
        disable_res = self.client.post(
            "/api/v1/auth/2fa/disable",
            headers={"Authorization": f"Bearer {full_jwt}"},
            json={"code": generate_totp_code(secret)},
        )
        self.assertEqual(disable_res.status_code, 200)
        self.assertFalse(disable_res.json()["data"]["totp_enabled"])

    def test_two_factor_required_policy_enforces_2fa_for_admins_only(self):
        self._set_two_factor_required(True)

        # Regular user without 2FA enabled can still sign in directly.
        user_login = self.client.post(
            "/api/v1/auth/login",
            json={"email": self.user_email, "password": "UserPass123"},
        )
        self.assertEqual(user_login.status_code, 200)
        self.assertFalse(user_login.json()["data"]["requires_2fa"])
        self.assertTrue(user_login.json()["data"]["access_token"])

        # Admin without enrolled 2FA gets forced into 2FA enrollment + challenge.
        admin_step1 = self.client.post(
            "/api/v1/auth/login",
            json={"email": self.admin_email, "password": "AdminPass123"},
        )
        self.assertEqual(admin_step1.status_code, 200)
        step1_data = admin_step1.json()["data"]
        self.assertTrue(step1_data["requires_2fa"])
        self.assertTrue(step1_data["two_factor_setup_required"])
        self.assertIsNone(step1_data["access_token"])
        challenge = step1_data["challenge_token"]

        # Challenge token cannot access admin endpoints directly.
        self.assertEqual(
            self.client.get("/api/v1/admin/overview", headers={"Authorization": f"Bearer {challenge}"}).status_code,
            401,
        )

        # Admin enrolls using challenge_token.
        setup_res = self.client.post("/api/v1/auth/2fa/setup", json={"challenge_token": challenge})
        self.assertEqual(setup_res.status_code, 200)
        secret = setup_res.json()["data"]["secret"]

        # Expired OTP from 2 minutes ago fails.
        expired_otp = generate_totp_code(secret, for_time=time.time() - 120)
        self.assertEqual(
            self.client.post(
                "/api/v1/auth/2fa/verify",
                json={"code": expired_otp, "challenge_token": challenge},
            ).status_code,
            400,
        )

        # Valid OTP returns full Admin JWT.
        verify_res = self.client.post(
            "/api/v1/auth/2fa/verify",
            json={"code": generate_totp_code(secret), "challenge_token": challenge},
        )
        self.assertEqual(verify_res.status_code, 200)
        admin_jwt = verify_res.json()["data"]["access_token"]
        self.assertTrue(admin_jwt)

        self.assertEqual(
            self.client.get("/api/v1/admin/overview", headers={"Authorization": f"Bearer {admin_jwt}"}).status_code,
            200,
        )

        # Admin cannot disable 2FA while policy requires it.
        disable_blocked = self.client.post(
            "/api/v1/auth/2fa/disable",
            headers={"Authorization": f"Bearer {admin_jwt}"},
            json={"code": generate_totp_code(secret)},
        )
        self.assertEqual(disable_blocked.status_code, 400)


class AlembicMigration0002Tests(unittest.TestCase):
    def test_alembic_upgrade_and_downgrade_0002(self):
        server_dir = Path(__file__).resolve().parents[1]
        db_path = server_dir / "test_alembic_0002.db"
        if db_path.exists():
            db_path.unlink()

        try:
            cfg = Config(str(server_dir / "alembic.ini"))
            cfg.set_main_option("script_location", str(server_dir / "alembic"))
            db_url = f"sqlite:///{db_path.as_posix()}"
            with patch.dict("os.environ", {"DATABASE_URL": db_url}):
                command.upgrade(cfg, "head")
                eng = create_engine(db_url)
                cols = {c["name"] for c in inspect(eng).get_columns("users")}
                eng.dispose()
                self.assertIn("totp_secret", cols)
                self.assertIn("totp_enabled", cols)

                command.downgrade(cfg, "0001")
                eng = create_engine(db_url)
                cols_after = {c["name"] for c in inspect(eng).get_columns("users")}
                eng.dispose()
                self.assertNotIn("totp_secret", cols_after)
                self.assertNotIn("totp_enabled", cols_after)
        finally:
            if db_path.exists():
                db_path.unlink()
