import uuid
from decimal import Decimal
from typing import List
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func
from server.db.session import get_db
from server.models.budget import Budget
from server.models.transaction import Transaction
from server.models.category import Category
from server.models.user import User
from server.models.wallet import Wallet
from server.core.deps import get_current_user
from server.services.periods import parse_month
from server.schemas.budget import BudgetCreate, BudgetResponse
from server.schemas.common import APIResponse

router = APIRouter(prefix="/budgets", tags=["Budgets"])

@router.get("", response_model=APIResponse[List[BudgetResponse]])
def get_budgets(
    month: str = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    try:
        month_label, month_start, month_end = parse_month(month)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    budgets = db.query(Budget).options(joinedload(Budget.category)).filter(
        Budget.user_id == current_user.id,
        Budget.month_year == month_label
    ).all()

    spent_by_category: dict[uuid.UUID, Decimal] = {}
    category_ids = [b.category_id for b in budgets if b.category_id is not None]
    if category_ids:
        # Aggregate all budgeted categories in one GROUP BY query instead of N+1 per-budget queries.
        grouped_spent = (
            db.query(
                Transaction.category_id,
                func.coalesce(func.sum(Transaction.amount), 0),
            )
            .join(Wallet, Transaction.wallet_id == Wallet.id)
            .filter(
                Wallet.user_id == current_user.id,
                Transaction.category_id.in_(category_ids),
                Transaction.transaction_type == "EXPENSE",
                Transaction.transaction_date >= month_start,
                Transaction.transaction_date < month_end,
            )
            .group_by(Transaction.category_id)
            .all()
        )
        spent_by_category = {
            cat_id: Decimal(str(total or 0))
            for cat_id, total in grouped_spent
        }

    result = []
    for b in budgets:
        spent = spent_by_category.get(b.category_id, Decimal("0"))

        result.append(
            BudgetResponse(
                id=b.id,
                user_id=b.user_id,
                category_id=b.category_id,
                amount_limit=b.amount_limit,
                month_year=b.month_year,
                category_name=b.category.name if b.category else "Category",
                category_icon=b.category.icon if b.category else "💰",
                category_color=b.category.color if b.category else "bg-blue-500",
                spent_amount=spent,
                created_at=b.created_at
            )
        )

    return APIResponse(
        data=result,
        message="Budgets retrieved successfully"
    )

@router.post("", response_model=APIResponse[BudgetResponse], status_code=status.HTTP_201_CREATED)
def create_or_update_budget(
    payload: BudgetCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    existing = db.query(Budget).filter(
        Budget.user_id == current_user.id,
        Budget.category_id == payload.category_id,
        Budget.month_year == payload.month_year
    ).first()

    if existing:
        existing.amount_limit = payload.amount_limit
        db.commit()
        db.refresh(existing)
        target = existing
    else:
        new_b = Budget(
            id=uuid.uuid4(),
            user_id=current_user.id,
            category_id=payload.category_id,
            amount_limit=payload.amount_limit,
            month_year=payload.month_year
        )
        db.add(new_b)
        db.commit()
        db.refresh(new_b)
        target = new_b

    category = db.query(Category).filter(Category.id == target.category_id).first()
    return APIResponse(
        data=BudgetResponse(
            id=target.id,
            user_id=target.user_id,
            category_id=target.category_id,
            amount_limit=target.amount_limit,
            month_year=target.month_year,
            category_name=category.name if category else "Category",
            category_icon=category.icon if category else "💰",
            category_color=category.color if category else "bg-blue-500",
            spent_amount=Decimal("0.0"),
            created_at=target.created_at
        ),
        message="Budget configured successfully"
    )


@router.delete("/{budget_id}", response_model=APIResponse[dict])
def delete_budget(
    budget_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Remove one budget row; the transactions behind ``spent_amount`` are untouched."""
    budget = db.query(Budget).filter(
        Budget.id == budget_id,
        Budget.user_id == current_user.id
    ).first()
    if not budget:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Budget not found")

    db.delete(budget)
    db.commit()

    return APIResponse(
        data={"deleted_id": str(budget_id)},
        message="Budget deleted successfully"
    )
