import uuid
from datetime import datetime, timedelta
from decimal import Decimal
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import case, func
from sqlalchemy.orm import Session

from server.db.session import DB_DIALECT, get_db
from server.models.ai_insight import AIInsightsLog
from server.models.audit_log import AuditLog
from server.models.budget import Budget
from server.models.category import Category
from server.models.notification import Notification
from server.models.role_permission import RolePermission
from server.models.system_setting import SystemSetting
from server.models.transaction import Transaction
from server.models.user import User
from server.models.wallet import Wallet
from server.core.deps import get_current_admin_user
from server.services import csv_export, notifications as notification_rules
from server.services.categories import (
    aggregate_default_categories,
    category_group_key,
    find_duplicate,
    normalize_category_name,
    validate_category_type,
)
from server.services.ledger import normalize_pagination, pagination_meta
from server.services.periods import parse_month
from server.services.timeseries import add_months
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
    invalidate_maintenance_cache,
    merge_defaults,
    validate_settings_payload,
    validate_tier_limit_amount,
)
from server.schemas.admin import (
    AdminBudgetItem,
    AdminBudgetNudgeRequest,
    AdminBudgetTierLimits,
    AdminCategoryCreateRequest,
    AdminCategoryItem,
    AdminCategoryUpdateRequest,
    AdminNotificationItem,
    AdminOverviewResponse,
    AdminReportMonthlyItem,
    AdminReportSummary,
    AdminTransactionItem,
    AuditLogItem,
    CreateNotificationRequest,
    FlagTransactionRequest,
    RoleMatrixResponse,
    SystemSettingsResponse,
    UpdateAdminBudgetTierLimitsRequest,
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
                target_user_id=str(row.target_user_id) if row.target_user_id else None,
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

    target_uuid: uuid.UUID | None = None
    if payload.target_user_id:
        try:
            target_uuid = uuid.UUID(str(payload.target_user_id))
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid target_user_id")
        target_user = db.query(User).filter(User.id == target_uuid).first()
        if not target_user:
            raise HTTPException(status_code=404, detail="Target user not found")

    try:
        audience = notification_rules.normalize_audience(
            payload.audience,
            allow_user=target_uuid is not None,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    if audience == notification_rules.DIRECT_AUDIENCE and target_uuid is None:
        raise HTTPException(status_code=400, detail="target_user_id is required when audience is USER")

    notification = Notification(
        id=uuid.uuid4(),
        title=title,
        message=message,
        audience=audience,
        target_user_id=target_uuid if audience == notification_rules.DIRECT_AUDIENCE else None,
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
            target_user_id=str(notification.target_user_id) if notification.target_user_id else None,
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
    invalidate_maintenance_cache()
    return get_system_settings(db=db, admin=admin)


def _fetch_aggregated_default_categories(db: Session) -> List[AdminCategoryItem]:
    rows = (
        db.query(
            Category,
            func.count(Transaction.id).label("usage_count"),
        )
        .outerjoin(Transaction, Transaction.category_id == Category.id)
        .filter(Category.is_default.is_(True))
        .group_by(Category.id)
        .all()
    )
    payload = [
        {
            "id": cat.id,
            "name": cat.name,
            "type": cat.type,
            "icon": cat.icon,
            "color": cat.color,
            "user_id": cat.user_id,
            "created_at": cat.created_at,
            "usage_count": int(usage_count or 0),
        }
        for cat, usage_count in rows
    ]
    return [AdminCategoryItem(**item) for item in aggregate_default_categories(payload)]


def _get_default_category_siblings(db: Session, category_id: uuid.UUID) -> tuple[Category, List[Category]]:
    target = (
        db.query(Category)
        .filter(Category.id == category_id, Category.is_default.is_(True))
        .first()
    )
    if not target:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="System category not found",
        )

    target_key = category_group_key(target.name, target.type)
    all_defaults = db.query(Category).filter(Category.is_default.is_(True)).all()
    siblings = [
        cat for cat in all_defaults if category_group_key(cat.name, cat.type) == target_key
    ]
    return target, siblings


@router.get("/categories", response_model=APIResponse[List[AdminCategoryItem]])
def list_admin_categories(
    q: Optional[str] = Query(None, max_length=100),
    type: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin_user),
):
    """List system default categories aggregated with real transaction usage counts."""
    items = _fetch_aggregated_default_categories(db)
    if type:
        try:
            norm_type = validate_category_type(type)
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
        items = [item for item in items if item.type == norm_type]

    if q and q.strip():
        needle = q.strip().casefold()
        items = [item for item in items if needle in item.name.casefold()]

    return APIResponse(
        data=items,
        message=f"Retrieved {len(items)} system categories",
    )


@router.post(
    "/categories",
    response_model=APIResponse[AdminCategoryItem],
    status_code=status.HTTP_201_CREATED,
)
def create_admin_category(
    payload: AdminCategoryCreateRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin_user),
):
    """Create a new system default category and propagate it across existing users."""
    try:
        category_type = validate_category_type(payload.type)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    name = normalize_category_name(payload.name)
    if not name:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Category name cannot be empty",
        )

    existing = (
        db.query(Category.id, Category.name)
        .filter(Category.is_default.is_(True))
        .all()
    )
    if find_duplicate(existing, name):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A system category with this name already exists",
        )

    users = db.query(User.id).all()
    now = datetime.utcnow()
    icon_val = payload.icon or "🏷️"
    color_val = payload.color or "bg-emerald-500"
    created_rows: List[Category] = []

    # Always store a global template row (user_id=None) so future users and
    # sync checks stay aligned with admin-managed system categories.
    global_row = Category(
        id=uuid.uuid4(),
        user_id=None,
        name=name,
        type=category_type,
        icon=icon_val,
        color=color_val,
        is_default=True,
        created_at=now,
    )
    db.add(global_row)
    created_rows.append(global_row)

    target_key = category_group_key(name, category_type)
    for (user_id,) in users:
        existing_user_keys = {
            category_group_key(cname, ctype)
            for cname, ctype in (
                db.query(Category.name, Category.type)
                .filter(Category.user_id == user_id)
                .all()
            )
        }
        if target_key in existing_user_keys:
            continue
        row = Category(
            id=uuid.uuid4(),
            user_id=user_id,
            name=name,
            type=category_type,
            icon=icon_val,
            color=color_val,
            is_default=True,
            created_at=now,
        )
        db.add(row)
        created_rows.append(row)

    db.commit()
    created_item = next(
        (
            item
            for item in _fetch_aggregated_default_categories(db)
            if category_group_key(item.name, item.type) == target_key
        ),
        AdminCategoryItem(
            id=str(created_rows[0].id),
            name=name,
            type=category_type,
            icon=created_rows[0].icon,
            color=created_rows[0].color,
            is_default=True,
            usage_count=0,
            users_count=len(users),
            created_at=now,
        ),
    )

    return APIResponse(
        data=created_item,
        message="System category created successfully",
    )


