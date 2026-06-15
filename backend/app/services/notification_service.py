"""アプリ内通知"""

from __future__ import annotations

import json
from datetime import datetime

from sqlalchemy.orm import Session

from app.models.notification import Notification
from app.schemas.notification import NotificationItem, NotificationListResponse


def create_notification(
    db: Session,
    *,
    user_id: int,
    type: str,
    title: str,
    body: str,
    payload: dict | None = None,
) -> Notification:
    row = Notification(
        user_id=user_id,
        type=type,
        title=title,
        body=body,
        payload_json=json.dumps(payload, ensure_ascii=False) if payload else None,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def list_notifications(
    db: Session,
    user_id: int,
    *,
    limit: int = 50,
) -> NotificationListResponse:
    rows = (
        db.query(Notification)
        .filter(Notification.user_id == user_id)
        .order_by(Notification.created_at.desc())
        .limit(limit)
        .all()
    )
    unread = (
        db.query(Notification)
        .filter(Notification.user_id == user_id, Notification.read_at.is_(None))
        .count()
    )
    return NotificationListResponse(
        items=[_to_item(row) for row in rows],
        unread_count=unread,
    )


def mark_read(
    db: Session,
    user_id: int,
    notification_ids: list[int],
) -> int:
    q = db.query(Notification).filter(
        Notification.user_id == user_id,
        Notification.read_at.is_(None),
    )
    if notification_ids:
        q = q.filter(Notification.id.in_(notification_ids))
    rows = q.all()
    now = datetime.utcnow()
    for row in rows:
        row.read_at = now
    db.commit()
    return len(rows)


def unread_count(db: Session, user_id: int) -> int:
    return (
        db.query(Notification)
        .filter(Notification.user_id == user_id, Notification.read_at.is_(None))
        .count()
    )


def _to_item(row: Notification) -> NotificationItem:
    return NotificationItem(
        id=row.id,
        type=row.type,
        title=row.title,
        body=row.body,
        payload_json=row.payload_json,
        read_at=row.read_at,
        created_at=row.created_at,
        is_read=row.read_at is not None,
    )
