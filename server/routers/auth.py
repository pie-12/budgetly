import uuid
from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from server.db.session import get_db
from server.models.user import User
from server.models.wallet import Wallet
from server.models.category import Category
from server.core.security import (
    PASSWORD_RESET_EXPIRE_MINUTES,
    create_access_token,
    create_password_reset_token,
    decode_password_reset_token,
    hash_password,
    password_fingerprint,
    verify_password,
)
from server.core.deps import get_current_user
from server.services.email import send_password_reset_email
from server.services.preferences import apply_preferences, read_preferences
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
)
from server.schemas.common import APIResponse

router = APIRouter(prefix="/auth", tags=["Authentication"])

# Default starter data created for every newly registered account.
DEFAULT_CATEGORIES = [
    {"name": "Food & Dining", "type": "EXPENSE", "icon": "🍲", "color": "bg-amber-500"},
    {"name": "Transportation", "type": "EXPENSE", "icon": "🚗", "color": "bg-blue-500"},
    {"name": "Shopping", "type": "EXPENSE", "icon": "🛍️", "color": "bg-purple-500"},
    {"name": "Utilities", "type": "EXPENSE", "icon": "⚡", "color": "bg-teal-500"},
    {"name": "Entertainment", "type": "EXPENSE", "icon": "🎬", "color": "bg-rose-500"},
    {"name": "Salary & Income", "type": "INCOME", "icon": "💵", "color": "bg-emerald-500"},
]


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
        full_name=req.full_name.strip() if req.full_name else email_clean.split("@")[0]
    )
    db.add(new_user)
    db.flush()

    # Seed a starter catalog so the dashboard is usable right after sign-up.
    for cat in DEFAULT_CATEGORIES:
        db.add(Category(
            id=uuid.uuid4(),
            user_id=new_user.id,
            name=cat["name"],
            type=cat["type"],
            icon=cat["icon"],
            color=cat["color"],
            is_default=True
        ))

    db.add(Wallet(
        id=uuid.uuid4(),
        user_id=new_user.id,
        name="Cash Wallet",
        balance=Decimal("0"),
        currency="VND"
    ))

    db.commit()
    db.refresh(new_user)

    token = create_access_token(data={"sub": str(new_user.id), "email": new_user.email})

    user_resp = UserResponse(
        id=str(new_user.id),
        email=new_user.email,
        full_name=new_user.full_name,
        role=getattr(new_user, "role", "user") or "user",
        created_at=new_user.created_at
    )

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
    """Verify credentials and return a JWT session token."""
    email_clean = str(req.email).lower().strip()

    user = db.query(User).filter(User.email == email_clean).first()
    if not user or not verify_password(req.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password. Please try again."
        )

    # A disabled account must not receive a fresh token even with valid credentials.
    if not getattr(user, "is_active", True):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been disabled by an administrator",
        )

    token = create_access_token(data={"sub": str(user.id), "email": user.email})

    user_resp = UserResponse(
        id=str(user.id),
        email=user.email,
        full_name=user.full_name,
        role=getattr(user, "role", "user") or "user",
        created_at=user.created_at
    )

    return APIResponse(
        data=AuthTokenResponse(
            access_token=token,
            token_type="bearer",
            user=user_resp
        ),
        message="Signed in successfully."
    )


@router.get("/me", response_model=APIResponse[UserResponse])
def get_me(current_user: User = Depends(get_current_user)):
    """Return the profile of the currently authenticated user."""
    return APIResponse(
        data=UserResponse(
            id=str(current_user.id),
            email=current_user.email,
            full_name=current_user.full_name,
            role=getattr(current_user, "role", "user") or "user",
            created_at=current_user.created_at
        ),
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
        data=UserResponse(
            id=str(current_user.id),
            email=current_user.email,
            full_name=current_user.full_name,
            role=getattr(current_user, "role", "user") or "user",
            created_at=current_user.created_at
        ),
        message="Profile updated successfully."
    )


@router.post("/change-password", response_model=APIResponse[dict])
def change_password(
    req: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Securely verify current password and update to new password in PostgreSQL."""
    # 1. Verify current password
    if not verify_password(req.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The current password is incorrect. Please try again."
        )

    # 2. Check that new password is not identical to current
    if req.new_password == req.current_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The new password must be different from the current one."
        )

    # 3. Hash and persist in PostgreSQL
    current_user.password_hash = hash_password(req.new_password)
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
    db.commit()

    return APIResponse(
        data={"user_id": str(user.id)},
        message="Password has been reset successfully. You can now sign in with your new password.",
    )
