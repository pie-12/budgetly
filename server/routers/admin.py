import uuid
from datetime import datetime
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from server.db.session import DB_DIALECT, get_db
from server.models.ai_insight import AIInsightsLog
from server.models.audit_log import AuditLog
from server.models.category import Category
from server.models.notification import Notification
from server.models.role_permission import RolePermission
from server.models.system_setting import SystemSetting
from server.models.transaction import Transaction
from server.models.user import User
from server.models.wallet import Wallet
from server.core.deps import get_current_admin_user
from server.services import csv_export, notifications as notification_rules
from server.services.ledger import normalize_pagination, pagination_meta
from server.services.rbac import (
    DEFAULT_MATRIX,
    PERMISSIONS,
    ROLES,
    default_matrix,
    ensure_admin_remains,
    normalize_role,
)
from server.services.system_settings import (
    DEFAULT_SETTINGS,
    merge_defaults,
    validate_settings_payload,
)
from server.schemas.admin import (
    AdminNotificationItem,
    AdminOverviewResponse,
    AdminTransactionItem,
    AuditLogItem,
    CreateNotificationRequest,
    FlagTransactionRequest,
    RoleMatrixResponse,
    SystemSettingsResponse,
    UpdateRoleMatrixRequest,
    UpdateSettingsRequest,
    UpdateUserRoleRequest,
    UpdateUserStatusRequest,
)
from server.schemas.common import APIResponse

router = APIRouter(prefix="/admin", tags=["Admin"])


def count_active_admins(db: Session, exclude_id: uuid.UUID | None = None) -> int:
    query = db.query(func.count(User.id)).filter(
        User.role == "admin",
        User.is_active.is_(True),
    )
    if exclude_id is not None:
        query = query.filter(User.id != exclude_id)
    return int(query.scalar() or 0)


@router.get("/overview", response_model=APIResponse[AdminOverviewResponse])
def get_overview(
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin_user),
):
    """Real counters for the admin dashboard (it used to be hardcoded)."""
    users_total = db.query(func.count(User.id)).scalar() or 0
    users_active = db.query(func.count(User.id)).filter(User.is_active.is_(True)).scalar() or 0
    transactions_total = db.query(func.count(Transaction.id)).scalar() or 0
    transactions_flagged = db.query(func.count(Transaction.id)).filter(
        Transaction.is_flagged.is_(True)
    ).scalar() or 0
    ocr_transactions = db.query(func.count(Transaction.id)).filter(
        Transaction.input_method == "OCR"
    ).scalar() or 0
    insights_total = db.query(func.count(AIInsightsLog.id)).scalar() or 0

    return APIResponse(
        data=AdminOverviewResponse(
            users_total=int(users_total),
            users_active=int(users_active),
            transactions_total=int(transactions_total),
            transactions_flagged=int(transactions_flagged),
            ocr_transactions=int(ocr_transactions),
            insights_total=int(insights_total),
            database_dialect=DB_DIALECT,
            generated_at=datetime.utcnow(),
        ),
        message="Admin overview generated successfully",
    )


def _admin_transaction_query(db: Session, user_email: Optional[str], flagged: Optional[bool], q: Optional[str]):
    query = db.query(
        Transaction,
        User.email,
        Wallet.name,
        Category.name,
    ).join(
        Wallet, Transaction.wallet_id == Wallet.id
    ).join(
        User, Wallet.user_id == User.id
    ).outerjoin(
        Category, Transaction.category_id == Category.id
    )

    if user_email:
        query = query.filter(User.email.ilike(f"%{user_email.strip()}%"))
    if flagged is not None:
        query = query.filter(Transaction.is_flagged.is_(flagged))
    if q and q.strip():
        query = query.filter(Transaction.description.ilike(f"%{q.strip()}%"))
    return query


def _map_admin_transaction(row) -> AdminTransactionItem:
    transaction, email, wallet_name, category_name = row
    return AdminTransactionItem(
        id=str(transaction.id),
        user_email=email,
        wallet_name=wallet_name,
        category_name=category_name,
        amount=str(transaction.amount),
        type=transaction.transaction_type,
        transaction_date=transaction.transaction_date,
        input_method=transaction.input_method,
        is_flagged=bool(transaction.is_flagged),
        flag_reason=transaction.flag_reason,
    )


