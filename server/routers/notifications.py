import uuid
from datetime import datetime
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import and_, or_
from sqlalchemy.orm import Session

from server.db.session import get_db
from server.models.notification import Notification, NotificationRead
from server.models.user import User
from server.core.deps import get_current_user
from server.services.notifications import build_inbox, is_visible
from server.schemas.common import APIResponse

router = APIRouter(prefix="/notifications", tags=["Notifications"])


def visible_notifications(db: Session, user: User) -> list[Notification]:
    query = db.query(Notification)
    direct_filter = and_(Notification.audience == "USER", Notification.target_user_id == user.id)
    if str(getattr(user, "role", "") or "").lower() != "admin":
        query = query.filter(or_(Notification.audience == "ALL", direct_filter))
    else:
        query = query.filter(or_(Notification.audience == "ALL", Notification.audience == "ADMIN", direct_filter))
    return query.order_by(Notification.created_at.desc()).limit(100).all()


@router.get("", response_model=APIResponse[List[dict]])
def get_inbox(
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = visible_notifications(db, current_user)[:limit]
    read_ids = {
        row.notification_id
        for row in db.query(NotificationRead).filter(NotificationRead.user_id == current_user.id).all()
    }
    return APIResponse(
        data=build_inbox(
            rows,
            read_ids,
            getattr(current_user, "role", None),
            user_id=current_user.id,
        ),
        message="Notifications retrieved successfully",
    )


@router.get("/unread-count", response_model=APIResponse[dict])
def get_unread_count(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = visible_notifications(db, current_user)
    read_ids = {
        row.notification_id
        for row in db.query(NotificationRead).filter(NotificationRead.user_id == current_user.id).all()
    }
    unread = len([row for row in rows if row.id not in read_ids])
    return APIResponse(data={"unread": unread}, message="Unread count computed successfully")


@router.post("/{notification_id}/read", response_model=APIResponse[dict])
def mark_read(
    notification_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    notification = db.query(Notification).filter(Notification.id == notification_id).first()
    if not notification:
        raise HTTPException(status_code=404, detail="Notification not found")
    if not is_visible(
        notification.audience,
        getattr(current_user, "role", None),
        target_user_id=getattr(notification, "target_user_id", None),
        user_id=current_user.id,
    ):
        raise HTTPException(status_code=404, detail="Notification not found")

    existing = db.query(NotificationRead).filter(
        NotificationRead.notification_id == notification.id,
        NotificationRead.user_id == current_user.id,
    ).first()
    if not existing:
        db.add(NotificationRead(
            notification_id=notification.id,
            user_id=current_user.id,
            read_at=datetime.utcnow(),
        ))
        db.commit()

    return APIResponse(
        data={"notification_id": str(notification.id), "is_read": True},
        message="Notification marked as read",
    )
