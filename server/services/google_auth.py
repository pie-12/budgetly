"""Google OAuth 2.0 & OpenID Connect helper service."""

from dataclasses import dataclass
import os
from typing import Optional
from urllib.parse import urlencode, urlparse
import httpx

GOOGLE_AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token"
GOOGLE_USERINFO_ENDPOINT = "https://openidconnect.googleapis.com/v1/userinfo"
GOOGLE_TOKENINFO_ENDPOINT = "https://oauth2.googleapis.com/tokeninfo"
GOOGLE_HTTP_TIMEOUT_SECONDS = 10.0


@dataclass(frozen=True)
class GoogleUserProfile:
    sub: str
    email: str
    email_verified: bool
    full_name: Optional[str] = None
    avatar_url: Optional[str] = None


class GoogleAuthError(Exception):
    """Raised when Google OAuth configuration or token verification fails."""

    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def get_google_client_id() -> str:
    return os.getenv("GOOGLE_CLIENT_ID", "").strip()


def get_google_client_secret() -> str:
    return os.getenv("GOOGLE_CLIENT_SECRET", "").strip()


def is_google_oauth_configured() -> bool:
    """Return True when both client ID and client secret are set for auth-code flow."""
    return bool(get_google_client_id() and get_google_client_secret())


def is_google_id_token_configured() -> bool:
    """Return True when at least GOOGLE_CLIENT_ID is configured."""
    return bool(get_google_client_id())


def _parse_origin(url: str) -> Optional[str]:
    parsed = urlparse(url.strip())
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        return None
    return f"{parsed.scheme.lower()}://{parsed.netloc.lower()}"


def _is_local_dev_origin(origin: str) -> bool:
    parsed = urlparse(origin)
    hostname = (parsed.hostname or "").lower()
    return hostname in ("localhost", "127.0.0.1")


def validate_redirect_uri(redirect_uri: str) -> str:
    """Ensure the OAuth callback URI uses http(s) and matches an allowed frontend origin."""
    clean_uri = (redirect_uri or "").strip()
    origin = _parse_origin(clean_uri)
    if not origin:
        raise GoogleAuthError("Invalid Google OAuth redirect URI", status_code=400)

    configured_redirect = os.getenv("GOOGLE_REDIRECT_URI", "").strip()
    if configured_redirect and clean_uri == configured_redirect:
        return clean_uri

    allowed_origins: set[str] = set()
    frontend_url = os.getenv("FRONTEND_URL", "").strip()
    if frontend_url:
        parsed_frontend = _parse_origin(frontend_url)
        if parsed_frontend:
            allowed_origins.add(parsed_frontend)

    cors_raw = os.getenv("CORS_ORIGINS", "").strip()
    if cors_raw and cors_raw != "*":
        for item in cors_raw.split(","):
            parsed_item = _parse_origin(item)
            if parsed_item:
                allowed_origins.add(parsed_item)

    if _is_local_dev_origin(origin) or not allowed_origins or origin in allowed_origins:
        return clean_uri

    raise GoogleAuthError("Google OAuth redirect URI origin is not allowed", status_code=400)


def build_google_authorize_url(
    *,
    redirect_uri: str,
    state: str,
) -> str:
    """Build the Google OAuth 2.0 consent URL."""
    client_id = get_google_client_id()
    if not client_id or not get_google_client_secret():
        raise GoogleAuthError(
            "Google Sign-In is not configured on the server. Please set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.",
            status_code=503,
        )

    params = {
        "client_id": client_id,
        "redirect_uri": redirect_uri,
        "response_type": "code",
        "scope": "openid email profile",
        "state": state,
        "access_type": "online",
        "prompt": "select_account",
    }
    return f"{GOOGLE_AUTH_ENDPOINT}?{urlencode(params)}"


def _parse_verified_flag(value: object) -> bool:
    if isinstance(value, bool):
        return value
    if isinstance(value, str):
        return value.strip().lower() == "true"
    return False