@router.put("/categories/{category_id}", response_model=APIResponse[AdminCategoryItem])
def update_admin_category(
    category_id: uuid.UUID,
    payload: AdminCategoryUpdateRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin_user),
):
    """Bulk-update a system default category across all user copies."""
    target, siblings = _get_default_category_siblings(db, category_id)
    sibling_ids = {str(item.id) for item in siblings}

    next_name = target.name
    if payload.name is not None:
        cleaned = normalize_category_name(payload.name)
        if not cleaned:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Category name cannot be empty",
            )
        all_defaults = (
            db.query(Category.id, Category.name)
            .filter(Category.is_default.is_(True))
            .all()
        )
        non_sibling_defaults = [
            (cid, cname) for cid, cname in all_defaults if str(cid) not in sibling_ids
        ]
        if find_duplicate(non_sibling_defaults, cleaned):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A system category with this name already exists",
            )
        next_name = cleaned

    next_type = target.type
    if payload.type is not None:
        try:
            next_type = validate_category_type(payload.type)
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    next_icon = payload.icon if payload.icon is not None else target.icon
    next_color = payload.color if payload.color is not None else target.color

    has_global = False
    covered_user_ids: set[uuid.UUID] = set()
    for cat in siblings:
        cat.name = next_name
        cat.type = next_type
        if payload.icon is not None:
            cat.icon = payload.icon
        if payload.color is not None:
            cat.color = payload.color
        db.add(cat)
        if cat.user_id is None:
            has_global = True
        else:
            covered_user_ids.add(cat.user_id)

    # Ensure the global template and all existing users stay synced on update.
    if not has_global:
        db.add(
            Category(
                id=uuid.uuid4(),
                user_id=None,
                name=next_name,
                type=next_type,
                icon=next_icon or "🏷️",
                color=next_color or "bg-emerald-500",
                is_default=True,
            )
        )
    all_user_ids = [uid for (uid,) in db.query(User.id).all()]
    next_key = category_group_key(next_name, next_type)
    for uid in all_user_ids:
        if uid in covered_user_ids:
            continue
        existing_keys = {
            category_group_key(cname, ctype)
            for cname, ctype in (
                db.query(Category.name, Category.type)
                .filter(Category.user_id == uid)
                .all()
            )
        }
        if next_key in existing_keys:
            continue
        db.add(
            Category(
                id=uuid.uuid4(),
                user_id=uid,
                name=next_name,
                type=next_type,
                icon=next_icon or "🏷️",
                color=next_color or "bg-emerald-500",
                is_default=True,
            )
        )

    db.commit()
    target_key = category_group_key(next_name, next_type)
    updated_item = next(
        item
        for item in _fetch_aggregated_default_categories(db)
        if category_group_key(item.name, item.type) == target_key
    )
    return APIResponse(
        data=updated_item,
        message="System category updated successfully",
    )


