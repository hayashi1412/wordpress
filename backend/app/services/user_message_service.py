"""ユーザー同士の DM"""

from __future__ import annotations

from datetime import datetime

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.user_message import UserConversation, UserMessage
from app.schemas.user_message import SendUserMessageRequest, UserMessageItem, UserMessageThread
from app.services import notification_service


def _canonical_pair(a: int, b: int) -> tuple[int, int]:
    if a == b:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="自分自身にはメッセージを送れません",
        )
    return (min(a, b), max(a, b))


def _get_or_create_conversation(db: Session, user_a: int, user_b: int) -> UserConversation:
    low, high = _canonical_pair(user_a, user_b)
    row = (
        db.query(UserConversation)
        .filter(UserConversation.user_a_id == low, UserConversation.user_b_id == high)
        .first()
    )
    if row:
        return row
    row = UserConversation(user_a_id=low, user_b_id=high)
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def get_thread(db: Session, viewer_user_id: int, peer_user_id: int) -> UserMessageThread:
    if peer_user_id <= 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid user id")

    conversation = _get_or_create_conversation(db, viewer_user_id, peer_user_id)
    messages = (
        db.query(UserMessage)
        .filter(UserMessage.conversation_id == conversation.id)
        .order_by(UserMessage.created_at.asc())
        .all()
    )
    return UserMessageThread(
        conversation_id=conversation.id,
        peer_user_id=peer_user_id,
        viewer_user_id=viewer_user_id,
        messages=[
            UserMessageItem(
                id=m.id,
                sender_user_id=m.sender_user_id,
                body=m.body,
                created_at=m.created_at,
                is_mine=m.sender_user_id == viewer_user_id,
            )
            for m in messages
        ],
    )


def send_message(
    db: Session,
    viewer_user_id: int,
    peer_user_id: int,
    payload: SendUserMessageRequest,
) -> UserMessageItem:
    body = payload.body.strip()
    if not body:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="メッセージを入力してください",
        )

    conversation = _get_or_create_conversation(db, viewer_user_id, peer_user_id)
    message = UserMessage(
        conversation_id=conversation.id,
        sender_user_id=viewer_user_id,
        body=body,
    )
    db.add(message)
    conversation.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(message)

    notification_service.create_notification(
        db,
        user_id=peer_user_id,
        type="user_message",
        title="新しいメッセージ",
        body=body[:120],
        payload={"peer_user_id": viewer_user_id, "conversation_id": conversation.id},
    )

    return UserMessageItem(
        id=message.id,
        sender_user_id=message.sender_user_id,
        body=message.body,
        created_at=message.created_at,
        is_mine=True,
    )
