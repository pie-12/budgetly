import secrets
import uuid
from decimal import Decimal
from typing import Optional
from fastapi import APIRouter, Body, Depends, HTTPException, Query, status
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from server.db.session import get_db
from server.models.user import User
from server.models.wallet import Wallet
from server.models.category import Category
from server.models.system_setting import SystemSetting
from server.core.security import (
    PASSWORD_RESET_EXPIRE_MINUTES,
    create_2fa_challenge_token,
    create_access_token,
    create_google_oauth_state_token,
    create_password_reset_token,
    decode_2fa_challenge_token,
    decode_access_token,
    decode_google_oauth_state_token,
    decode_password_reset_token,
    hash_password,
    password_fingerprint,
    verify_password,
)
from server.core.deps import ADMIN_EMAILS, get_current_user, security_bearer
from server.services.email import send_password_reset_email
from server.services.google_auth import (
    GoogleAuthError,
    GoogleUserProfile,
    build_google_authorize_url,
    exchange_google_code,
    get_google_client_id,
    is_google_id_token_configured,
    is_google_oauth_configured,
    validate_redirect_uri,
    verify_google_id_token,
)
from server.services.preferences import apply_preferences, read_preferences
from server.services.rbac import is_admin_role
from server.services.system_settings import DEFAULT_SETTINGS, parse_bool
from server.services.totp import build_otpauth_uri, generate_totp_secret, verify_totp_code
from server.schemas.auth import (
    RegisterRequest,
    LoginRequest,
    AuthTokenResponse,
    UserResponse,
    ChangePasswordRequest,
    UpdateProfileRequest,
    UserPreferences,
    UpdateUserPreferencesRequest,
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    ResetPasswordRequest,
    TwoFactorSetupRequest,
    TwoFactorSetupResponse,
    TwoFactorVerifyRequest,
    TwoFactorVerifyResponse,
    TwoFactorDisableRequest,
    TwoFactorStatusResponse,
    GoogleAuthConfigResponse,
    GoogleAuthUrlResponse,
    GoogleCallbackRequest,
    GoogleIdTokenRequest,
)
from server.schemas.common import APIResponse

router = APIRouter(prefix="/auth", tags=["Authentication"])

# Default starter data created for every newly registered account.
DEFAULT_CATEGORIES = [
    {"name": "Ăn uống & Nhà hàng", "type": "EXPENSE", "icon": "🍲", "color": "bg-amber-500"},
    {"name": "Di chuyển", "type": "EXPENSE", "icon": "🚗", "color": "bg-blue-500"},
    {"name": "Mua sắm", "type": "EXPENSE", "icon": "🛍️", "color": "bg-purple-500"},
    {"name": "Hóa đơn & Tiện ích", "type": "EXPENSE", "icon": "⚡", "color": "bg-teal-500"},
    {"name": "Giải trí", "type": "EXPENSE", "icon": "🎬", "color": "bg-rose-500"},
    {"name": "Lương & Thu nhập", "type": "INCOME", "icon": "💵", "color": "bg-emerald-500"},
]


def _user_has_password(user: User) -> bool:
    stored = getattr(user, "password_hash", "") or ""
    return bool(stored) and not stored.startswith("!oauth!")


def _build_user_response(user: User) -> UserResponse:
    return UserResponse(
        id=str(user.id),
        email=user.email,
        full_name=user.full_name,
        role=getattr(user, "role", "user") or "user",
        totp_enabled=bool(getattr(user, "totp_enabled", False)),
        auth_provider=getattr(user, "auth_provider", "local") or "local",
        avatar_url=getattr(user, "avatar_url", None),
        has_password=_user_has_password(user),
        google_linked=bool(getattr(user, "google_id", None)),
        created_at=user.created_at,
    )


def _seed_starter_user_data(db: Session, user: User) -> None:
    """Seed starter categories and a cash wallet for newly provisioned accounts."""
    for cat in DEFAULT_CATEGORIES:
        db.add(Category(
            id=uuid.uuid4(),
            user_id=user.id,
            name=cat["name"],
            type=cat["type"],
            icon=cat["icon"],
            color=cat["color"],
            is_default=True,
        ))

    db.add(Wallet(
        id=uuid.uuid4(),
        user_id=user.id,
        name="Ví tiền mặt",
        balance=Decimal("0"),
        currency="VND",
    ))