@router.get("/transactions", response_model=APIResponse[List[AdminTransactionItem]])
def list_admin_transactions(
    user_email: Optional[str] = Query(None),
    flagged: Optional[bool] = Query(None),
    q: Optional[str] = Query(None, max_length=100),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin_user),
):
    query = _admin_transaction_query(db, user_email, flagged, q)
    total = query.count()
    safe_page, safe_size = normalize_pagination(page, page_size)

    rows = query.order_by(
        Transaction.transaction_date.desc(),
        Transaction.created_at.desc(),
    ).offset((safe_page - 1) * safe_size).limit(safe_size).all()

    return APIResponse(
        data=[_map_admin_transaction(row) for row in rows],
        message=f"Retrieved {len(rows)} of {total} transactions",
        meta=pagination_meta(total, safe_page, safe_size),
    )


@router.get("/transactions/export")
def export_admin_transactions(
    user_email: Optional[str] = Query(None),
    flagged: Optional[bool] = Query(None),
    q: Optional[str] = Query(None, max_length=100),
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin_user),
):
    """Stream every matching transaction as CSV for spreadsheet review."""
    rows = _admin_transaction_query(db, user_email, flagged, q).order_by(
        Transaction.transaction_date.desc()
    ).all()

    csv_text = csv_export.transactions_to_csv([
        {
            "id": str(transaction.id),
            "date": transaction.transaction_date,
            "user": email,
            "wallet": wallet_name,
            "category": category_name,
            "type": transaction.transaction_type,
            "amount": transaction.amount,
            "input_method": transaction.input_method,
            "flagged": transaction.is_flagged,
            "flag_reason": transaction.flag_reason,
        }
        for transaction, email, wallet_name, category_name in rows
    ])

    return Response(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="budgetly-transactions.csv"'},
    )


@router.patch("/transactions/{transaction_id}/flag", response_model=APIResponse[AdminTransactionItem])
def flag_transaction(
    transaction_id: uuid.UUID,
    payload: FlagTransactionRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin_user),
):
    transaction = db.query(Transaction).filter(Transaction.id == transaction_id).first()
    if not transaction:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transaction not found")

    transaction.is_flagged = payload.is_flagged
    transaction.flag_reason = payload.flag_reason if payload.is_flagged else None
    db.add(transaction)
    db.commit()
    db.refresh(transaction)

    owner_email = db.query(User.email).join(Wallet, Wallet.user_id == User.id).filter(
        Wallet.id == transaction.wallet_id
    ).scalar()
    wallet_name = db.query(Wallet.name).filter(Wallet.id == transaction.wallet_id).scalar()

    return APIResponse(
        data=AdminTransactionItem(
            id=str(transaction.id),
            user_email=owner_email,
            wallet_name=wallet_name,
            category_name=None,
            amount=str(transaction.amount),
            type=transaction.transaction_type,
            transaction_date=transaction.transaction_date,
            input_method=transaction.input_method,
            is_flagged=bool(transaction.is_flagged),
            flag_reason=transaction.flag_reason,
        ),
        message="Transaction flag updated successfully",
    )


@router.patch("/users/{user_id}/status", response_model=APIResponse[dict])
def update_user_status(
    user_id: uuid.UUID,
    payload: UpdateUserStatusRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin_user),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.id == admin.id and not payload.is_active:
        raise HTTPException(status_code=400, detail="You cannot deactivate your own account")

    if not payload.is_active and user.role == "admin":
        try:
            ensure_admin_remains(count_active_admins(db, exclude_id=user.id))
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc))

    user.is_active = payload.is_active
    db.add(user)
    db.commit()

    return APIResponse(
        data={"user_id": str(user.id), "is_active": user.is_active},
        message="User status updated successfully",
    )


@router.patch("/users/{user_id}/role", response_model=APIResponse[dict])
def update_user_role(
    user_id: uuid.UUID,
    payload: UpdateUserRoleRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin_user),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    try:
        role = normalize_role(payload.role)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    if user.id == admin.id and role != "admin":
        raise HTTPException(status_code=400, detail="You cannot remove your own administrator role")

    if user.role == "admin" and role != "admin":
        try:
            ensure_admin_remains(count_active_admins(db, exclude_id=user.id))
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc))

    user.role = role
    db.add(user)
    db.commit()

    return APIResponse(
        data={"user_id": str(user.id), "role": user.role},
        message="User role updated successfully",
    )


@router.get("/roles", response_model=APIResponse[RoleMatrixResponse])
def get_role_matrix(
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin_user),
):
    rows = db.query(RolePermission).all()
    if not rows:
        # First call seeds the defaults so the UI always has a matrix to show.
        for role, permissions in default_matrix().items():
            for permission, allowed in permissions.items():
                db.add(RolePermission(role=role, permission=permission, allowed=allowed))
        db.commit()
        rows = db.query(RolePermission).all()

    matrix: dict[str, dict[str, bool]] = {role: {} for role in ROLES}
    for row in rows:
        matrix.setdefault(row.role, {})[row.permission] = bool(row.allowed)

    return APIResponse(
        data=RoleMatrixResponse(roles=list(ROLES), permissions=list(PERMISSIONS), matrix=matrix),
        message="Role matrix retrieved successfully",
    )


