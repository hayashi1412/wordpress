"""DM 添付ファイルのアップロード（WordPress メディア）"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

from fastapi import HTTPException, UploadFile, status

from app.core.config import settings
from app.services.wordpress_media_client import IMAGE_TYPES, WordPressMediaClient

MAX_MESSAGE_ATTACHMENT_BYTES = 10 * 1024 * 1024

ALLOWED_FILE_TYPES = frozenset(
    {
        "application/pdf",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/vnd.ms-excel",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "text/plain",
        "application/zip",
        "application/x-zip-compressed",
    }
)


@dataclass
class MessageAttachmentResult:
    kind: Literal["image", "file"]
    url: str
    media_id: int
    file_name: str | None = None


def _is_allowed_content_type(content_type: str) -> bool:
    lowered = content_type.lower()
    if lowered in IMAGE_TYPES or lowered.startswith("image/"):
        return True
    if lowered in ALLOWED_FILE_TYPES:
        return True
    return False


async def upload_message_attachment(
    token: str,
    file: UploadFile,
) -> MessageAttachmentResult:
    if not file.filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="ファイルを選択してください",
        )

    content_type = (file.content_type or "application/octet-stream").strip().lower()
    if not _is_allowed_content_type(content_type):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="JPEG / PNG / WebP / GIF / PDF / Word / Excel / TXT / ZIP を選択してください",
        )

    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="ファイルを読み込めませんでした",
        )
    if len(file_bytes) > MAX_MESSAGE_ATTACHMENT_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="10MB以下のファイルを選択してください",
        )

    wp_url = settings.wordpress_url
    if not wp_url:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="WordPress URL が未設定です",
        )

    media_client = WordPressMediaClient(
        base_url=wp_url,
        verify_ssl=settings.WOOCOMMERCE_VERIFY_SSL,
    )
    media = media_client.upload(token, file_bytes, file.filename, content_type)

    if media.is_image:
        return MessageAttachmentResult(
            kind="image",
            url=media.url,
            media_id=media.id,
        )

    return MessageAttachmentResult(
        kind="file",
        url=media.url,
        media_id=media.id,
        file_name=file.filename,
    )