def _finalize_login_response(
    db: Session,
    user: User,
    *,
    otp_code: Optional[str] = None,
    success_message: str = "Signed in successfully.",
) -> APIResponse[AuthTokenResponse]:
    """Enforce active status + 2FA rules and return an authenticated session or challenge."""
    if not getattr(user, "is_active", True):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been disabled by an administrator",
        )

    user_resp = _build_user_response(user)
    admin_policy_required = _is_two_factor_required_globally(db) and _is_admin_account(user)
    requires_2fa = bool(getattr(user, "totp_enabled", False)) or admin_policy_required

    if requires_2fa:
        is_enrolled = bool(getattr(user, "totp_enabled", False) and getattr(user, "totp_secret", None))
        if otp_code is not None:
            if not is_enrolled or not verify_totp_code(user.totp_secret, otp_code):
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid or expired two-factor authentication code",
                )
        else:
            challenge = create_2fa_challenge_token(user_id=str(user.id), email=user.email)
            return APIResponse(
                data=AuthTokenResponse(
                    access_token=None,
                    token_type="bearer",
                    user=user_resp,
                    requires_2fa=True,
                    two_factor_setup_required=not is_enrolled,
                    challenge_token=challenge,
                ),
                message=(
                    "Two-factor authentication enrollment required."
                    if not is_enrolled
                    else "Two-factor authentication code required."
                ),
            )

    token = create_access_token(data={"sub": str(user.id), "email": user.email})
    return APIResponse(
        data=AuthTokenResponse(
            access_token=token,
            token_type="bearer",
            user=user_resp,
            requires_2fa=False,
        ),
        message=success_message,
    )


def _find_or_provision_google_user(db: Session, profile: GoogleUserProfile) -> User:
    """Resolve an existing user by google_id/email or provision a new Google account."""
    user = db.query(User).filter(User.google_id == profile.sub).first()
    if user is None:
        user = db.query(User).filter(User.email == profile.email).first()

    if user is not None:
        # Block disabled accounts before mutating profile linkage.
        if not getattr(user, "is_active", True):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This account has been disabled by an administrator",
            )

        changed = False
        if getattr(user, "google_id", None) != profile.sub:
            user.google_id = profile.sub
            changed = True
        if profile.full_name and not (user.full_name or "").strip():
            user.full_name = profile.full_name
            changed = True
        if profile.avatar_url and getattr(user, "avatar_url", None) != profile.avatar_url:
            user.avatar_url = profile.avatar_url
            changed = True
        current_provider = getattr(user, "auth_provider", "local") or "local"
        if current_provider == "local":
            user.auth_provider = "both"
            changed = True
        if changed:
            db.add(user)
            db.commit()
            db.refresh(user)
        return user

    new_user = User(
        id=uuid.uuid4(),
        email=profile.email,
        # Sentinel hash prevents password login while preserving non-null constraint.
        password_hash=f"!oauth!{secrets.token_urlsafe(32)}",
        full_name=profile.full_name or profile.email.split("@")[0],
        auth_provider="google",
        google_id=profile.sub,
        avatar_url=profile.avatar_url,
    )
    db.add(new_user)
    db.flush()
    _seed_starter_user_data(db, new_user)
    db.commit()
    db.refresh(new_user)
    return new_user


def _is_two_factor_required_globally(db: Session) -> bool:
    row = db.query(SystemSetting).filter(SystemSetting.key == "two_factor_required").first()
    return parse_bool(row.value if row else DEFAULT_SETTINGS["two_factor_required"])


def _is_admin_account(user: User) -> bool:
    return is_admin_role(getattr(user, "role", None)) or (
        bool(user.email) and user.email.lower().strip() in ADMIN_EMAILS
    )


def _resolve_2fa_actor(
    db: Session,
    credentials: Optional[HTTPAuthorizationCredentials],
    body_challenge_token: Optional[str],
) -> tuple[User, bool]:
    """Authenticate either an active user Bearer token or a short-lived 2FA challenge token."""
    raw_challenge = (body_challenge_token or "").strip()
    if raw_challenge:
        payload = decode_2fa_challenge_token(raw_challenge)
        is_challenge = True
    elif credentials and credentials.credentials:
        raw = credentials.credentials
        payload = decode_2fa_challenge_token(raw)
        if payload:
            is_challenge = True
        else:
            decoded = decode_access_token(raw)
            payload = decoded if decoded and decoded.get("purpose") in (None, "access") else None
            is_challenge = False
    else:
        payload = None
        is_challenge = False

    if not payload or not payload.get("sub"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication or 2FA challenge token required",
        )

    try:
        user_uuid = uuid.UUID(str(payload["sub"]))
    except ValueError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token subject")

    user = db.query(User).filter(User.id == user_uuid).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User no longer exists")
    if not getattr(user, "is_active", True):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been disabled by an administrator",
        )
    return user, is_challenge


