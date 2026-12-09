from decimal import Decimal
from datetime import date, datetime, time
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import func
from server.db.session import get_db
from server.models.wallet import Wallet
from server.models.transaction import Transaction
from server.models.budget import Budget
from server.models.category import Category
from server.models.user import User
from server.core.deps import get_current_user
from server.services import timeseries
from server.services.periods import parse_month
from server.schemas.analytics import (
    AnalyticsSummaryResponse,
    CategoryBreakdownItem,
    TimeseriesPoint,
    TimeseriesResponse,
)
from server.schemas.common import APIResponse

router = APIRouter(prefix="/analytics", tags=["Analytics"])

def _build_category_breakdown(rows, total_amount: Decimal, default_color: str) -> list[CategoryBreakdownItem]:
    denominator = float(total_amount) if float(total_amount) > 0 else 1.0
    items = [
        CategoryBreakdownItem(
            name=item.name,
            amount=Decimal(str(item.total)),
            percentage=round((float(item.total) / denominator) * 100, 1),
            color=item.color or default_color,
            icon=item.icon or "📦",
        )
        for item in rows
    ]
    items.sort(key=lambda x: x.amount, reverse=True)
    return items


@router.get("/summary", response_model=APIResponse[AnalyticsSummaryResponse])
def get_analytics_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Total balance across the user's wallets
    total_balance = db.query(func.coalesce(func.sum(Wallet.balance), 0)).filter(
        Wallet.user_id == current_user.id
    ).scalar()

    user_transactions = db.query(Transaction).join(
        Wallet, Transaction.wallet_id == Wallet.id
    ).filter(Wallet.user_id == current_user.id)

    # The dashboard is a monthly view: income, expense, budget and breakdown all
    # come from the same half-open window, otherwise "this month" figures silently
    # included every past transaction.
    current_month, month_start, month_end = parse_month(None)
    month_transactions = user_transactions.filter(
        Transaction.transaction_date >= month_start,
        Transaction.transaction_date < month_end,
    )

    # Monthly income & expense
    monthly_income = month_transactions.filter(
        Transaction.transaction_type == "INCOME"
    ).with_entities(func.coalesce(func.sum(Transaction.amount), 0)).scalar()

    monthly_expense = month_transactions.filter(
        Transaction.transaction_type == "EXPENSE"
    ).with_entities(func.coalesce(func.sum(Transaction.amount), 0)).scalar()

    # Monthly budget
    monthly_budget = db.query(func.coalesce(func.sum(Budget.amount_limit), Decimal("0"))).filter(
        Budget.user_id == current_user.id,
        Budget.month_year == current_month
    ).scalar()

    remaining_budget = max(Decimal(str(monthly_budget)) - Decimal(str(monthly_expense)), Decimal("0"))

    # Category breakdown for both EXPENSE and INCOME in one grouped query (current month only)
    cat_breakdown_raw = db.query(
        Transaction.transaction_type,
        Category.name,
        Category.icon,
        Category.color,
        func.sum(Transaction.amount).label("total")
    ).join(Transaction, Transaction.category_id == Category.id)\
     .join(Wallet, Transaction.wallet_id == Wallet.id)\
     .filter(
         Wallet.user_id == current_user.id,
         Transaction.transaction_type.in_(("EXPENSE", "INCOME")),
         Transaction.transaction_date >= month_start,
         Transaction.transaction_date < month_end,
     )\
     .group_by(Transaction.transaction_type, Category.name, Category.icon, Category.color).all()

    expense_rows = [row for row in cat_breakdown_raw if str(row.transaction_type).upper() == "EXPENSE"]
    income_rows = [row for row in cat_breakdown_raw if str(row.transaction_type).upper() == "INCOME"]

    breakdown_items = _build_category_breakdown(expense_rows, Decimal(str(monthly_expense)), "bg-blue-500")
    income_breakdown_items = _build_category_breakdown(income_rows, Decimal(str(monthly_income)), "bg-emerald-500")

    summary_data = AnalyticsSummaryResponse(
        total_balance=Decimal(str(total_balance)),
        monthly_income=Decimal(str(monthly_income)),
        monthly_expense=Decimal(str(monthly_expense)),
        monthly_budget=Decimal(str(monthly_budget)),
        remaining_budget=Decimal(str(remaining_budget)),
        category_breakdown=breakdown_items,
        income_category_breakdown=income_breakdown_items,
    )

    return APIResponse(
        data=summary_data,
        message="Financial analytics summary retrieved successfully"
    )


@router.get("/timeseries", response_model=APIResponse[TimeseriesResponse])
def get_analytics_timeseries(
    granularity: str = Query("day", pattern="^(day|month)$", description="Bucket size"),
    from_date: Optional[date] = Query(None, description="First day included (YYYY-MM-DD)"),
    to_date: Optional[date] = Query(None, description="Last day included (YYYY-MM-DD)"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Income/expense buckets per day or per month for the signed-in user.

    Empty buckets are returned with zeroes so the client can draw a continuous
    line, and the range is capped to keep the payload small.
    """
    default_start, default_end = timeseries.default_window(granularity)
    start = from_date or default_start
    end = to_date or default_end

    try:
        timeseries.validate_window(granularity, start, end)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    window_start = datetime.combine(start, time.min)
    window_end = datetime.combine(end, time.max)

    rows = db.query(
        Transaction.transaction_date,
        Transaction.amount,
        Transaction.transaction_type,
    ).join(
        Wallet, Transaction.wallet_id == Wallet.id
    ).filter(
        Wallet.user_id == current_user.id,
        Transaction.transaction_date >= window_start,
        Transaction.transaction_date <= window_end,
    ).all()

    points = timeseries.build_timeseries(rows, granularity, start, end)

    return APIResponse(
        data=TimeseriesResponse(
            granularity=granularity,
            from_date=start,
            to_date=end,
            points=[TimeseriesPoint(**point) for point in points],
        ),
        message="Analytics time series retrieved successfully"
    )
