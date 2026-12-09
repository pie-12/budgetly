"""Dynamic SMTP email delivery service for password recovery and budget alerts.

Connection settings (`smtp_host`, `smtp_port`, `smtp_user`) are read dynamically
from PostgreSQL `system_settings` so administrators can update them live via
`/admin/settings`, while `SMTP_PASSWORD` is read strictly from environment
variables (`.env`).
"""

from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal
from email.message import EmailMessage
import logging
import os
import smtplib
from typing import Optional

from sqlalchemy.orm import Session

from server.models.system_setting import SystemSetting
from server.services.system_settings import DEFAULT_SETTINGS

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class SMTPConfig:
    host: str
    port: int
    user: str
    password: str
    sender: str
    timeout: float = 10.0


@dataclass(frozen=True)
class EmailSendResult:
    sent: bool
    recipient: str
    subject: str
    mode: str  # "smtp" | "skipped" | "error"
    error: Optional[str] = None


def _safe_int(value: str | int | None, default: int) -> int:
    try:
        parsed = int(str(value).strip())
        return parsed if parsed > 0 else default
    except (TypeError, ValueError):
        return default


def _safe_float(value: str | float | None, default: float) -> float:
    try:
        parsed = float(str(value).strip())
        return parsed if parsed > 0 else default
    except (TypeError, ValueError):
        return default


def load_smtp_config(db: Optional[Session] = None) -> SMTPConfig:
    """Resolve SMTP settings dynamically from `system_settings` with `.env` fallback."""
    stored: dict[str, str] = {}
    if db is not None:
        rows = (
            db.query(SystemSetting)
            .filter(SystemSetting.key.in_(("smtp_host", "smtp_port", "smtp_user")))
            .all()
        )
        stored = {row.key: (row.value or "").strip() for row in rows}

    host = stored.get("smtp_host") or os.getenv("SMTP_HOST", DEFAULT_SETTINGS["smtp_host"]).strip()
    raw_port = stored.get("smtp_port") or os.getenv("SMTP_PORT", DEFAULT_SETTINGS["smtp_port"])
    port = _safe_int(raw_port, 587)
    user = stored.get("smtp_user") or os.getenv("SMTP_USER", DEFAULT_SETTINGS["smtp_user"]).strip()
    password = os.getenv("SMTP_PASSWORD", "")
    sender = os.getenv("SMTP_FROM", "").strip() or user or "noreply@budgetly.app"
    timeout = _safe_float(os.getenv("SMTP_TIMEOUT_SECONDS", "10"), 10.0)

    return SMTPConfig(
        host=host,
        port=port,
        user=user,
        password=password,
        sender=sender,
        timeout=timeout,
    )


def is_smtp_configured(config: SMTPConfig) -> bool:
    """Return True when an SMTP host has been configured for delivery."""
    return bool(config.host.strip())


def send_email(
    *,
    to_email: str,
    subject: str,
    body_text: str,
    body_html: Optional[str] = None,
    db: Optional[Session] = None,
    config: Optional[SMTPConfig] = None,
) -> EmailSendResult:
    """Send an email using dynamic SMTP configuration without raising on relay failures."""
    resolved = config or load_smtp_config(db)
    recipient = to_email.strip()

    if not is_smtp_configured(resolved):
        logger.info("SMTP host not configured; skipping email to %s (%s)", recipient, subject)
        return EmailSendResult(
            sent=False,
            recipient=recipient,
            subject=subject,
            mode="skipped",
            error="SMTP host is not configured",
        )

    msg = EmailMessage()
    msg["From"] = resolved.sender
    msg["To"] = recipient
    msg["Subject"] = subject
    msg.set_content(body_text, subtype="plain", charset="utf-8")
    if body_html:
        msg.add_alternative(body_html, subtype="html", charset="utf-8")

    try:
        smtp_cls = smtplib.SMTP_SSL if resolved.port == 465 else smtplib.SMTP
        with smtp_cls(resolved.host, resolved.port, timeout=resolved.timeout) as server:
            server.ehlo()
            if resolved.port != 465 and server.has_extn("starttls"):
                server.starttls()
                server.ehlo()
            if resolved.user and resolved.password:
                server.login(resolved.user, resolved.password)
            server.send_message(msg)

        return EmailSendResult(
            sent=True,
            recipient=recipient,
            subject=subject,
            mode="smtp",
        )
    except Exception as exc:
        logger.warning("Failed to send SMTP email to %s via %s:%s (%s)", recipient, resolved.host, resolved.port, exc)
        return EmailSendResult(
            sent=False,
            recipient=recipient,
            subject=subject,
            mode="error",
            error=str(exc),
        )