@router.post("/register", response_model=APIResponse[AuthTokenResponse])
def register(req: RegisterRequest, db: Session = Depends(get_db)):
    """Register a new user account and return a ready-to-use session token."""
    email_clean = str(req.email).lower().strip()

    existing_user = db.query(User).filter(User.email == email_clean).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This email address is already in use. Try another one or sign in."
        )

    new_user = User(
        id=uuid.uuid4(),
        email=email_clean,
        password_hash=hash_password(req.password),
        full_name=req.full_name.strip() if req.full_name else email_clean.split("@")[0],
        auth_provider="local",
    )
    db.add(new_user)
    db.flush()

    # Seed a starter catalog so the dashboard is usable right after sign-up.
    _seed_starter_user_data(db, new_user)

    db.commit()
    db.refresh(new_user)

    token = create_access_token(data={"sub": str(new_user.id), "email": new_user.email})

    user_resp = _build_user_response(new_user)

    return APIResponse(
        data=AuthTokenResponse(
            access_token=token,
            token_type="bearer",
            user=user_resp
        ),
        message="Account created successfully. Welcome to Budgetly!"
    )


@router.post("/login", response_model=APIResponse[AuthTokenResponse])
def login(req: LoginRequest, db: Session = Depends(get_db)):
    """Verify credentials and return a JWT session token, or a 2FA challenge when required."""
    email_clean = str(req.email).lower().strip()

    user = db.query(User).filter(User.email == email_clean).first()
    if not user or not verify_password(req.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password. Please try again."
        )

    return _finalize_login_response(
        db,
        user,
        otp_code=req.otp_code,
        success_message="Signed in successfully.",
    )


@router.get("/google/config", response_model=APIResponse[GoogleAuthConfigResponse])
def get_google_auth_config():
    """Return public Google Sign-In availability flags without exposing secrets."""
    client_id = get_google_client_id()
    return APIResponse(
        data=GoogleAuthConfigResponse(
            enabled=is_google_oauth_configured(),
            id_token_enabled=is_google_id_token_configured(),
            client_id=client_id or None,
        ),
        message="Google Sign-In configuration retrieved",
    )


@router.get("/google/url", response_model=APIResponse[GoogleAuthUrlResponse])
def get_google_auth_url(
    redirect_uri: str = Query(..., min_length=1, description="Frontend OAuth callback URL"),
):
    """Build a CSRF-protected Google OAuth 2.0 consent URL."""
    try:
        validated_uri = validate_redirect_uri(redirect_uri)
        state = create_google_oauth_state_token(
            redirect_uri=validated_uri,
            nonce=secrets.token_urlsafe(16),
        )
        auth_url = build_google_authorize_url(
            redirect_uri=validated_uri,
            state=state,
        )
    except GoogleAuthError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    return APIResponse(
        data=GoogleAuthUrlResponse(auth_url=auth_url, state=state),
        message="Google OAuth URL generated successfully",
    )


@router.post("/google/callback", response_model=APIResponse[AuthTokenResponse])
def google_oauth_callback(
    req: GoogleCallbackRequest,
    db: Session = Depends(get_db),
):
    """Verify OAuth state, exchange Google authorization code, and issue Budgetly JWT."""
    state_payload = decode_google_oauth_state_token(req.state)
    if not state_payload:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired Google login state. Please try again.",
        )

    try:
        validated_uri = validate_redirect_uri(req.redirect_uri)
    except GoogleAuthError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    if state_payload.get("redirect_uri") != validated_uri:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Google login redirect URI mismatch. Please try again.",
        )

    try:
        profile = exchange_google_code(code=req.code, redirect_uri=validated_uri)
    except GoogleAuthError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    user = _find_or_provision_google_user(db, profile)
    return _finalize_login_response(
        db,
        user,
        success_message="Signed in with Google successfully.",
    )


