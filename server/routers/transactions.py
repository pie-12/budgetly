import uuid
from datetime import date, datetime, time
from decimal import Decimal
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload
from server.db.session import get_db
from server.models.transaction import Transaction
from server.models.wallet import Wallet
from server.models.category import Category
from server.models.user import User
from server.core.deps import get_current_user
from server.services.ledger import (
    apply_balance_change,
    normalize_pagination,
    pagination_meta,
)
from server.schemas.transaction import TransactionCreate, TransactionResponse, TransactionUpdate
from server.schemas.common import APIResponse

router = APIRouter(prefix="/transactions", tags=["Transactions"])

def map_tx_response(tx: Transaction) -> TransactionResponse:
    return TransactionResponse(
        id=tx.id,
        wallet_id=tx.wallet_id,
        category_id=tx.category_id,
        amount=tx.amount,
        transaction_type=tx.transaction_type,
        transaction_date=tx.transaction_date,
        description=tx.description or "",
        input_method=tx.input_method,
        ai_confidence_score=tx.ai_confidence_score,
        created_at=tx.created_at,
        wallet_name=tx.wallet.name if tx.wallet else "Unknown Wallet",
        category_name=tx.category.name if tx.category else "Miscellaneous",
        category_icon=tx.category.icon if tx.category else "📦",
        category_color=tx.category.color if tx.category else "bg-slate-500"
    )


def get_owned_transaction(db: Session, tx_id: uuid.UUID, user: User) -> Transaction:
    tx = db.query(Transaction).join(Wallet, Transaction.wallet_id == Wallet.id).filter(
        Transaction.id == tx_id,
        Wallet.user_id == user.id
    ).first()
    if not tx:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transaction not found")
    return tx


