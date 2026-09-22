"""受信トレイ（ユーザー DM + ショップ DM 統合）"""

from __future__ import annotations

from datetime import datetime
from typing import TypeVar

from sqlalchemy.orm import Session

from app.models.shop_dm import ShopConversation, ShopMessage
from app.models.user_message import UserConversation, UserMessage
from app.schemas.user_message import InboxResponse, InboxThreadItem
from app.services import notification_service
from app.services.wordpress_shop_client import (
    resolve_user_handle,
    resolve_user_nicename,
)

MessageModel = TypeVar("MessageModel", UserMessage, ShopMessage)


def _latest_messages_map(
    db: Session,
    model: type[MessageModel],
    conversation_ids: list[int],
) -> dict[int, MessageModel]:
    if not conversation_ids:
        return {}
    rows = (
        db.query(model)
        .filter(model.conversation_id.in_(conversation_ids))
        .order_by(model.conversation_id.asc(), model.created_at.desc())
        .all()
    )
    latest: dict[int, MessageModel] = {}
    for row in rows:
        if row.conversation_id not in latest:
            latest[row.conversation_id] = row
    return latest


def list_inbox(db: Session, viewer_user_id: int) -> InboxResponse:
    threads: list[InboxThreadItem] = []

    user_conversations = (
        db.query(UserConversation)
        .filter(
            (UserConversation.user_a_id == viewer_user_id)
            | (UserConversation.user_b_id == viewer_user_id)
        )
        .order_by(UserConversation.updated_at.desc())
        .limit(50)
        .all()
    )

    user_last = _latest_messages_map(
        db, UserMessage, [c.id for c in user_conversations]
    )

    for conv in user_conversations:
        peer_id = (
            conv.user_b_id if conv.user_a_id == viewer_user_id else conv.user_a_id
        )
        last = user_last.get(conv.id)
        threads.append(
            InboxThreadItem(
                kind="user",
                thread_id=conv.id,
                peer_id=peer_id,
                peer_label=resolve_user_handle(peer_id),
                peer_nicename=resolve_user_nicename(peer_id),
                last_message=last.body if last else None,
                last_message_at=last.created_at if last else conv.updated_at,
            )
        )

    shop_as_buyer = (
        db.query(ShopConversation)
        .filter(ShopConversation.buyer_user_id == viewer_user_id)
        .order_by(ShopConversation.updated_at.desc())
        .limit(50)
        .all()
    )
    buyer_last = _latest_messages_map(
        db, ShopMessage, [c.id for c in shop_as_buyer]
    )

    for conv in shop_as_buyer:
        last = buyer_last.get(conv.id)
        threads.append(
            InboxThreadItem(
                kind="shop",
                thread_id=conv.id,
                peer_id=conv.shop_id,
                peer_label=resolve_user_handle(conv.shop_id),
                peer_nicename=resolve_user_nicename(conv.shop_id),
                shop_id=conv.shop_id,
                last_message=last.body if last else None,
                last_message_at=last.created_at if last else conv.updated_at,
            )
        )

    shop_as_seller = (
        db.query(ShopConversation)
        .filter(ShopConversation.shop_id == viewer_user_id)
        .order_by(ShopConversation.updated_at.desc())
        .limit(50)
        .all()
    )
    seller_last = _latest_messages_map(
        db, ShopMessage, [c.id for c in shop_as_seller]
    )

    for conv in shop_as_seller:
        last = seller_last.get(conv.id)
        threads.append(
            InboxThreadItem(
                kind="shop_seller",
                thread_id=conv.id,
                peer_id=conv.buyer_user_id,
                peer_label=resolve_user_handle(conv.buyer_user_id),
                peer_nicename=resolve_user_nicename(conv.buyer_user_id),
                shop_id=conv.shop_id,
                shop_nicename=resolve_user_nicename(conv.shop_id),
                last_message=last.body if last else None,
                last_message_at=last.created_at if last else conv.updated_at,
            )
        )

    threads.sort(
        key=lambda t: t.last_message_at or datetime.min.replace(tzinfo=None),
        reverse=True,
    )

    return InboxResponse(
        threads=threads,
        notifications_unread=notification_service.unread_count(db, viewer_user_id),
    )
