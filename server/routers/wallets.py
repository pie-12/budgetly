import uuid
from decimal import Decimal
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from server.db.session import get_db
from server.models.wallet import Wallet
from server.models.user import User
from server.core.deps import get_current_user
from server.services.wallets import validate_transfer
from server.schemas.wallet import WalletCreate, WalletResponse, WalletTransferRequest, WalletUpdate
from server.schemas.common import APIResponse

router = APIRouter(prefix="/wallets", tags=["Wallets"])


def get_owned_wallet(db: Session, wallet_id: uuid.UUID, user: User) -> Wallet:
    wallet = db.query(Wallet).filter(
        Wallet.id == wallet_id,
        Wallet.user_id == user.id
    ).first()
    if not wallet:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Wallet not found")
    return wallet


@router.get("", response_model=APIResponse[List[WalletResponse]])
def get_wallets(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    wallets = db.query(Wallet).filter(Wallet.user_id == current_user.id).all()
    return APIResponse(
        data=wallets,
        message="Wallets retrieved successfully"
    )


@router.post("", response_model=APIResponse[WalletResponse], status_code=status.HTTP_201_CREATED)
def create_wallet(
    payload: WalletCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    name = " ".join(payload.name.strip().split())
    if not name:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Wallet name cannot be empty")

    duplicate = db.query(Wallet).filter(
        Wallet.user_id == current_user.id,
        Wallet.name.ilike(name)
    ).first()
    if duplicate:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A wallet with this name already exists"
        )

    new_wallet = Wallet(
        id=uuid.uuid4(),
        user_id=current_user.id,
        name=name,
        balance=payload.balance,
        currency=payload.currency or "VND"
    )
    db.add(new_wallet)
    db.commit()
    db.refresh(new_wallet)
    return APIResponse(
        data=new_wallet,
        message="Wallet created successfully"
    )


@router.post("/transfer", response_model=APIResponse[dict])
def transfer_between_wallets(
    payload: WalletTransferRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Move money between two of the caller's wallets in one transaction.

    Balances are adjusted directly rather than through two ledger rows, so a
    transfer does not inflate the income/expense statistics.
    """
    source = get_owned_wallet(db, payload.from_wallet_id, current_user)
    target = get_owned_wallet(db, payload.to_wallet_id, current_user)

    try:
        amount = validate_transfer(
            payload.amount,
            source.balance,
            same_wallet=source.id == target.id,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    source.balance = Decimal(str(source.balance)) - amount
    target.balance = Decimal(str(target.balance)) + amount
    db.add_all([source, target])
    db.commit()
    db.refresh(source)
    db.refresh(target)

    return APIResponse(
        data={
            "from_wallet": {"id": str(source.id), "name": source.name, "balance": str(source.balance)},
            "to_wallet": {"id": str(target.id), "name": target.name, "balance": str(target.balance)},
            "amount": str(amount),
        },
        message=f"Transferred {amount} from {source.name} to {target.name}"
    )


@router.put("/{wallet_id}", response_model=APIResponse[WalletResponse])
def update_wallet(
    wallet_id: uuid.UUID,
    payload: WalletUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    wallet = get_owned_wallet(db, wallet_id, current_user)

    if payload.name is not None:
        name = " ".join(payload.name.strip().split())
        if not name:
            raise HTTPException(status_code=400, detail="Wallet name cannot be empty")

        duplicate = db.query(Wallet).filter(
            Wallet.user_id == current_user.id,
            Wallet.name.ilike(name),
            Wallet.id != wallet.id
        ).first()
        if duplicate:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A wallet with this name already exists"
            )
        wallet.name = name

    if payload.currency is not None:
        wallet.currency = payload.currency or "VND"

    # Balance is only adjusted when explicitly sent; the normal path is through
    # transactions, which also update the ledger.
    if payload.balance is not None:
        wallet.balance = payload.balance

    db.add(wallet)
    db.commit()
    db.refresh(wallet)

    return APIResponse(
        data=wallet,
        message="Wallet updated successfully"
    )


@router.delete("/{wallet_id}", response_model=APIResponse[dict])
def delete_wallet(
    wallet_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    wallet = get_owned_wallet(db, wallet_id, current_user)
    db.delete(wallet)
    db.commit()
    return APIResponse(
        data={"deleted_id": str(wallet_id)},
        message="Wallet deleted successfully"
    )
