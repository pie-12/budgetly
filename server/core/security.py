import hashlib
import os
from datetime import datetime, timedelta, timezone
from typing import Optional, Any
import bcrypt
import jwt

SECRET_KEY = os.getenv("SECRET_KEY", "super_secret_jwt_key_budgetly_2026_change_in_prod")
ALGORITHM = os.getenv("ALGORITHM", "HS256")


def _resolve_reset_expire_minutes() -> int:
    raw = os.getenv("PASSWORD_RESET_EXPIRE_MINUTES", "15")
    try:
        return max(1, int(raw))
    except (TypeError, ValueError):
        return 15


PASSWORD_RESET_EXPIRE_MINUTES = _resolve_reset_expire_minutes()

def _resolve_expire_days() -> int:
    """Login sessions default to 30 days so users don't re-authenticate on every visit.

    `ACCESS_TOKEN_EXPIRE_MINUTES` is still honoured for older `.env` files, but
    `ACCESS_TOKEN_EXPIRE_DAYS` is the documented variable and wins when both are set.
    """
    days = os.getenv("ACCESS_TOKEN_EXPIRE_DAYS")
    if days:
        return max(1, int(days))
    minutes = os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES")
    if minutes:
        return max(1, round(int(minutes) / (60 * 24)))
    return 30

ACCESS_TOKEN_EXPIRE_DAYS = _resolve_expire_days()

def hash_password(password: str) -> str:
    """Securely hash a password using bcrypt."""
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Check whether the plaintext password matches the hash."""
    try:
        return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))
    except Exception:
        return False

def create_access_token(data: dict[str, Any], expires_delta: Optional[timedelta] = None) -> str:
    """Generate a JWT access token."""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(days=ACCESS_TOKEN_EXPIRE_DAYS)
    
    to_encode.update({"exp": expire, "iat": datetime.now(timezone.utc)})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def decode_access_token(token: str) -> Optional[dict[str, Any]]:
    """Decode and validate the JWT token."""
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except (jwt.PyJWTError, Exception):
        return None


def password_fingerprint(password_hash: str) -> str:
    """Short fingerprint of the active password hash so reset tokens become single-use."""
    return hashlib.sha256(password_hash.encode("utf-8")).hexdigest()[:16]


def create_password_reset_token(
    *,
    user_id: str,
    email: str,
    password_hash: str,
    expires_delta: Optional[timedelta] = None,
) -> str:
    """Issue a short-lived, single-use JWT scoped strictly to password recovery."""
    delta = expires_delta or timedelta(minutes=PASSWORD_RESET_EXPIRE_MINUTES)
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user_id),
        "email": email,
        "purpose": "password_reset",
        "pwd_fp": password_fingerprint(password_hash),
        "exp": now + delta,
        "iat": now,
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def decode_password_reset_token(token: str) -> Optional[dict[str, Any]]:
    """Decode a password reset JWT and verify its explicit `password_reset` purpose."""
    payload = decode_access_token(token)
    if not isinstance(payload, dict) or payload.get("purpose") != "password_reset":
        return None
    return payload


def create_2fa_challenge_token(
    *,
    user_id: str,
    email: str,
    expires_delta: Optional[timedelta] = None,
) -> str:
    """Issue a short-lived token authorizing only the 2FA verification/setup step."""
    delta = expires_delta or timedelta(minutes=10)
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user_id),
        "email": email,
        "purpose": "2fa_challenge",
        "exp": now + delta,
        "iat": now,
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def decode_2fa_challenge_token(token: str) -> Optional[dict[str, Any]]:
    """Decode a 2FA challenge JWT and verify its explicit `2fa_challenge` purpose."""
    payload = decode_access_token(token)
    if not isinstance(payload, dict) or payload.get("purpose") != "2fa_challenge":
        return None
    return payload


def create_google_oauth_state_token(
    *,
    redirect_uri: str,
    nonce: str,
    expires_delta: Optional[timedelta] = None,
) -> str:
    """Issue a short-lived signed state JWT binding Google OAuth callback to redirect_uri."""
    delta = expires_delta or timedelta(minutes=10)
    now = datetime.now(timezone.utc)
    payload = {
        "purpose": "google_oauth_state",
        "redirect_uri": redirect_uri,
        "nonce": nonce,
        "exp": now + delta,
        "iat": now,
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def decode_google_oauth_state_token(token: str) -> Optional[dict[str, Any]]:
    """Decode and validate a signed Google OAuth state JWT."""
    payload = decode_access_token(token)
    if not isinstance(payload, dict) or payload.get("purpose") != "google_oauth_state":
        return None
    return payload