@router.delete("/categories/{category_id}", response_model=APIResponse[dict])
def delete_admin_category(
    category_id: uuid.UUID,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin_user),
):
    """Delete a system default category across all users if unreferenced."""
    _, siblings = _get_default_category_siblings(db, category_id)
    sibling_ids = [cat.id for cat in siblings]

    tx_count = (
        db.query(func.count(Transaction.id))
        .filter(Transaction.category_id.in_(sibling_ids))
        .scalar()
        or 0
    )
    budget_count = (
        db.query(func.count(Budget.id))
        .filter(Budget.category_id.in_(sibling_ids))
        .scalar()
        or 0
    )
    if tx_count or budget_count:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"System category is referenced by {tx_count} transaction(s) and "
                f"{budget_count} budget(s); reassign them first"
            ),
        )

    for cat in siblings:
        db.delete(cat)
    db.commit()

    return APIResponse(
        data={"deleted_id": str(category_id), "deleted_count": len(siblings)},
        message="System category deleted successfully",
    )


BUDGET_WARNING_PERCENTAGE = 85.0


def _classify_budget_status(spent: Decimal, allocated: Decimal) -> tuple[float, str]:
    if allocated <= 0:
        pct = 100.0 if spent > 0 else 0.0
    else:
        pct = round(float((spent / allocated) * Decimal("100")), 1)

    if pct >= 100.0:
        return pct, "Exceeded"
    if pct >= BUDGET_WARNING_PERCENTAGE:
        return pct, "Warning"
    return pct, "Normal"


def _normalize_budget_status_filter(value: str) -> str:
    cleaned = str(value or "").strip().lower()
    mapping = {
        "normal": "Normal",
        "safe": "Normal",
        "warning": "Warning",
        "exceeded": "Exceeded",
    }
    if cleaned not in mapping:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="status must be one of: Normal, Warning, Exceeded",
        )
    return mapping[cleaned]


def _month_spent_map(db: Session, month_labels: set[str]) -> dict[tuple[str, str, str], Decimal]:
    """Compute spent totals per (user_id, category_id, month_year) without N+1 queries."""
    spent_map: dict[tuple[str, str, str], Decimal] = {}
    for month_label in month_labels:
        try:
            _, month_start, month_end = parse_month(month_label)
        except ValueError:
            continue

        grouped = (
            db.query(
                Wallet.user_id,
                Transaction.category_id,
                func.coalesce(func.sum(Transaction.amount), 0),
            )
            .join(Wallet, Transaction.wallet_id == Wallet.id)
            .filter(
                Transaction.transaction_type == "EXPENSE",
                Transaction.transaction_date >= month_start,
                Transaction.transaction_date < month_end,
                Transaction.category_id.isnot(None),
            )
            .group_by(Wallet.user_id, Transaction.category_id)
            .all()
        )
        for uid, cid, total in grouped:
            spent_map[(str(uid), str(cid), month_label)] = Decimal(str(total or 0))
    return spent_map


def _read_tier_limits(db: Session) -> AdminBudgetTierLimits:
    stored = {
        row.key: row.value
        for row in db.query(SystemSetting)
        .filter(SystemSetting.key.in_(("free_tier_limit", "premium_tier_limit")))
        .all()
    }
    merged = merge_defaults(stored)
    return AdminBudgetTierLimits(
        free_tier_limit=int(float(merged["free_tier_limit"])),
        premium_tier_limit=int(float(merged["premium_tier_limit"])),
    )


