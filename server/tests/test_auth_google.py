"""Unit and integration tests for Google OAuth 2.0 Sign-In, linking, 2FA & migration."""

import os
from pathlib import Path
import unittest
from unittest.mock import patch
from urllib.parse import parse_qs, urlparse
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
from server.main import app, is_maintenance_exempt_path
from server.models.category import Category
from server.models.system_setting import SystemSetting
from server.models.user import User
from server.models.wallet import Wallet
from server.services.google_auth import GoogleAuthError, GoogleUserProfile
from server.services.totp import generate_totp_code, generate_totp_secret


class GoogleAuthFlowTests(unittest.TestCase):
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

    def tearDown(self):
        app.dependency_overrides.clear()
        self.audit_patch.stop()
        Base.metadata.drop_all(self.engine)
        self.engine.dispose()

    def test_google_config_and_url_generation(self):
        with patch.dict(os.environ, {"GOOGLE_CLIENT_ID": "", "GOOGLE_CLIENT_SECRET": ""}, clear=False):
            res = self.client.get("/api/v1/auth/google/config")
            self.assertEqual(res.status_code, 200)
            self.assertFalse(res.json()["data"]["enabled"])

            url_res = self.client.get(
                "/api/v1/auth/google/url",
                params={"redirect_uri": "http://localhost:3000/login"},
            )
            self.assertEqual(url_res.status_code, 503)

        with patch.dict(
            os.environ,
            {
                "GOOGLE_CLIENT_ID": "test-google-client-id.apps.googleusercontent.com",
                "GOOGLE_CLIENT_SECRET": "super-secret-value",
            },
            clear=False,
        ):
            res = self.client.get("/api/v1/auth/google/config")
            self.assertEqual(res.status_code, 200)
            data = res.json()["data"]
            self.assertTrue(data["enabled"])
            self.assertTrue(data["id_token_enabled"])
            self.assertEqual(data["client_id"], "test-google-client-id.apps.googleusercontent.com")
            self.assertNotIn("super-secret-value", res.text)

            url_res = self.client.get(
                "/api/v1/auth/google/url",
                params={"redirect_uri": "http://localhost:3000/login"},
            )
            self.assertEqual(url_res.status_code, 200)
            auth_url = url_res.json()["data"]["auth_url"]
            parsed = urlparse(auth_url)
            params = parse_qs(parsed.query)
            self.assertEqual(parsed.netloc, "accounts.google.com")
            self.assertEqual(params["client_id"][0], "test-google-client-id.apps.googleusercontent.com")
            self.assertEqual(params["redirect_uri"][0], "http://localhost:3000/login")
            self.assertEqual(params["response_type"][0], "code")
            self.assertTrue(params["state"][0])

    def test_google_url_rejects_disallowed_origin_when_cors_restricted(self):
        with patch.dict(
            os.environ,
            {
                "GOOGLE_CLIENT_ID": "cid",
                "GOOGLE_CLIENT_SECRET": "csecret",
                "FRONTEND_URL": "https://budgetly.example.com",
                "CORS_ORIGINS": "https://budgetly.example.com",
            },
            clear=False,
        ):
            bad_res = self.client.get(
                "/api/v1/auth/google/url",
                params={"redirect_uri": "https://evil.attacker.com/login"},
            )
            self.assertEqual(bad_res.status_code, 400)

            good_res = self.client.get(
                "/api/v1/auth/google/url",
                params={"redirect_uri": "https://budgetly.example.com/login"},
            )
            self.assertEqual(good_res.status_code, 200)

    def test_google_callback_provisions_new_user_with_starter_wallet_and_categories(self):
        with patch.dict(
            os.environ,
            {"GOOGLE_CLIENT_ID": "cid", "GOOGLE_CLIENT_SECRET": "csecret"},
            clear=False,
        ):
            url_res = self.client.get(
                "/api/v1/auth/google/url",
                params={"redirect_uri": "http://localhost:3000/login"},
            )
            state = url_res.json()["data"]["state"]

            fake_profile = GoogleUserProfile(
                sub="google-sub-1001",
                email="new.google.user@gmail.com",
                email_verified=True,
                full_name="Google Newcomer",
                avatar_url="https://lh3.googleusercontent.com/a/avatar-1001",
            )
            with patch("server.routers.auth.exchange_google_code", return_value=fake_profile):
                cb_res = self.client.post(
                    "/api/v1/auth/google/callback",
                    json={
                        "code": "valid-oauth-code",
                        "state": state,
                        "redirect_uri": "http://localhost:3000/login",
                    },
                )

        self.assertEqual(cb_res.status_code, 200, cb_res.text)
        payload = cb_res.json()["data"]
        self.assertTrue(payload["access_token"])
        self.assertFalse(payload["requires_2fa"])
        user = payload["user"]
        self.assertEqual(user["email"], "new.google.user@gmail.com")
        self.assertEqual(user["full_name"], "Google Newcomer")
        self.assertEqual(user["auth_provider"], "google")
        self.assertFalse(user["has_password"])
        self.assertTrue(user["google_linked"])

        # Starter wallet and all canonical system default categories were created.
        from server.services.categories import SYSTEM_DEFAULT_CATEGORIES

        db = self.SessionLocal()
        try:
            uid = uuid.UUID(user["id"])
            wallets = db.query(Wallet).filter(Wallet.user_id == uid).all()
            categories = db.query(Category).filter(Category.user_id == uid).all()
            self.assertEqual(len(wallets), 1)
            self.assertEqual(wallets[0].name, "Ví tiền mặt")
            self.assertEqual(len(categories), len(SYSTEM_DEFAULT_CATEGORIES))
        finally:
            db.close()

        # Google-only user cannot log in via empty/arbitrary password, but can set initial password.
        wrong_pw = self.client.post(
            "/api/v1/auth/login",
            json={"email": "new.google.user@gmail.com", "password": "any-password"},
        )
        self.assertEqual(wrong_pw.status_code, 401)

        set_pw = self.client.post(
            "/api/v1/auth/change-password",
            headers={"Authorization": f"Bearer {payload['access_token']}"},
            json={"new_password": "MyNewLocalPassword123"},
        )
        self.assertEqual(set_pw.status_code, 200, set_pw.text)

        local_login = self.client.post(
            "/api/v1/auth/login",
            json={"email": "new.google.user@gmail.com", "password": "MyNewLocalPassword123"},
        )
        self.assertEqual(local_login.status_code, 200)
        self.assertEqual(local_login.json()["data"]["user"]["auth_provider"], "both")
        self.assertTrue(local_login.json()["data"]["user"]["has_password"])

    def test_google_callback_rejects_invalid_state_or_redirect_mismatch(self):
        with patch.dict(
            os.environ,
            {"GOOGLE_CLIENT_ID": "cid", "GOOGLE_CLIENT_SECRET": "csecret"},
            clear=False,
        ):
            url_res = self.client.get(
                "/api/v1/auth/google/url",
                params={"redirect_uri": "http://localhost:3000/login"},
            )
            state = url_res.json()["data"]["state"]

            bad_state = self.client.post(
                "/api/v1/auth/google/callback",
                json={
                    "code": "code",
                    "state": "tampered.state.token",
                    "redirect_uri": "http://localhost:3000/login",
                },
            )
            self.assertEqual(bad_state.status_code, 400)

            mismatch = self.client.post(
                "/api/v1/auth/google/callback",
                json={
                    "code": "code",
                    "state": state,
                    "redirect_uri": "http://localhost:3001/login",
                },
            )
            self.assertEqual(mismatch.status_code, 400)

    def test_google_login_links_existing_user_and_enforces_disabled_and_2fa(self):
        db = self.SessionLocal()
        secret = generate_totp_secret()
        try:
            existing = User(
                id=uuid.uuid4(),
                email="existing.local@budgetly.test",
                password_hash=hash_password("LocalPass123"),
                full_name="Existing Local",
                role="user",
                is_active=True,
                totp_secret=secret,
                totp_enabled=True,
            )
            disabled = User(
                id=uuid.uuid4(),
                email="disabled.user@budgetly.test",
                password_hash=hash_password("LocalPass123"),
                full_name="Disabled User",
                role="user",
                is_active=False,
            )
            db.add_all([existing, disabled])
            db.commit()
        finally:
            db.close()

        # Existing 2FA user via ID token login must receive a 2FA challenge first.
        with patch(
            "server.routers.auth.verify_google_id_token",
            return_value=GoogleUserProfile(
                sub="google-sub-existing",
                email="existing.local@budgetly.test",
                email_verified=True,
                full_name="Google Override Name",
                avatar_url="https://lh3.googleusercontent.com/a/existing",
            ),
        ):
            res = self.client.post("/api/v1/auth/google", json={"id_token": "mock-id-token"})

        self.assertEqual(res.status_code, 200)
        data = res.json()["data"]
        self.assertTrue(data["requires_2fa"])
        self.assertIsNone(data["access_token"])
        self.assertTrue(data["challenge_token"])
        self.assertEqual(data["user"]["auth_provider"], "both")
        self.assertTrue(data["user"]["google_linked"])

        # Completing 2FA returns full JWT.
        otp = generate_totp_code(secret)
        verify_res = self.client.post(
            "/api/v1/auth/2fa/verify",
            json={"code": otp, "challenge_token": data["challenge_token"]},
        )
        self.assertEqual(verify_res.status_code, 200)
        self.assertTrue(verify_res.json()["data"]["access_token"])

        # Disabled user is blocked with 403.
        with patch(
            "server.routers.auth.verify_google_id_token",
            return_value=GoogleUserProfile(
                sub="google-sub-disabled",
                email="disabled.user@budgetly.test",
                email_verified=True,
            ),
        ):
            disabled_res = self.client.post("/api/v1/auth/google", json={"id_token": "mock-id-token"})
        self.assertEqual(disabled_res.status_code, 403)

    def test_unverified_google_email_rejected_and_maintenance_exemptions(self):
        with patch(
            "server.routers.auth.verify_google_id_token",
            side_effect=GoogleAuthError(
                "Your Google email address must be verified before signing in",
                status_code=400,
            ),
        ):
            res = self.client.post("/api/v1/auth/google", json={"id_token": "unverified"})
        self.assertEqual(res.status_code, 400)

        for path in (
            "/api/v1/auth/google/config",
            "/api/v1/auth/google/url",
            "/api/v1/auth/google/callback",
            "/api/v1/auth/google",
        ):
            self.assertTrue(is_maintenance_exempt_path(path, "GET" if "config" in path or "url" in path else "POST"))

    def test_google_service_exchange_and_id_token_verification(self):
        from unittest.mock import MagicMock
        from server.services.google_auth import exchange_google_code, verify_google_id_token

        class FakeResponse:
            def __init__(self, status_code: int, payload: dict):
                self.status_code = status_code
                self._payload = payload

            def json(self):
                return self._payload

        fake_client = MagicMock()
        fake_client.__enter__.return_value = fake_client
        fake_client.post.return_value = FakeResponse(200, {"access_token": "google-access-tok"})
        fake_client.get.side_effect = [
            FakeResponse(
                200,
                {
                    "sub": "sub-123",
                    "email": "User.Test@gmail.com",
                    "email_verified": True,
                    "name": "Test Google",
                    "picture": "https://example.com/pic.png",
                },
            ),
            FakeResponse(
                200,
                {
                    "aud": "cid-abc",
                    "iss": "https://accounts.google.com",
                    "sub": "sub-123",
                    "email": "User.Test@gmail.com",
                    "email_verified": "true",
                    "name": "Test Google",
                },
            ),
        ]

        with patch.dict(
            os.environ,
            {"GOOGLE_CLIENT_ID": "cid-abc", "GOOGLE_CLIENT_SECRET": "sec-xyz"},
            clear=False,
        ), patch("server.services.google_auth.httpx.Client", return_value=fake_client):
            prof1 = exchange_google_code(code="auth-code", redirect_uri="http://localhost:3000/login")
            self.assertEqual(prof1.sub, "sub-123")
            self.assertEqual(prof1.email, "user.test@gmail.com")
            self.assertEqual(prof1.full_name, "Test Google")

            prof2 = verify_google_id_token("raw-id-token")
            self.assertEqual(prof2.sub, "sub-123")
            self.assertEqual(prof2.email, "user.test@gmail.com")

    def test_alembic_0004_upgrade_and_downgrade(self):
        server_dir = Path(__file__).resolve().parents[1]
        tmp_db = server_dir / f"tmp_test_alembic_0004_{uuid.uuid4().hex}.db"
        cfg = Config(str(server_dir / "alembic.ini"))
        cfg.set_main_option("script_location", str(server_dir / "alembic"))
        db_url = f"sqlite:///{tmp_db.as_posix()}"

        try:
            with patch.dict("os.environ", {"DATABASE_URL": db_url}):
                command.upgrade(cfg, "0003")
                engine = create_engine(db_url)
                cols_before = {c["name"] for c in inspect(engine).get_columns("users")}
                self.assertNotIn("google_id", cols_before)
                engine.dispose()

                command.upgrade(cfg, "0004")
                engine = create_engine(db_url)
                insp = inspect(engine)
                cols_after = {c["name"] for c in insp.get_columns("users")}
                indexes_after = {i["name"] for i in insp.get_indexes("users")}
                self.assertIn("auth_provider", cols_after)
                self.assertIn("google_id", cols_after)
                self.assertIn("avatar_url", cols_after)
                self.assertIn("ix_users_google_id", indexes_after)
                engine.dispose()

                command.downgrade(cfg, "0003")
                engine = create_engine(db_url)
                cols_down = {c["name"] for c in inspect(engine).get_columns("users")}
                self.assertNotIn("google_id", cols_down)
                self.assertNotIn("auth_provider", cols_down)
                self.assertNotIn("avatar_url", cols_down)
                engine.dispose()
        finally:
            if tmp_db.exists():
                tmp_db.unlink()
