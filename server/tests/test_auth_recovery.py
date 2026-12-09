"""Unit and integration tests for dynamic SMTP email delivery and password recovery."""

from datetime import datetime, timedelta
from decimal import Decimal
import os
import re
import unittest
from unittest.mock import MagicMock, patch
import uuid

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from server.core.security import (
    create_access_token,
    create_password_reset_token,
    hash_password,
)
from server.db.base import Base
from server.db.session import get_db
from server.main import app
from server.models.budget import Budget
from server.models.category import Category
from server.models.system_setting import SystemSetting
from server.models.user import User
from server.models.wallet import Wallet
from server.services.email import is_smtp_configured, load_smtp_config, send_email


def _extract_reset_token_from_email(msg) -> str:
    """Pull the JWT reset token from the plain-text body of a captured EmailMessage."""
    body = msg.get_body(preferencelist=("plain",))
    content = body.get_content() if body else str(msg)
    match = re.search(r"(eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)", content)
    if not match:
        raise AssertionError(f"Could not find JWT reset token in email content:\n{content}")
    return match.group(1)


class AuthRecoveryAndSmtpTests(unittest.TestCase):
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
            self.user_id = uuid.uuid4()
            self.user_email = "recover-me@budgetly.test"
            self.user_password_hash = hash_password("OldPassword123")
            user = User(
                id=self.user_id,
                email=self.user_email,
                password_hash=self.user_password_hash,
                full_name="Recovery Tester",
                role="user",
                is_active=True,
                alerts_enabled=True,
            )

            self.quiet_user_id = uuid.uuid4()
            self.quiet_user_email = "no-alerts@budgetly.test"
            quiet_user = User(
                id=self.quiet_user_id,
                email=self.quiet_user_email,
                password_hash=hash_password("OldPassword123"),
                full_name="Quiet Tester",
                role="user",
                is_active=True,
                alerts_enabled=False,
            )
            db.add_all([user, quiet_user])
            db.flush()

            self.wallet_id = uuid.uuid4()
            wallet = Wallet(
                id=self.wallet_id,
                user_id=self.user_id,
                name="Cash",
                balance=Decimal("2000000"),
                currency="VND",
            )
            self.quiet_wallet_id = uuid.uuid4()
            quiet_wallet = Wallet(
                id=self.quiet_wallet_id,
                user_id=self.quiet_user_id,
                name="Cash",
                balance=Decimal("2000000"),
                currency="VND",
            )
            self.category_id = uuid.uuid4()
            category = Category(
                id=self.category_id,
                user_id=self.user_id,
                name="Food & Dining",
                type="EXPENSE",
                icon="🍲",
                color="bg-amber-500",
                is_default=True,
            )
            self.quiet_category_id = uuid.uuid4()
            quiet_category = Category(
                id=self.quiet_category_id,
                user_id=self.quiet_user_id,
                name="Food & Dining",
                type="EXPENSE",
                icon="🍲",
                color="bg-amber-500",
                is_default=True,
            )
            db.add_all([wallet, quiet_wallet, category, quiet_category])
            db.commit()
        finally:
            db.close()

    def tearDown(self):
        app.dependency_overrides.clear()
        self.audit_patch.stop()
        Base.metadata.drop_all(self.engine)
        self.engine.dispose()

    def _seed_smtp_settings(self, host: str = "smtp.budgetly.test", port: str = "587", user: str = "noreply@budgetly.test"):
        db = self.SessionLocal()
        try:
            for key, value in (("smtp_host", host), ("smtp_port", port), ("smtp_user", user)):
                existing = db.query(SystemSetting).filter(SystemSetting.key == key).first()
                if existing:
                    existing.value = value
                else:
                    db.add(SystemSetting(key=key, value=value))
            db.commit()
        finally:
            db.close()

    def test_unconfigured_smtp_skips_cleanly_without_raising(self):
        db = self.SessionLocal()
        try:
            with patch.dict(os.environ, {"SMTP_HOST": "", "SMTP_PASSWORD": ""}, clear=False):
                cfg = load_smtp_config(db)
                self.assertFalse(is_smtp_configured(cfg))
                result = send_email(
                    to_email="anyone@budgetly.test",
                    subject="Hello",
                    body_text="Test",
                    db=db,
                )
                self.assertFalse(result.sent)
                self.assertEqual(result.mode, "skipped")
        finally:
            db.close()

    def test_smtp_config_reads_db_settings_and_env_password(self):
        self._seed_smtp_settings(host="mail.example.org", port="465", user="bot@example.org")
        db = self.SessionLocal()
        try:
            with patch.dict(os.environ, {"SMTP_PASSWORD": "super-secret-smtp-pass"}, clear=False):
                cfg = load_smtp_config(db)
                self.assertEqual(cfg.host, "mail.example.org")
                self.assertEqual(cfg.port, 465)
                self.assertEqual(cfg.user, "bot@example.org")
                self.assertEqual(cfg.password, "super-secret-smtp-pass")

                mock_smtp_instance = MagicMock()
                mock_smtp_ctx = MagicMock()
                mock_smtp_ctx.__enter__.return_value = mock_smtp_instance
                mock_smtp_ctx.__exit__.return_value = False

                with patch("server.services.email.smtplib.SMTP_SSL", return_value=mock_smtp_ctx) as ssl_cls:
                    result = send_email(
                        to_email="user@example.org",
                        subject="SSL Test",
                        body_text="Body",
                        db=db,
                    )
                    ssl_cls.assert_called_once_with("mail.example.org", 465, timeout=cfg.timeout)
                    mock_smtp_instance.login.assert_called_once_with("bot@example.org", "super-secret-smtp-pass")
                    mock_smtp_instance.send_message.assert_called_once()
                    self.assertTrue(result.sent)
                    self.assertEqual(result.mode, "smtp")
        finally:
            db.close()

    def test_forgot_reset_and_login_flow_with_mocked_smtp(self):
        self._seed_smtp_settings()
        sent_messages = []

        mock_server = MagicMock()
        mock_server.has_extn.return_value = True
        mock_server.send_message.side_effect = lambda msg: sent_messages.append(msg)

        mock_cm = MagicMock()
        mock_cm.__enter__.return_value = mock_server
        mock_cm.__exit__.return_value = False

        with (
            patch.dict(os.environ, {"SMTP_PASSWORD": "smtp-app-password", "FRONTEND_URL": "http://localhost:3000"}, clear=False),
            patch("server.services.email.smtplib.SMTP", return_value=mock_cm) as smtp_cls,
        ):
            res = self.client.post("/api/v1/auth/forgot-password", json={"email": self.user_email})

        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertTrue(body["success"])
        self.assertTrue(body["data"]["email_sent"])
        self.assertEqual(body["data"]["delivery_mode"], "smtp")

        smtp_cls.assert_called_once_with("smtp.budgetly.test", 587, timeout=10.0)
        mock_server.starttls.assert_called_once()
        mock_server.login.assert_called_once_with("noreply@budgetly.test", "smtp-app-password")
        self.assertEqual(len(sent_messages), 1)
        self.assertEqual(sent_messages[0]["To"], self.user_email)

        reset_token = _extract_reset_token_from_email(sent_messages[0])

        # Reset token must NOT grant API Bearer access.
        me_with_reset = self.client.get(
            "/api/v1/auth/me",
            headers={"Authorization": f"Bearer {reset_token}"},
        )
        self.assertEqual(me_with_reset.status_code, 401)

        # Reset password using the token from email.
        reset_res = self.client.post(
            "/api/v1/auth/reset-password",
            json={"token": reset_token, "new_password": "NewStrongPassword123"},
        )
        self.assertEqual(reset_res.status_code, 200)
        self.assertTrue(reset_res.json()["success"])

        # Token is single-use: reusing it must fail with 400.
        reuse_res = self.client.post(
            "/api/v1/auth/reset-password",
            json={"token": reset_token, "new_password": "AnotherPassword456"},
        )
        self.assertEqual(reuse_res.status_code, 400)

        # Old password no longer works; new password signs in cleanly.
        old_login = self.client.post(
            "/api/v1/auth/login",
            json={"email": self.user_email, "password": "OldPassword123"},
        )
        self.assertEqual(old_login.status_code, 401)

        new_login = self.client.post(
            "/api/v1/auth/login",
            json={"email": self.user_email, "password": "NewStrongPassword123"},
        )
        self.assertEqual(new_login.status_code, 200)
        self.assertIn("access_token", new_login.json()["data"])

    def test_forgot_password_unknown_email_does_not_leak_account_existence(self):
        self._seed_smtp_settings()
        with patch("server.services.email.smtplib.SMTP") as smtp_cls:
            res = self.client.post("/api/v1/auth/forgot-password", json={"email": "missing@budgetly.test"})
        self.assertEqual(res.status_code, 200)
        self.assertFalse(res.json()["data"]["email_sent"])
        self.assertEqual(res.json()["data"]["delivery_mode"], "skipped")
        smtp_cls.assert_not_called()

    def test_reset_password_rejects_expired_or_access_tokens(self):
        expired_token = create_password_reset_token(
            user_id=str(self.user_id),
            email=self.user_email,
            password_hash=self.user_password_hash,
            expires_delta=timedelta(minutes=-5),
        )
        res_expired = self.client.post(
            "/api/v1/auth/reset-password",
            json={"token": expired_token, "new_password": "ValidPassword123"},
        )
        self.assertEqual(res_expired.status_code, 400)

        access_token = create_access_token(data={"sub": str(self.user_id), "email": self.user_email})
        res_wrong_purpose = self.client.post(
            "/api/v1/auth/reset-password",
            json={"token": access_token, "new_password": "ValidPassword123"},
        )
        self.assertEqual(res_wrong_purpose.status_code, 400)

    def test_budget_exceeded_email_alert_respects_user_alerts_enabled(self):
        self._seed_smtp_settings()
        current_month = datetime.utcnow().strftime("%Y-%m")

        db = self.SessionLocal()
        try:
            db.add_all([
                Budget(
                    id=uuid.uuid4(),
                    user_id=self.user_id,
                    category_id=self.category_id,
                    amount_limit=Decimal("500000"),
                    month_year=current_month,
                ),
                Budget(
                    id=uuid.uuid4(),
                    user_id=self.quiet_user_id,
                    category_id=self.quiet_category_id,
                    amount_limit=Decimal("500000"),
                    month_year=current_month,
                ),
            ])
            db.commit()
        finally:
            db.close()

        sent_messages = []
        mock_server = MagicMock()
        mock_server.has_extn.return_value = True
        mock_server.send_message.side_effect = lambda msg: sent_messages.append(msg)
        mock_cm = MagicMock()
        mock_cm.__enter__.return_value = mock_server
        mock_cm.__exit__.return_value = False

        alert_token = create_access_token(data={"sub": str(self.user_id), "email": self.user_email})
        quiet_token = create_access_token(data={"sub": str(self.quiet_user_id), "email": self.quiet_user_email})

        with (
            patch.dict(os.environ, {"SMTP_PASSWORD": "smtp-app-password"}, clear=False),
            patch("server.services.email.smtplib.SMTP", return_value=mock_cm),
        ):
            # User with alerts_enabled=True exceeds budget -> triggers email.
            r1 = self.client.post(
                "/api/v1/transactions",
                headers={"Authorization": f"Bearer {alert_token}"},
                json={
                    "wallet_id": str(self.wallet_id),
                    "category_id": str(self.category_id),
                    "amount": 600000,
                    "transaction_type": "EXPENSE",
                    "description": "Team dinner",
                },
            )
            self.assertEqual(r1.status_code, 201)

            # User with alerts_enabled=False exceeds budget -> no email sent.
            r2 = self.client.post(
                "/api/v1/transactions",
                headers={"Authorization": f"Bearer {quiet_token}"},
                json={
                    "wallet_id": str(self.quiet_wallet_id),
                    "category_id": str(self.quiet_category_id),
                    "amount": 600000,
                    "transaction_type": "EXPENSE",
                    "description": "Quiet dinner",
                },
            )
            self.assertEqual(r2.status_code, 201)

        self.assertEqual(len(sent_messages), 1)
        self.assertEqual(sent_messages[0]["To"], self.user_email)
        self.assertIn("Food & Dining", sent_messages[0]["Subject"])