@router.get("/budgets", response_model=APIResponse[List[AdminBudgetItem]])
def list_admin_budgets(
    month: Optional[str] = Query(None),
    status_filter: Optional[str] = Query(None, alias="status"),
    q: Optional[str] = Query(None, max_length=100),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin_user),
):
    """List user budgets across the system with real monthly spending and status."""
    query = (
        db.query(Budget, User, Category)
        .join(User, Budget.user_id == User.id)
        .outerjoin(Category, Budget.category_id == Category.id)
    )

    if month and month.strip():
        try:
            month_label, _, _ = parse_month(month)
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
        query = query.filter(Budget.month_year == month_label)

    rows = query.all()
    spent_map = _month_spent_map(db, {budget.month_year for budget, _, _ in rows})

    normalized_status: Optional[str] = None
    if status_filter and status_filter.strip():
        normalized_status = _normalize_budget_status_filter(status_filter)

    needle = q.strip().casefold() if q and q.strip() else None

    items: List[AdminBudgetItem] = []
    for budget, user, category in rows:
        user_name = user.full_name or user.email.split("@")[0]
        cat_name = category.name if category else "Category"
        if needle and not (
            needle in (user_name or "").casefold()
            or needle in user.email.casefold()
            or needle in cat_name.casefold()
        ):
            continue

        spent = spent_map.get((str(budget.user_id), str(budget.category_id), budget.month_year), Decimal("0"))
        allocated = Decimal(str(budget.amount_limit or 0))
        pct, budget_status = _classify_budget_status(spent, allocated)
        if normalized_status and budget_status != normalized_status:
            continue

        items.append(
            AdminBudgetItem(
                id=str(budget.id),
                user_id=str(budget.user_id),
                user_name=user.full_name,
                user_email=user.email,
                user_role=user.role or "user",
                category_id=str(budget.category_id),
                category_name=cat_name,
                category_icon=category.icon if category else "💰",
                month_year=budget.month_year,
                allocated_amount=str(allocated),
                spent_amount=str(spent),
                percentage_used=pct,
                status=budget_status,
                created_at=budget.created_at,
            )
        )

    items.sort(key=lambda item: (item.percentage_used, Decimal(item.spent_amount), item.created_at), reverse=True)
    total = len(items)
    safe_page, safe_size = normalize_pagination(page, page_size)
    offset = (safe_page - 1) * safe_size
    paged_items = items[offset : offset + safe_size]

    return APIResponse(
        data=paged_items,
        message=f"Retrieved {len(paged_items)} of {total} budgets",
        meta=pagination_meta(total, safe_page, safe_size),
    )


@router.get("/budgets/tier-limits", response_model=APIResponse[AdminBudgetTierLimits])
def get_admin_budget_tier_limits(
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin_user),
):
    return APIResponse(
        data=_read_tier_limits(db),
        message="Budget tier limits retrieved successfully",
    )


@router.put("/budgets/tier-limits", response_model=APIResponse[AdminBudgetTierLimits])
def update_admin_budget_tier_limits(
    payload: UpdateAdminBudgetTierLimitsRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin_user),
):
    try:
        updates = {
            "free_tier_limit": validate_tier_limit_amount(payload.free_tier_limit, "free_tier_limit"),
            "premium_tier_limit": validate_tier_limit_amount(payload.premium_tier_limit, "premium_tier_limit"),
        }
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    for key, value in updates.items():
        row = db.query(SystemSetting).filter(SystemSetting.key == key).first()
        if row:
            row.value = value
        else:
            db.add(SystemSetting(key=key, value=value))

    db.commit()
    return APIResponse(
        data=_read_tier_limits(db),
        message="Budget tier limits updated successfully",
    )


