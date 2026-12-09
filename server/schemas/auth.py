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
    created_at: datetime

    class Config:
        from_attributes = True

class AuthTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1, description="Current password")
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
