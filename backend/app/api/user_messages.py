"""ユーザー間メッセージ API"""

from fastapi import APIRouter, Depends, File, Form, Header, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.api.deps_wp import extract_bearer_token, get_wp_user_id_required
from app.core.database import get_db
from app.schemas.user_message import (
    SendUserMessageRequest,
    UserMessageItem,
    UserMessageThread,
)
from app.services import message_attachment_service, user_message_service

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


@router.post("/{peer_user_id}/media", response_model=UserMessageItem)
async def post_user_message_with_media(
    peer_user_id: int,
    body: str = Form(default=""),
    file: UploadFile | None = File(default=None),
    db: Session = Depends(get_db),
    viewer_user_id: int = Depends(get_wp_user_id_required),
    authorization: str | None = Header(default=None),
) -> UserMessageItem:
    """テキスト + 任意の画像・ファイル添付"""
    image_url: str | None = None
    image_media_id: int | None = None
    file_url: str | None = None
    file_name: str | None = None
    file_media_id: int | None = None

    if file and file.filename:
        token = extract_bearer_token(authorization)
        if not token:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="ログインが必要です",
            )

        attachment = await message_attachment_service.upload_message_attachment(token, file)
        if attachment.kind == "image":
            image_url = attachment.url
            image_media_id = attachment.media_id
        else:
            file_url = attachment.url
            file_name = attachment.file_name
            file_media_id = attachment.media_id
    elif not body.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="ファイルを選択してください",
        )

    return user_message_service.send_message(
        db,
        viewer_user_id,
        peer_user_id,
        SendUserMessageRequest(body=body),
        image_url=image_url,
        image_media_id=image_media_id,
        file_url=file_url,
        file_name=file_name,
        file_media_id=file_media_id,
    )