@router.post("/budgets/{budget_id}/nudge", response_model=APIResponse[AdminNotificationItem], status_code=201)
def send_budget_nudge(
    budget_id: uuid.UUID,
    payload: AdminBudgetNudgeRequest = AdminBudgetNudgeRequest(),
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin_user),
):
    """Send a targeted budget warning notification directly to the budget owner's inbox."""
    row = (
        db.query(Budget, User, Category)
        .join(User, Budget.user_id == User.id)
        .outerjoin(Category, Budget.category_id == Category.id)
        .filter(Budget.id == budget_id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Budget not found")

    budget, target_user, category = row
    spent_map = _month_spent_map(db, {budget.month_year})
    spent = spent_map.get((str(budget.user_id), str(budget.category_id), budget.month_year), Decimal("0"))
    allocated = Decimal(str(budget.amount_limit or 0))
    pct, _ = _classify_budget_status(spent, allocated)

    cat_name = category.name if category else "Budget"
    default_title = f"Cảnh báo ngân sách: {cat_name} ({budget.month_year})"
    default_message = (
        f"Ngân sách {cat_name} tháng {budget.month_year} đã sử dụng {pct}% "
        f"({spent:,.0f} đ / {allocated:,.0f} đ). Vui lòng kiểm tra lại kế hoạch chi tiêu của bạn."
    )

    title = payload.title.strip() if payload.title and payload.title.strip() else default_title
    message = payload.message.strip() if payload.message and payload.message.strip() else default_message

    notification = Notification(
        id=uuid.uuid4(),
        title=title[:150],
        message=message,
        audience=notification_rules.DIRECT_AUDIENCE,
        target_user_id=target_user.id,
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
            target_user_id=str(notification.target_user_id) if notification.target_user_id else None,
            created_at=notification.created_at,
        ),
        message=f"Budget nudge delivered to {target_user.email}",
    )


ALLOWED_REPORT_DAYS = (7, 30, 90, 365)


def _growth_pct(current: Decimal | int, previous: Decimal | int) -> float:
    curr_val = Decimal(str(current or 0))
    prev_val = Decimal(str(previous or 0))
    if prev_val <= 0:
        return 100.0 if curr_val > 0 else 0.0
    return round(float(((curr_val - prev_val) / prev_val) * Decimal("100")), 1)


def _enumerate_month_labels(start_dt: datetime, end_dt: datetime) -> list[str]:
    cursor = start_dt.date().replace(day=1)
    end_anchor = end_dt.date().replace(day=1)
    labels: list[str] = []
    while cursor <= end_anchor:
        labels.append(cursor.strftime("%Y-%m"))
        cursor = add_months(cursor, 1)
    return labels


def _build_admin_report_summary(db: Session, days: int) -> AdminReportSummary:
    if days not in ALLOWED_REPORT_DAYS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="days must be one of: 7, 30, 90, 365",
        )

    now = datetime.utcnow()
    window_start = now - timedelta(days=days)
    prev_start = window_start - timedelta(days=days)

    role_lower = func.lower(func.coalesce(User.role, "user"))
    user_agg = db.query(
        func.count(User.id),
        func.coalesce(func.sum(case((User.is_active.is_(True), 1), else_=0)), 0),
        func.coalesce(func.sum(case((role_lower == "user", 1), else_=0)), 0),
        func.coalesce(func.sum(case((role_lower == "premium", 1), else_=0)), 0),
        func.coalesce(func.sum(case((role_lower == "admin", 1), else_=0)), 0),
    ).one()

    users_total = int(user_agg[0] or 0)
    users_active = int(user_agg[1] or 0)
    users_free = int(user_agg[2] or 0)
    users_premium = int(user_agg[3] or 0)
    users_admin = int(user_agg[4] or 0)
    premium_rate_pct = round((users_premium / users_total) * 100, 1) if users_total > 0 else 0.0

    total_balance = Decimal(str(db.query(func.coalesce(func.sum(Wallet.balance), 0)).scalar() or 0))
    avg_balance = (
        (total_balance / Decimal(users_total)).quantize(Decimal("0.01"))
        if users_total > 0
        else Decimal("0.00")
    )

    is_ocr_expr = func.upper(func.coalesce(Transaction.input_method, "")) == "OCR"
    in_curr_window = Transaction.transaction_date >= window_start
    in_prev_window = Transaction.transaction_date < window_start

    tx_agg = (
        db.query(
            func.coalesce(func.sum(case((in_curr_window, Transaction.amount), else_=0)), 0),
            func.coalesce(func.sum(case((in_prev_window, Transaction.amount), else_=0)), 0),
            func.coalesce(func.sum(case((in_curr_window, 1), else_=0)), 0),
            func.coalesce(func.sum(case((in_prev_window, 1), else_=0)), 0),
            func.coalesce(func.sum(case((in_curr_window & is_ocr_expr, 1), else_=0)), 0),
            func.coalesce(func.sum(case((in_prev_window & is_ocr_expr, 1), else_=0)), 0),
        )
        .filter(
            Transaction.transaction_date >= prev_start,
            Transaction.transaction_date <= now,
        )
        .one()
    )

    curr_volume = Decimal(str(tx_agg[0] or 0))
    prev_volume = Decimal(str(tx_agg[1] or 0))
    curr_tx_count = int(tx_agg[2] or 0)
    prev_tx_count = int(tx_agg[3] or 0)
    curr_ocr_count = int(tx_agg[4] or 0)
    prev_ocr_count = int(tx_agg[5] or 0)

    month_labels = _enumerate_month_labels(window_start, now)
    month_bounds = [parse_month(label) for label in month_labels]

    cum_users_row = (
        db.query(
            *[
                func.coalesce(func.sum(case((User.created_at < month_end, 1), else_=0)), 0)
                for _, _, month_end in month_bounds
            ]
        ).one()
        if month_bounds
        else ()
    )

    tx_month_cols = []
    for _, month_start, month_end in month_bounds:
        bucket_start = max(window_start, month_start)
        in_bucket = (Transaction.transaction_date >= bucket_start) & (
            Transaction.transaction_date < month_end
        )
        tx_month_cols.extend(
            [
                func.coalesce(func.sum(case((in_bucket, Transaction.amount), else_=0)), 0),
                func.coalesce(func.sum(case((in_bucket, 1), else_=0)), 0),
                func.coalesce(func.sum(case((in_bucket & is_ocr_expr, 1), else_=0)), 0),
            ]
        )

    tx_month_row = (
        db.query(*tx_month_cols)
        .filter(
            Transaction.transaction_date >= window_start,
            Transaction.transaction_date <= now,
        )
        .one()
        if tx_month_cols
        else ()
    )

    monthly_breakdown: list[AdminReportMonthlyItem] = []
    for idx, label in enumerate(month_labels):
        cum_users = int(cum_users_row[idx] or 0)
        offset = idx * 3
        vol = Decimal(str(tx_month_row[offset] or 0)).quantize(Decimal("0.01"))
        tx_cnt = int(tx_month_row[offset + 1] or 0)
        ocr_cnt = int(tx_month_row[offset + 2] or 0)
        monthly_breakdown.append(
            AdminReportMonthlyItem(
                month=label,
                users=cum_users,
                volume=str(vol),
                transactions=tx_cnt,
                ocr_scans=ocr_cnt,
            )
        )

    return AdminReportSummary(
        days=days,
        generated_at=now,
        users_total=users_total,
        users_active=users_active,
        users_free=users_free,
        users_premium=users_premium,
        users_admin=users_admin,
        premium_rate_pct=premium_rate_pct,
        total_volume=str(curr_volume.quantize(Decimal("0.01"))),
        volume_growth_pct=_growth_pct(curr_volume, prev_volume),
        transactions_count=curr_tx_count,
        transactions_growth_pct=_growth_pct(curr_tx_count, prev_tx_count),
        ocr_scans=curr_ocr_count,
        ocr_growth_pct=_growth_pct(curr_ocr_count, prev_ocr_count),
        total_wallet_balance=str(total_balance.quantize(Decimal("0.01"))),
        average_balance_per_user=str(avg_balance),
        monthly_breakdown=monthly_breakdown,
    )