@router.post("/google", response_model=APIResponse[AuthTokenResponse])
def google_id_token_login(
    req: GoogleIdTokenRequest,
    db: Session = Depends(get_db),
):
    """Verify a Google Identity Services ID token and sign in or create the user."""
    try:
        profile = verify_google_id_token(req.id_token)
    except GoogleAuthError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    user = _find_or_provision_google_user(db, profile)
    return _finalize_login_response(
        db,
        user,
        success_message="Signed in with Google successfully.",
    )


@router.get("/me", response_model=APIResponse[UserResponse])
def get_me(current_user: User = Depends(get_current_user)):
    """Return the profile of the currently authenticated user."""
    return APIResponse(
        data=_build_user_response(current_user),
        message="Current user profile retrieved successfully"
    )


@router.put("/profile", response_model=APIResponse[UserResponse])
def update_profile(
    req: UpdateProfileRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update profile details (such as full name) in PostgreSQL."""
    clean_name = req.full_name.strip()
    if not clean_name:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Full name cannot be empty"
        )

    current_user.full_name = clean_name
    db.commit()
    db.refresh(current_user)

    return APIResponse(
        data=_build_user_response(current_user),
        message="Profile updated successfully."
    )


@router.post("/change-password", response_model=APIResponse[dict])
def change_password(
    req: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Securely verify current password (if any) and update to new password in PostgreSQL."""
    has_existing_password = _user_has_password(current_user)

    if has_existing_password:
        if not req.current_password or not verify_password(req.current_password, current_user.password_hash):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="The current password is incorrect. Please try again."
            )

        if req.new_password == req.current_password:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="The new password must be different from the current one."
            )

    current_user.password_hash = hash_password(req.new_password)
    if getattr(current_user, "auth_provider", "local") == "google":
        current_user.auth_provider = "both"
    db.commit()

    return APIResponse(
        data={"user_id": str(current_user.id)},
        message="Password changed successfully. Your new password is now active."
    )


@router.get("/preferences", response_model=APIResponse[UserPreferences])
def get_preferences(current_user: User = Depends(get_current_user)):
    """Return the AI/notification preferences stored for the signed-in user."""
    return APIResponse(
        data=UserPreferences(**read_preferences(current_user)),
        message="User preferences retrieved successfully"
    )


@router.put("/preferences", response_model=APIResponse[UserPreferences])
def update_preferences(
    payload: UpdateUserPreferencesRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Persist one or more toggles; omitted fields keep their stored value."""
    changed = apply_preferences(current_user, payload.model_dump(exclude_none=True))

    if changed:
        db.add(current_user)
        db.commit()
        db.refresh(current_user)

    return APIResponse(
        data=UserPreferences(**read_preferences(current_user)),
        message=(
            f"Preferences updated: {', '.join(changed)}"
            if changed
            else "Preferences unchanged"
        )
    )


@router.post("/forgot-password", response_model=APIResponse[ForgotPasswordResponse])
def forgot_password(
    req: ForgotPasswordRequest,
    db: Session = Depends(get_db),
):
    """Issue a time-limited password reset token and deliver it via dynamic SMTP.

    Always responds with a generic message so callers cannot enumerate valid accounts.
    """
    email_clean = str(req.email).lower().strip()
    user = db.query(User).filter(User.email == email_clean).first()

    email_sent = False
    delivery_mode = "skipped"

    if user and getattr(user, "is_active", True):
        reset_token = create_password_reset_token(
            user_id=str(user.id),
            email=user.email,
            password_hash=user.password_hash,
        )
        result = send_password_reset_email(
            to_email=user.email,
            full_name=user.full_name,
            reset_token=reset_token,
            expires_minutes=PASSWORD_RESET_EXPIRE_MINUTES,
            db=db,
        )
        email_sent = result.sent
        delivery_mode = result.mode

    return APIResponse(
        data=ForgotPasswordResponse(
            email_sent=email_sent,
            delivery_mode=delivery_mode,
            expires_in_minutes=PASSWORD_RESET_EXPIRE_MINUTES,
        ),
        message="If an account with that email exists, password reset instructions have been sent.",
    )


@router.post("/reset-password", response_model=APIResponse[dict])
def reset_password(
    req: ResetPasswordRequest,
    db: Session = Depends(get_db),
):
    """Validate a time-limited single-use reset token and update the user's password."""
    payload = decode_password_reset_token(req.token)
    if not payload or not payload.get("sub"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired password reset token",
        )

    try:
        user_uuid = uuid.UUID(str(payload["sub"]))
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired password reset token",
        )

    user = db.query(User).filter(User.id == user_uuid).first()
    if not user or not getattr(user, "is_active", True):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired password reset token",
        )

    token_email = str(payload.get("email") or "").lower().strip()
    if token_email != user.email.lower().strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired password reset token",
        )

    # Single-use guard: once password_hash changes, any previously issued token is void.
    if payload.get("pwd_fp") != password_fingerprint(user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This password reset link has already been used or is no longer valid",
        )

    user.password_hash = hash_password(req.new_password)
    if getattr(user, "auth_provider", "local") == "google":
        user.auth_provider = "both"
    db.commit()

    return APIResponse(
        data={"user_id": str(user.id)},
        message="Password has been reset successfully. You can now sign in with your new password.",
    )


