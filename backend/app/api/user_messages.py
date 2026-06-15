"""ユーザー間メッセージ API"""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps_wp import get_wp_user_id_required
from app.core.database import get_db
from app.schemas.user_message import (
    SendUserMessageRequest,
    UserMessageItem,
    UserMessageThread,
)
from app.services import user_message_service

router = APIRouter(prefix="/user-messages", tags=["user-messages"])


@router.get("/{peer_user_id}", response_model=UserMessageThread)
def get_user_message_thread(
    peer_user_id: int,
    db: Session = Depends(get_db),
    viewer_user_id: int = Depends(get_wp_user_id_required),
) -> UserMessageThread:
    return user_message_service.get_thread(db, viewer_user_id, peer_user_id)


@router.post("/{peer_user_id}", response_model=UserMessageItem)
def post_user_message(
    peer_user_id: int,
    payload: SendUserMessageRequest,
    db: Session = Depends(get_db),
    viewer_user_id: int = Depends(get_wp_user_id_required),
) -> UserMessageItem:
    return user_message_service.send_message(db, viewer_user_id, peer_user_id, payload)