@router.get("/reports", response_model=APIResponse[AdminReportSummary])
def get_admin_reports(
    days: int = Query(30),
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin_user),
):
    """Aggregate real system-wide financial, user-tier and OCR metrics for admin reports."""
    summary = _build_admin_report_summary(db, days)
    return APIResponse(
        data=summary,
        message="Admin report metrics generated successfully",
    )


@router.get("/reports/export")
def export_admin_report(
    days: int = Query(30),
    format: str = Query("excel"),
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin_user),
):
    """Export the admin system analytics report as PDF, Excel (.xlsx), or CSV."""
    fmt = str(format or "excel").strip().lower()
    if fmt == "xlsx":
        fmt = "excel"
    if fmt not in ("pdf", "excel", "csv"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="format must be one of: pdf, excel, csv",
        )

    summary = _build_admin_report_summary(db, days)
    payload = summary.model_dump()
    payload["generated_at"] = summary.generated_at.strftime("%Y-%m-%d %H:%M:%S")

    if fmt == "pdf":
        pdf_bytes = csv_export.admin_report_to_pdf(payload)
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="budgetly-admin-report-{days}d.pdf"'},
        )
    if fmt == "excel":
        xlsx_bytes = csv_export.admin_report_to_xlsx(payload)
        return Response(
            content=xlsx_bytes,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f'attachment; filename="budgetly-admin-report-{days}d.xlsx"'},
        )

    csv_text = csv_export.admin_report_to_csv(payload)
    return Response(
        content=csv_text,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="budgetly-admin-report-{days}d.csv"'},
    )
