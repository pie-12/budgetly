"""RFC 6238 Time-Based One-Time Password (TOTP) helpers using Python stdlib."""

from __future__ import annotations

import base64
import hashlib
import hmac
import re
import secrets
import struct
import time
from typing import Optional
from urllib.parse import quote

TOTP_PERIOD_SECONDS = 30
TOTP_DIGITS = 6


def generate_totp_secret(num_bytes: int = 20) -> str:
    """Return a clean uppercase Base32 secret suitable for authenticator apps."""
    return base64.b32encode(secrets.token_bytes(num_bytes)).decode("ascii").rstrip("=")


def _decode_base32_secret(secret: str) -> bytes:
    cleaned = re.sub(r"\s+", "", secret or "").upper()
    if not cleaned:
        raise ValueError("Empty TOTP secret")
    padded = cleaned + "=" * ((8 - len(cleaned) % 8) % 8)
    return base64.b32decode(padded, casefold=True)


def generate_totp_code(
    secret: str,
    *,
    for_time: Optional[float] = None,
    period: int = TOTP_PERIOD_SECONDS,
    digits: int = TOTP_DIGITS,
) -> str:
    """Compute the 6-digit RFC 6238 HMAC-SHA1 TOTP code for the given Unix timestamp."""
    key = _decode_base32_secret(secret)
    timestamp = time.time() if for_time is None else float(for_time)
    counter = int(timestamp // period)
    counter_bytes = struct.pack(">Q", counter)
    digest = hmac.new(key, counter_bytes, hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    binary = int.from_bytes(digest[offset : offset + 4], "big") & 0x7FFFFFFF
    otp = binary % (10 ** digits)
    return f"{otp:0{digits}d}"


def verify_totp_code(
    secret: str | None,
    code: str | None,
    *,
    for_time: Optional[float] = None,
    valid_window: int = 1,
    period: int = TOTP_PERIOD_SECONDS,
) -> bool:
    """Verify a 6-digit TOTP code allowing +/- `valid_window` 30-second steps."""
    if not secret or not code:
        return False
    clean_code = re.sub(r"\s+", "", str(code))
    if not re.fullmatch(r"\d{6}", clean_code):
        return False

    timestamp = time.time() if for_time is None else float(for_time)
    try:
        for offset in range(-valid_window, valid_window + 1):
            candidate = generate_totp_code(
                secret,
                for_time=timestamp + (offset * period),
                period=period,
            )
            if hmac.compare_digest(candidate, clean_code):
                return True
    except Exception:
        return False
    return False


def build_otpauth_uri(secret: str, email: str, issuer: str = "Budgetly") -> str:
    """Build an `otpauth://totp/...` provisioning URI for QR / authenticator import."""
    label = f"{quote(issuer)}:{quote(email)}"
    return (
        f"otpauth://totp/{label}"
        f"?secret={quote(secret)}&issuer={quote(issuer)}&algorithm=SHA1&digits={TOTP_DIGITS}&period={TOTP_PERIOD_SECONDS}"
    )
