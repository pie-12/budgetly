from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel


class AdminOverviewResponse(BaseModel):
    users_total: int
    users_active: int
    transactions_total: int
    transactions_flagged: int
    ocr_transactions: int
    insights_total: int
    database_dialect: str
    generated_at: datetime


class AdminTransactionItem(BaseModel):
    id: str
    user_email: Optional[str] = None
    wallet_name: Optional[str] = None
    category_name: Optional[str] = None
    amount: str
    type: str
    transaction_date: datetime
    input_method: str
    is_flagged: bool
    flag_reason: Optional[str] = None


class FlagTransactionRequest(BaseModel):
    is_flagged: bool
    flag_reason: Optional[str] = None


class UpdateUserStatusRequest(BaseModel):
    is_active: bool


class UpdateUserRoleRequest(BaseModel):
    role: str


class RoleMatrixResponse(BaseModel):
    roles: List[str]
    permissions: List[str]
    matrix: Dict[str, Dict[str, bool]]


class UpdateRoleMatrixRequest(BaseModel):
    matrix: Dict[str, Dict[str, bool]]


class AdminNotificationItem(BaseModel):
    id: str
    title: str
    message: str
    audience: str
    created_at: datetime


class CreateNotificationRequest(BaseModel):
    title: str
    message: str
    audience: str = "ALL"


class AuditLogItem(BaseModel):
    id: str
    user_id: Optional[str] = None
    action: str
    path: str
    status_code: int
    client_ip: Optional[str] = None
    created_at: datetime


class SystemSettingsResponse(BaseModel):
    settings: Dict[str, str]


class UpdateSettingsRequest(BaseModel):
    # Values are normalised to strings by server/services/system_settings, so a
    # boolean toggle may arrive as JSON true instead of "true".
    settings: Dict[str, Any]


class AdminCategoryItem(BaseModel):
    id: str
    name: str
    type: str
    icon: Optional[str] = None
    color: Optional[str] = None
    is_default: bool = True
    usage_count: int = 0
    users_count: int = 0
    created_at: datetime


class AdminCategoryCreateRequest(BaseModel):
    name: str
    type: str = "EXPENSE"
    icon: Optional[str] = "🏷️"
    color: Optional[str] = "bg-emerald-500"


class AdminCategoryUpdateRequest(BaseModel):
    name: Optional[str] = None
    type: Optional[str] = None
    icon: Optional[str] = None
    color: Optional[str] = None