@router.get("", response_model=APIResponse[List[TransactionResponse]])
def get_transactions(
    wallet_id: Optional[uuid.UUID] = Query(None),
    category_id: Optional[uuid.UUID] = Query(None),
    type: Optional[str] = Query(None),
    from_date: Optional[date] = Query(None, description="First day included (YYYY-MM-DD)"),
    to_date: Optional[date] = Query(None, description="Last day included (YYYY-MM-DD)"),
    q: Optional[str] = Query(None, max_length=100, description="Search in the description"),
    page: int = Query(1, ge=1),
    page_size: Optional[int] = Query(None, ge=1, le=200),
    limit: Optional[int] = Query(None, ge=1, le=200, description="Deprecated alias of page_size"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Filtered, paginated ledger for the signed-in user.

    ``meta`` carries the page counters; ``data`` keeps the familiar array so the
    existing client does not break.
    """
    if from_date and to_date and from_date > to_date:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="from_date must be on or before to_date",
        )

    base = db.query(Transaction).join(Wallet, Transaction.wallet_id == Wallet.id).filter(
        Wallet.user_id == current_user.id
    )

    if wallet_id:
        base = base.filter(Transaction.wallet_id == wallet_id)
    if category_id:
        base = base.filter(Transaction.category_id == category_id)
    if type:
        base = base.filter(Transaction.transaction_type == type.upper())
    if from_date:
        base = base.filter(Transaction.transaction_date >= datetime.combine(from_date, time.min))
    if to_date:
        base = base.filter(Transaction.transaction_date <= datetime.combine(to_date, time.max))
    if q and q.strip():
        base = base.filter(Transaction.description.ilike(f"%{q.strip()}%"))

    safe_page, safe_size = normalize_pagination(page, page_size or limit)
    total = base.count()

    rows = base.options(
        joinedload(Transaction.wallet),
        joinedload(Transaction.category)
    ).order_by(
        Transaction.transaction_date.desc(),
        Transaction.created_at.desc(),
    ).offset((safe_page - 1) * safe_size).limit(safe_size).all()

    data = [map_tx_response(tx) for tx in rows]

    return APIResponse(
        data=data,
        message=f"Retrieved {len(data)} of {total} transactions",
        meta=pagination_meta(total, safe_page, safe_size)
    )


@router.post("", response_model=APIResponse[TransactionResponse], status_code=status.HTTP_201_CREATED)
def create_transaction(
    payload: TransactionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    wallet = db.query(Wallet).filter(
        Wallet.id == payload.wallet_id,
        Wallet.user_id == current_user.id
    ).first()
    if not wallet:
        raise HTTPException(status_code=404, detail="Selected wallet not found")

    if payload.amount <= 0:
        raise HTTPException(status_code=400, detail="Amount must be greater than zero")

    apply_balance_change(wallet, payload.transaction_type, payload.amount)

    new_tx = Transaction(
        id=uuid.uuid4(),
        wallet_id=payload.wallet_id,
        category_id=payload.category_id,
        amount=payload.amount,
        transaction_type=payload.transaction_type.upper(),
        transaction_date=payload.transaction_date or datetime.utcnow(),
        description=payload.description,
        input_method=payload.input_method or "MANUAL",
        ai_confidence_score=payload.ai_confidence_score
    )

    db.add(new_tx)
    db.commit()
    db.refresh(new_tx)

    return APIResponse(
        data=map_tx_response(new_tx),
        message="Transaction created successfully"
    )


@router.put("/{tx_id}", response_model=APIResponse[TransactionResponse])
def update_transaction(
    tx_id: uuid.UUID,
    payload: TransactionUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Edit a transaction and keep both wallet balances consistent.

    The old effect is reversed before the new one is applied, so moving a
    transaction to another wallet or flipping income/expense cannot drift the
    balances.
    """
    tx = get_owned_transaction(db, tx_id, current_user)

    if payload.amount is not None and payload.amount <= 0:
        raise HTTPException(status_code=400, detail="Amount must be greater than zero")

    target_wallet = tx.wallet
    if payload.wallet_id is not None and payload.wallet_id != tx.wallet_id:
        target_wallet = db.query(Wallet).filter(
            Wallet.id == payload.wallet_id,
            Wallet.user_id == current_user.id
        ).first()
        if not target_wallet:
            raise HTTPException(status_code=404, detail="Selected wallet not found")

    if payload.category_id is not None:
        category = db.query(Category).filter(
            Category.id == payload.category_id,
            Category.user_id == current_user.id
        ).first()
        if not category:
            raise HTTPException(status_code=404, detail="Selected category not found")

    new_type = (payload.transaction_type or tx.transaction_type).upper()
    if new_type not in ("INCOME", "EXPENSE"):
        raise HTTPException(status_code=400, detail="transaction_type must be INCOME or EXPENSE")
    new_amount = payload.amount if payload.amount is not None else tx.amount

    # Reverse the old movement, then apply the new one.
    apply_balance_change(tx.wallet, tx.transaction_type, tx.amount, reverse=True)
    apply_balance_change(target_wallet, new_type, new_amount)

    tx.wallet_id = target_wallet.id
    tx.wallet = target_wallet
    tx.amount = new_amount
    tx.transaction_type = new_type
    if payload.category_id is not None:
        tx.category_id = payload.category_id
    if payload.transaction_date is not None:
        tx.transaction_date = payload.transaction_date
    if payload.description is not None:
        tx.description = payload.description
    if payload.ai_confidence_score is not None:
        tx.ai_confidence_score = payload.ai_confidence_score

    db.add(tx)
    db.commit()
    db.refresh(tx)

    return APIResponse(
        data=map_tx_response(tx),
        message="Transaction updated successfully"
    )


@router.delete("/{tx_id}", response_model=APIResponse[dict])
def delete_transaction(
    tx_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    tx = get_owned_transaction(db, tx_id, current_user)

    if tx.wallet:
        apply_balance_change(tx.wallet, tx.transaction_type, tx.amount, reverse=True)

    db.delete(tx)
    db.commit()

    return APIResponse(
        data={"deleted_id": str(tx_id)},
        message="Transaction deleted successfully"
    )