def send_password_reset_email(
    *,
    to_email: str,
    full_name: Optional[str],
    reset_token: str,
    expires_minutes: int = 15,
    reset_url: Optional[str] = None,
    db: Optional[Session] = None,
    config: Optional[SMTPConfig] = None,
) -> EmailSendResult:
    """Send a time-limited password reset email with both clickable link and token."""
    frontend_base = os.getenv("FRONTEND_URL", "http://localhost:3000").rstrip("/")
    target_url = reset_url or f"{frontend_base}/forgot-password?token={reset_token}"
    display_name = (full_name or "").strip() or to_email.split("@")[0]

    subject = "[Budgetly] Đặt lại mật khẩu / Password Reset Request"
    body_text = (
        f"Xin chào {display_name},\n\n"
        "Chúng tôi đã nhận được yêu cầu đặt lại mật khẩu cho tài khoản Budgetly của bạn.\n"
        f"Liên kết đặt lại mật khẩu (hiệu lực {expires_minutes} phút):\n{target_url}\n\n"
        f"Hoặc nhập trực tiếp mã đặt lại sau trên trang Quên mật khẩu:\n{reset_token}\n\n"
        "Nếu bạn không yêu cầu thao tác này, vui lòng bỏ qua email này.\n\n"
        "---\n"
        f"Hello {display_name},\n"
        f"Use the link below within {expires_minutes} minutes to reset your Budgetly password:\n"
        f"{target_url}\n"
    )
    body_html = (
        "<div style=\"font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;"
        "background:#f5f3ec;color:#1f1f1a;border-radius:16px;\">"
        "<h2 style=\"margin-top:0;color:#2f3a29;\">Budgetly — Khôi phục mật khẩu</h2>"
        f"<p>Xin chào <strong>{display_name}</strong>,</p>"
        "<p>Nhấn nút bên dưới để đặt lại mật khẩu tài khoản của bạn "
        f"(có hiệu lực trong <strong>{expires_minutes} phút</strong>):</p>"
        f"<p style=\"margin:24px 0;\"><a href=\"{target_url}\" "
        "style=\"background:#66784f;color:#ffffff;padding:12px 20px;border-radius:10px;"
        "text-decoration:none;font-weight:700;display:inline-block;\">Đặt lại mật khẩu</a></p>"
        "<p style=\"font-size:12px;color:#5e5b50;\">Hoặc sao chép mã token dưới đây:</p>"
        f"<pre style=\"background:#ffffff;padding:12px;border-radius:10px;border:1px solid #e0dccf;"
        f"white-space:pre-wrap;word-break:break-all;font-size:12px;\">{reset_token}</pre>"
        "<p style=\"font-size:12px;color:#7d796b;margin-bottom:0;\">"
        "Nếu bạn không thực hiện yêu cầu này, hãy bỏ qua email này.</p>"
        "</div>"
    )

    return send_email(
        to_email=to_email,
        subject=subject,
        body_text=body_text,
        body_html=body_html,
        db=db,
        config=config,
    )


def send_budget_exceeded_email(
    *,
    to_email: str,
    full_name: Optional[str],
    category_name: str,
    month_year: str,
    spent_amount: Decimal,
    limit_amount: Decimal,
    db: Optional[Session] = None,
    config: Optional[SMTPConfig] = None,
) -> EmailSendResult:
    """Send a budget threshold exceeded notification email to users with alerts_enabled."""
    display_name = (full_name or "").strip() or to_email.split("@")[0]
    spent_fmt = f"{int(Decimal(str(spent_amount))):,}"
    limit_fmt = f"{int(Decimal(str(limit_amount))):,}"

    subject = f"[Budgetly] Cảnh báo vượt ngân sách {category_name} ({month_year})"
    body_text = (
        f"Xin chào {display_name},\n\n"
        f"Chi tiêu cho danh mục \"{category_name}\" trong tháng {month_year} đã vượt hạn mức ngân sách.\n"
        f"- Đã chi: {spent_fmt} VND\n"
        f"- Hạn mức: {limit_fmt} VND\n\n"
        "Vui lòng mở Budgetly để kiểm tra lại kế hoạch chi tiêu của bạn.\n"
    )
    body_html = (
        "<div style=\"font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;"
        "background:#f5f3ec;color:#1f1f1a;border-radius:16px;\">"
        "<h2 style=\"margin-top:0;color:#94523f;\">Cảnh báo vượt hạn mức ngân sách</h2>"
        f"<p>Xin chào <strong>{display_name}</strong>,</p>"
        f"<p>Danh mục <strong>{category_name}</strong> ({month_year}) đã vượt ngưỡng chi tiêu:</p>"
        "<ul style=\"line-height:1.8;\">"
        f"<li>Đã chi: <strong>{spent_fmt} VND</strong></li>"
        f"<li>Hạn mức đặt ra: <strong>{limit_fmt} VND</strong></li>"
        "</ul>"
        "<p style=\"font-size:12px;color:#7d796b;margin-bottom:0;\">"
        "Bạn nhận được email này vì tùy chọn cảnh báo ngân sách đang được bật trong Cài đặt.</p>"
        "</div>"
    )

    return send_email(
        to_email=to_email,
        subject=subject,
        body_text=body_text,
        body_html=body_html,
        db=db,
        config=config,
    )
