import re
from typing import Optional
from datetime import datetime
from pydantic import BaseModel, Field, field_validator

EMAIL_REGEX = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"

class RegisterRequest(BaseModel):
    email: str = Field(..., description="A valid email address")
    password: str = Field(..., min_length=6, description="Password, at least 6 characters")
    full_name: Optional[str] = Field(None, max_length=100)

    @field_validator("email")
    @classmethod
    def validate_email_format(cls, v: str) -> str:
        clean = v.strip().lower()
        if not re.match(EMAIL_REGEX, clean):
            raise ValueError("Invalid email address format")
        return clean

class LoginRequest(BaseModel):
    email: str = Field(..., description="Email address")
    password: str = Field(..., description="Password")
    otp_code: Optional[str] = Field(None, max_length=12, description="Optional 6-digit 2FA OTP code")

    @field_validator("email")
    @classmethod
    def validate_email_format(cls, v: str) -> str:
        clean = v.strip().lower()
        if not re.match(EMAIL_REGEX, clean):
            raise ValueError("Invalid email address format")
        return clean

class UserResponse(BaseModel):
    id: str
    email: str
    full_name: Optional[str] = None
    role: str = "user"
    totp_enabled: bool = False
    auth_provider: str = "local"
    avatar_url: Optional[str] = None
    has_password: bool = True
    google_linked: bool = False
    created_at: datetime

    class Config:
        from_attributes = True

class AuthTokenResponse(BaseModel):
    access_token: Optional[str] = None
    token_type: str = "bearer"
    user: UserResponse
    requires_2fa: bool = False
    two_factor_setup_required: bool = False
    challenge_token: Optional[str] = None

class ChangePasswordRequest(BaseModel):
    current_password: Optional[str] = Field(None, description="Current password (optional if setting initial password for OAuth account)")
    new_password: str = Field(..., min_length=6, description="New password, at least 6 characters")

class UpdateProfileRequest(BaseModel):
    full_name: str = Field(..., min_length=1, max_length=100, description="Full name")

class UserPreferences(BaseModel):
    nlp_enabled: bool
    alerts_enabled: bool
    ocr_auto_tag: bool

class UpdateUserPreferencesRequest(BaseModel):
    """Partial update: omitted fields keep their stored value."""

    nlp_enabled: Optional[bool] = None
    alerts_enabled: Optional[bool] = None
    ocr_auto_tag: Optional[bool] = None

    model_config = {"extra": "forbid"}


class ForgotPasswordRequest(BaseModel):
    email: str = Field(..., description="Registered email address")

    @field_validator("email")
    @classmethod
    def validate_email_format(cls, v: str) -> str:
        clean = v.strip().lower()
        if not re.match(EMAIL_REGEX, clean):
            raise ValueError("Invalid email address format")
        return clean


class ForgotPasswordResponse(BaseModel):
    email_sent: bool
    delivery_mode: str
    expires_in_minutes: int


class ResetPasswordRequest(BaseModel):
    token: str = Field(..., min_length=1, description="Password reset token from email")
    new_password: str = Field(..., min_length=6, description="New password, at least 6 characters")

    @field_validator("token")
    @classmethod
    def validate_token_non_empty(cls, v: str) -> str:
        clean = v.strip()
        if not clean:
            raise ValueError("Reset token cannot be empty")
        return clean


class TwoFactorSetupRequest(BaseModel):
    challenge_token: Optional[str] = None


class TwoFactorSetupResponse(BaseModel):
    secret: str
    otpauth_uri: str
    totp_enabled: bool = False


class TwoFactorVerifyRequest(BaseModel):
    code: str = Field(..., min_length=6, max_length=12, description="6-digit TOTP code")
    challenge_token: Optional[str] = None


class TwoFactorVerifyResponse(BaseModel):
    totp_enabled: bool
    access_token: Optional[str] = None
    token_type: str = "bearer"
    user: Optional[UserResponse] = None


class TwoFactorDisableRequest(BaseModel):
    code: str = Field(..., min_length=6, max_length=12, description="Current 6-digit TOTP code")


class TwoFactorStatusResponse(BaseModel):
    totp_enabled: bool
    two_factor_required: bool


class GoogleAuthConfigResponse(BaseModel):
    enabled: bool
    id_token_enabled: bool = False
    client_id: Optional[str] = None


class GoogleAuthUrlResponse(BaseModel):
    auth_url: str
    state: str


class GoogleCallbackRequest(BaseModel):
    code: str = Field(..., min_length=1, description="Google OAuth authorization code")
    state: str = Field(..., min_length=1, description="Signed OAuth state token")
    redirect_uri: str = Field(..., min_length=1, description="Frontend redirect URI used in authorization request")


class GoogleIdTokenRequest(BaseModel):
    id_token: str = Field(..., min_length=1, description="Google Identity Services ID token")
