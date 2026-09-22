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


def _message_to_item(message: UserMessage, viewer_user_id: int) -> UserMessageItem:
    return UserMessageItem(
        id=message.id,
        sender_user_id=message.sender_user_id,
        body=message.body,
        image_url=message.image_url,
        file_url=message.file_url,
        file_name=message.file_name,
        created_at=message.created_at,
        is_mine=message.sender_user_id == viewer_user_id,
    )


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
        messages=[_message_to_item(m, viewer_user_id) for m in messages],
    )


def send_message(
    db: Session,
    viewer_user_id: int,
    peer_user_id: int,
    payload: SendUserMessageRequest,
    *,
    image_url: str | None = None,
    image_media_id: int | None = None,
    file_url: str | None = None,
    file_name: str | None = None,
    file_media_id: int | None = None,
) -> UserMessageItem:
    body = payload.body.strip()
    if not body and not image_url and not file_url:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="メッセージまたはファイルを入力してください",
        )

    conversation = _get_or_create_conversation(db, viewer_user_id, peer_user_id)
    message = UserMessage(
        conversation_id=conversation.id,
        sender_user_id=viewer_user_id,
        body=body,
        image_url=image_url,
        image_media_id=image_media_id,
        file_url=file_url,
        file_name=file_name,
        file_media_id=file_media_id,
    )
    db.add(message)
    conversation.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(message)

    if body:
        preview = body[:120]
    elif image_url:
        preview = "画像を送信しました"
    else:
        preview = f"ファイルを送信しました: {(file_name or '添付')[:80]}"

    notification_service.create_notification(
        db,
        user_id=peer_user_id,
        type="user_message",
        title="新しいメッセージ",
        body=preview,
        payload={"peer_user_id": viewer_user_id, "conversation_id": conversation.id},
    )

    return _message_to_item(message, viewer_user_id)