@router.put("/roles", response_model=APIResponse[RoleMatrixResponse])
def update_role_matrix(
    payload: UpdateRoleMatrixRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin_user),
):
    unknown_roles = [role for role in payload.matrix if role not in ROLES]
    unknown_permissions = [
        permission
        for permissions in payload.matrix.values()
        for permission in permissions
        if permission not in PERMISSIONS
    ]
    if unknown_roles or unknown_permissions:
        raise HTTPException(
            status_code=400,
            detail=f"Unknown role(s) {unknown_roles} or permission(s) {unknown_permissions}",
        )

    for role, permissions in payload.matrix.items():
        for permission, allowed in permissions.items():
            row = db.query(RolePermission).filter(
                RolePermission.role == role,
                RolePermission.permission == permission,
            ).first()
            if row:
                row.allowed = bool(allowed)
            else:
                db.add(RolePermission(role=role, permission=permission, allowed=bool(allowed)))

    db.commit()
    return get_role_matrix(db=db, admin=admin)


@router.get("/notifications", response_model=APIResponse[List[AdminNotificationItem]])
def list_admin_notifications(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin_user),
):
    safe_page, safe_size = normalize_pagination(page, page_size)
    total = db.query(func.count(Notification.id)).scalar() or 0
    rows = db.query(Notification).order_by(Notification.created_at.desc()).offset(
        (safe_page - 1) * safe_size
    ).limit(safe_size).all()

    return APIResponse(
        data=[
            AdminNotificationItem(
                id=str(row.id),
                title=row.title,
                message=row.message,
                audience=row.audience,
                created_at=row.created_at,
            )
            for row in rows
        ],
        message=f"Retrieved {len(rows)} of {total} notifications",
        meta=pagination_meta(total, safe_page, safe_size),
    )


@router.post("/notifications", response_model=APIResponse[AdminNotificationItem], status_code=201)
def create_notification(
    payload: CreateNotificationRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin_user),
):
    title = payload.title.strip()
    message = payload.message.strip()
    if not title or not message:
        raise HTTPException(status_code=400, detail="Title and message cannot be empty")

    try:
        audience = notification_rules.normalize_audience(payload.audience)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    notification = Notification(
        id=uuid.uuid4(),
        title=title,
        message=message,
        audience=audience,
        created_by=admin.id,
    )
    db.add(notification)
    db.commit()
    db.refresh(notification)

    return APIResponse(
        data=AdminNotificationItem(
            id=str(notification.id),
            title=notification.title,
            message=notification.message,
            audience=notification.audience,
            created_at=notification.created_at,
        ),
        message="Notification broadcast successfully",
    )


@router.get("/audit-logs", response_model=APIResponse[List[AuditLogItem]])
def list_audit_logs(
    path: Optional[str] = Query(None, max_length=100),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin_user),
):
    query = db.query(AuditLog)
    if path and path.strip():
        query = query.filter(AuditLog.path.ilike(f"%{path.strip()}%"))

    total = query.count()
    safe_page, safe_size = normalize_pagination(page, page_size)
    rows = query.order_by(AuditLog.created_at.desc()).offset(
        (safe_page - 1) * safe_size
    ).limit(safe_size).all()

    return APIResponse(
        data=[
            AuditLogItem(
                id=str(row.id),
                user_id=str(row.user_id) if row.user_id else None,
                action=row.action,
                path=row.path,
                status_code=row.status_code,
                client_ip=row.client_ip,
                created_at=row.created_at,
            )
            for row in rows
        ],
        message=f"Retrieved {len(rows)} of {total} audit entries",
        meta=pagination_meta(total, safe_page, safe_size),
    )


@router.get("/settings", response_model=APIResponse[SystemSettingsResponse])
def get_system_settings(
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin_user),
):
    stored = {row.key: row.value for row in db.query(SystemSetting).all()}
    return APIResponse(
        data=SystemSettingsResponse(settings=merge_defaults(stored)),
        message="System settings retrieved successfully",
    )


@router.put("/settings", response_model=APIResponse[SystemSettingsResponse])
def update_system_settings(
    payload: UpdateSettingsRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin_user),
):
    try:
        updates = validate_settings_payload(payload.settings)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    for key, value in updates.items():
        row = db.query(SystemSetting).filter(SystemSetting.key == key).first()
        if row:
            row.value = value
        else:
            db.add(SystemSetting(key=key, value=value))

    db.commit()
    return get_system_settings(db=db, admin=admin)