def exchange_google_code(
    *,
    code: str,
    redirect_uri: str,
) -> GoogleUserProfile:
    """Exchange an authorization code with Google and return the verified profile."""
    client_id = get_google_client_id()
    client_secret = get_google_client_secret()
    if not client_id or not client_secret:
        raise GoogleAuthError(
            "Google Sign-In is not configured on the server. Please set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.",
            status_code=503,
        )

    clean_code = (code or "").strip()
    if not clean_code:
        raise GoogleAuthError("Missing Google authorization code", status_code=400)

    try:
        with httpx.Client(timeout=GOOGLE_HTTP_TIMEOUT_SECONDS) as client:
            token_res = client.post(
                GOOGLE_TOKEN_ENDPOINT,
                data={
                    "code": clean_code,
                    "client_id": client_id,
                    "client_secret": client_secret,
                    "redirect_uri": redirect_uri,
                    "grant_type": "authorization_code",
                },
                headers={"Accept": "application/json"},
            )
            if token_res.status_code != 200:
                raise GoogleAuthError(
                    "Google authorization failed or expired. Please try signing in again.",
                    status_code=401,
                )

            token_payload = token_res.json()
            google_access_token = str(token_payload.get("access_token") or "").strip()
            if not google_access_token:
                raise GoogleAuthError(
                    "Google did not return an access token",
                    status_code=401,
                )

            userinfo_res = client.get(
                GOOGLE_USERINFO_ENDPOINT,
                headers={
                    "Authorization": f"Bearer {google_access_token}",
                    "Accept": "application/json",
                },
            )
            if userinfo_res.status_code != 200:
                raise GoogleAuthError(
                    "Could not retrieve verified user profile from Google",
                    status_code=401,
                )
            info = userinfo_res.json()
    except GoogleAuthError:
        raise
    except httpx.HTTPError as exc:
        raise GoogleAuthError(
            "Unable to reach Google authentication servers. Please try again.",
            status_code=503,
        ) from exc

    sub = str(info.get("sub") or "").strip()
    email = str(info.get("email") or "").strip().lower()
    email_verified = _parse_verified_flag(info.get("email_verified"))
    if not sub or not email:
        raise GoogleAuthError("Google account profile is missing required identity fields", status_code=400)
    if not email_verified:
        raise GoogleAuthError("Your Google email address must be verified before signing in", status_code=400)

    full_name = str(info.get("name") or "").strip() or None
    avatar_url = str(info.get("picture") or "").strip() or None
    return GoogleUserProfile(
        sub=sub,
        email=email,
        email_verified=True,
        full_name=full_name[:100] if full_name else None,
        avatar_url=avatar_url[:512] if avatar_url else None,
    )


def verify_google_id_token(id_token: str) -> GoogleUserProfile:
    """Verify a Google ID token via Google's tokeninfo endpoint and extract user profile."""
    client_id = get_google_client_id()
    if not client_id:
        raise GoogleAuthError(
            "Google Sign-In is not configured on the server. Please set GOOGLE_CLIENT_ID.",
            status_code=503,
        )

    clean_token = (id_token or "").strip()
    if not clean_token:
        raise GoogleAuthError("Missing Google ID token", status_code=400)

    try:
        with httpx.Client(timeout=GOOGLE_HTTP_TIMEOUT_SECONDS) as client:
            res = client.get(GOOGLE_TOKENINFO_ENDPOINT, params={"id_token": clean_token})
            if res.status_code != 200:
                raise GoogleAuthError("Invalid or expired Google ID token", status_code=401)
            info = res.json()
    except GoogleAuthError:
        raise
    except httpx.HTTPError as exc:
        raise GoogleAuthError(
            "Unable to reach Google authentication servers. Please try again.",
            status_code=503,
        ) from exc

    aud = str(info.get("aud") or "").strip()
    iss = str(info.get("iss") or "").strip()
    if aud != client_id:
        raise GoogleAuthError("Google token audience mismatch", status_code=401)
    if iss not in ("accounts.google.com", "https://accounts.google.com"):
        raise GoogleAuthError("Invalid Google token issuer", status_code=401)

    sub = str(info.get("sub") or "").strip()
    email = str(info.get("email") or "").strip().lower()
    email_verified = _parse_verified_flag(info.get("email_verified"))
    if not sub or not email:
        raise GoogleAuthError("Google token is missing required identity claims", status_code=400)
    if not email_verified:
        raise GoogleAuthError("Your Google email address must be verified before signing in", status_code=400)

    full_name = str(info.get("name") or "").strip() or None
    avatar_url = str(info.get("picture") or "").strip() or None
    return GoogleUserProfile(
        sub=sub,
        email=email,
        email_verified=True,
        full_name=full_name[:100] if full_name else None,
        avatar_url=avatar_url[:512] if avatar_url else None,
    )
