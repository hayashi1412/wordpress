"""通知 API"""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps_wp import get_wp_user_id_required
from app.core.database import get_db
from app.schemas.notification import (
    MarkNotificationsReadRequest,
    NotificationListResponse,
)
from app.services import notification_service

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("/unread-count")
def get_unread_count(
    db: Session = Depends(get_db),
    user_id: int = Depends(get_wp_user_id_required),
) -> dict[str, int]:
    return {"unread_count": notification_service.unread_count(db, user_id)}


@router.get("", response_model=NotificationListResponse)
def list_notifications(
    db: Session = Depends(get_db),
    user_id: int = Depends(get_wp_user_id_required),
) -> NotificationListResponse:
    return notification_service.list_notifications(db, user_id)


@router.post("/read")
def mark_notifications_read(
    payload: MarkNotificationsReadRequest,
    db: Session = Depends(get_db),
    user_id: int = Depends(get_wp_user_id_required),
) -> dict[str, int]:
    count = notification_service.mark_read(db, user_id, payload.notification_ids)
    return {"marked": count}