@router.get("/2fa/status", response_model=APIResponse[TwoFactorStatusResponse])
def get_two_factor_status(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return whether 2FA is active for the user and enforced globally for Admins."""
    return APIResponse(
        data=TwoFactorStatusResponse(
            totp_enabled=bool(getattr(current_user, "totp_enabled", False)),
            two_factor_required=_is_two_factor_required_globally(db),
        ),
        message="Two-factor authentication status retrieved",
    )


@router.post("/2fa/setup", response_model=APIResponse[TwoFactorSetupResponse])
def setup_two_factor(
    req: Optional[TwoFactorSetupRequest] = Body(default=None),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_bearer),
    db: Session = Depends(get_db),
):
    """Generate and persist a pending TOTP secret; activation happens on `/auth/2fa/verify`."""
    user, _ = _resolve_2fa_actor(
        db=db,
        credentials=credentials,
        body_challenge_token=req.challenge_token if req else None,
    )

    if getattr(user, "totp_enabled", False):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Two-factor authentication is already enabled on this account.",
        )

    secret = generate_totp_secret()
    user.totp_secret = secret
    user.totp_enabled = False
    db.add(user)
    db.commit()
    db.refresh(user)

    return APIResponse(
        data=TwoFactorSetupResponse(
            secret=secret,
            otpauth_uri=build_otpauth_uri(secret, user.email),
            totp_enabled=False,
        ),
        message="TOTP secret generated. Verify a 6-digit code to enable 2FA.",
    )


@router.post("/2fa/verify", response_model=APIResponse[TwoFactorVerifyResponse])
def verify_two_factor(
    req: TwoFactorVerifyRequest,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_bearer),
    db: Session = Depends(get_db),
):
    """Verify a 6-digit TOTP code to activate 2FA and/or issue a full-privilege JWT."""
    user, _ = _resolve_2fa_actor(
        db=db,
        credentials=credentials,
        body_challenge_token=req.challenge_token,
    )

    secret = getattr(user, "totp_secret", None)
    if not secret:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Two-factor authentication has not been set up yet.",
        )

    if not verify_totp_code(secret, req.code):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired two-factor authentication code.",
        )

    if not getattr(user, "totp_enabled", False):
        user.totp_enabled = True
        db.add(user)
        db.commit()
        db.refresh(user)

    token = create_access_token(data={"sub": str(user.id), "email": user.email})
    return APIResponse(
        data=TwoFactorVerifyResponse(
            totp_enabled=True,
            access_token=token,
            token_type="bearer",
            user=_build_user_response(user),
        ),
        message="Two-factor authentication verified successfully.",
    )


@router.post("/2fa/disable", response_model=APIResponse[dict])
def disable_two_factor(
    req: TwoFactorDisableRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Disable 2FA after confirming the current OTP code, unless mandatory for Admins."""
    if _is_two_factor_required_globally(db) and _is_admin_account(current_user):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Administrators cannot disable 2FA while global two_factor_required policy is active.",
        )

    if not getattr(current_user, "totp_enabled", False):
        return APIResponse(
            data={"totp_enabled": False},
            message="Two-factor authentication is already disabled.",
        )

    if not verify_totp_code(current_user.totp_secret, req.code):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired two-factor authentication code.",
        )

    current_user.totp_enabled = False
    current_user.totp_secret = None
    db.add(current_user)
    db.commit()

    return APIResponse(
        data={"totp_enabled": False},
        message="Two-factor authentication has been disabled.",
    )
