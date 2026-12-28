import uuid
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from server.db.session import get_db
from server.models.category import Category
from server.models.transaction import Transaction
from server.models.budget import Budget
from server.models.wallet import Wallet
from server.models.user import User
from server.core.deps import get_current_user
from server.services.categories import (
    ensure_user_system_categories,
    find_duplicate,
    normalize_category_name,
    validate_category_type,
)
from server.schemas.category import CategoryCreate, CategoryResponse, CategoryUpdate
from server.schemas.common import APIResponse

router = APIRouter(prefix="/categories", tags=["Categories"])


def get_owned_category(db: Session, category_id: uuid.UUID, user: User) -> Category:
    category = db.query(Category).filter(
        Category.id == category_id,
        Category.user_id == user.id
    ).first()
    if not category:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found")
    return category


@router.get("", response_model=APIResponse[List[CategoryResponse]])
def get_categories(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    ensure_user_system_categories(db, current_user.id)
    categories = (
        db.query(Category)
        .filter(Category.user_id == current_user.id)
        .order_by(Category.is_default.desc(), Category.type.asc(), Category.name.asc())
        .all()
    )
    return APIResponse(
        data=categories,
        message="Categories retrieved successfully"
    )


@router.post("", response_model=APIResponse[CategoryResponse], status_code=status.HTTP_201_CREATED)
def create_category(
    payload: CategoryCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    try:
        category_type = validate_category_type(payload.type)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    name = normalize_category_name(payload.name)
    if not name:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Category name cannot be empty")

    existing = db.query(Category.id, Category.name).filter(Category.user_id == current_user.id).all()
    if find_duplicate(existing, name):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A category with this name already exists"
        )

    new_cat = Category(
        id=uuid.uuid4(),
        user_id=current_user.id,
        name=name,
        type=category_type,
        icon=payload.icon or "🏷️",
        color=payload.color or "bg-blue-500",
        is_default=False
    )
    db.add(new_cat)
    db.commit()
    db.refresh(new_cat)
    return APIResponse(
        data=new_cat,
        message="Category created successfully"
    )


@router.put("/{category_id}", response_model=APIResponse[CategoryResponse])
def update_category(
    category_id: uuid.UUID,
    payload: CategoryUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    category = get_owned_category(db, category_id, current_user)

    if payload.name is not None:
        name = normalize_category_name(payload.name)
        if not name:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Category name cannot be empty")

        existing = db.query(Category.id, Category.name).filter(Category.user_id == current_user.id).all()
        if find_duplicate(existing, name, exclude_id=category.id):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A category with this name already exists"
            )
        category.name = name

    if payload.type is not None:
        try:
            category.type = validate_category_type(payload.type)
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    if payload.icon is not None:
        category.icon = payload.icon
    if payload.color is not None:
        category.color = payload.color

    db.add(category)
    db.commit()
    db.refresh(category)

    return APIResponse(
        data=category,
        message="Category updated successfully"
    )


@router.delete("/{category_id}", response_model=APIResponse[dict])
def delete_category(
    category_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    category = get_owned_category(db, category_id, current_user)

    # Deleting a category that is still referenced would orphan history, so the
    # API refuses and reports what blocks it instead of cascading silently.
    transaction_count = db.query(Transaction).join(
        Wallet, Transaction.wallet_id == Wallet.id
    ).filter(
        Wallet.user_id == current_user.id,
        Transaction.category_id == category.id
    ).count()
    if transaction_count:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Category is used by {transaction_count} transaction(s); reassign them first"
        )

    budget_count = db.query(Budget).filter(
        Budget.user_id == current_user.id,
        Budget.category_id == category.id
    ).count()
    if budget_count:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Category is used by {budget_count} budget(s); remove them first"
        )

    db.delete(category)
    db.commit()

    return APIResponse(
        data={"deleted_id": str(category_id)},
        message="Category deleted successfully"
    )
