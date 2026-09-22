"""ソーシャル投稿 API（販売商品とは別）"""

from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, File, Form, Header, HTTPException, Query, UploadFile, status
from sqlalchemy.orm import Session

from app.api.deps_wp import extract_bearer_token, get_wp_user_id_optional, get_wp_user_id_required
from app.core.config import settings
from app.core.database import get_db
from app.schemas.creator_post import (
    CreatorPostCommentCreateResponse,
    CreatorPostCommentList,
    CreatorPostCreateResponse,
    CreatorPostDeleteResponse,
    CreatorPostDetail,
    CreatorPostList,
    CreatePostCommentRequest,
    TogglePostLikeResponse,
)
from app.services import creator_post_service
from app.services.product_catalog import catalog
from app.services.wordpress_media_client import IMAGE_TYPES, VIDEO_TYPES, WordPressMediaClient

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/posts", tags=["posts"])

MAX_POST_FILES = 10
MAX_POST_BYTES = 50 * 1024 * 1024
MAX_POST_TAGS = 10
MAX_TAG_LENGTH = 64
MAX_POST_THEME_LENGTH = 80


def _parse_post_tags(raw: str | None) -> list[str]:
    if not raw:
        return []
    seen: set[str] = set()
    tags: list[str] = []
    for part in raw.replace("、", ",").split(","):
        name = part.strip().lstrip("#").strip()
        if not name:
            continue
        if len(name) > MAX_TAG_LENGTH:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"タグは {MAX_TAG_LENGTH} 文字以内にしてください",
            )
        key = name.lower()
        if key in seen:
            continue
        seen.add(key)
        tags.append(name)
        if len(tags) > MAX_POST_TAGS:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"タグは最大 {MAX_POST_TAGS} 個までです",
            )
    return tags


def _parse_post_theme(raw: str | None) -> str | None:
    if not raw:
        return None
    theme = raw.strip()
    if not theme:
        return None
    if len(theme) > MAX_POST_THEME_LENGTH:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"投稿テーマは {MAX_POST_THEME_LENGTH} 文字以内にしてください",
        )
    return theme


def _parse_post_rating(raw: str | int | None) -> int | None:
    if raw is None or raw == "":
        return None
    try:
        rating = int(raw)
    except (TypeError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="評価は1〜5の整数で指定してください",
        ) from None
    if rating < 1 or rating > 5:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="評価は1〜5の整数で指定してください",
        )
    return rating


def _parse_product_id(raw: str | int | None) -> int | None:
    if raw is None or raw == "":
        return None
    try:
        product_id = int(raw)
    except (TypeError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="商品IDが不正です",
        ) from None
    if product_id < 1:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="商品IDが不正です",
        )
    return product_id


def _validate_media_type(content_type: str) -> None:
    lowered = content_type.lower()
    if lowered in IMAGE_TYPES or lowered in VIDEO_TYPES:
        return
    if lowered.startswith("image/") or lowered.startswith("video/"):
        return
    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="画像（JPEG/PNG/WebP/GIF）または動画（MP4/WebM/MOV）を選択してください",
    )


@router.get("/me", response_model=CreatorPostList)
def list_my_posts(
    db: Session = Depends(get_db),
    user_id: int = Depends(get_wp_user_id_required),
    skip: int = Query(0, ge=0),
    limit: int = Query(60, ge=1, le=100),
) -> CreatorPostList:
    return creator_post_service.list_posts_by_user(db, user_id, skip=skip, limit=limit)


@router.get("/user/{target_user_id}", response_model=CreatorPostList)
def list_user_posts(
    target_user_id: int,
    db: Session = Depends(get_db),
    skip: int = Query(0, ge=0),
    limit: int = Query(60, ge=1, le=100),
) -> CreatorPostList:
    if target_user_id < 1:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid user id")
    return creator_post_service.list_posts_by_user(db, target_user_id, skip=skip, limit=limit)


@router.get("", response_model=CreatorPostList)
def list_posts(
    tag: str | None = Query(default=None),
    db: Session = Depends(get_db),
    skip: int = Query(0, ge=0),
    limit: int = Query(60, ge=1, le=100),
) -> CreatorPostList:
    if not tag or not tag.strip():
        return CreatorPostList(items=[], total=0)
    return creator_post_service.list_posts_by_tag(db, tag=tag, skip=skip, limit=limit)


@router.post("", response_model=CreatorPostCreateResponse)
async def create_post(
    caption: str = Form(default=""),
    theme: str | None = Form(default=None),
    tags: str | None = Form(default=None),
    product_id: str | None = Form(default=None),
    rating: str | None = Form(default=None),
    files: list[UploadFile] = File(default=[]),
    db: Session = Depends(get_db),
    user_id: int = Depends(get_wp_user_id_required),
    authorization: str | None = Header(default=None),
) -> CreatorPostCreateResponse:
    token = extract_bearer_token(authorization)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="ログインが必要です",
        )

    wp_url = settings.wordpress_url
    if not wp_url:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="WordPress URL が未設定です",
        )

    upload_files = [f for f in files if f and f.filename]
    caption_clean = caption.strip()
    theme_clean = _parse_post_theme(theme)
    theme_clean = _parse_post_theme(theme)
    tag_names = _parse_post_tags(tags)
    product_id_clean = _parse_product_id(product_id)
    rating_clean = _parse_post_rating(rating)

    if product_id_clean is not None:
        if rating_clean is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="商品レビューには評価（1〜5）が必要です",
            )
        if not catalog.get_product(db, product_id_clean):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="商品が見つかりません",
            )
        if creator_post_service.user_has_product_review(
            db, user_id=user_id, product_id=product_id_clean
        ):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="この商品には既にレビューを投稿しています",
            )
    elif rating_clean is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="評価を付ける場合は商品を指定してください",
        )

    if not upload_files and not caption_clean:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="写真・動画またはキャプションを入力してください",
        )
    if len(upload_files) > MAX_POST_FILES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"メディアは最大 {MAX_POST_FILES} 件までです",
        )

    media_client = WordPressMediaClient(
        base_url=wp_url,
        verify_ssl=settings.WOOCOMMERCE_VERIFY_SSL,
    )

    image_urls: list[str] = []
    video_url: str | None = None
    thumbnail_url: str | None = None

    for upload_file in upload_files:
        content_type = (upload_file.content_type or "application/octet-stream").strip().lower()
        _validate_media_type(content_type)

        file_bytes = await upload_file.read()
        if not file_bytes:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="ファイルを読み込めませんでした",
            )
        if len(file_bytes) > MAX_POST_BYTES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="50MB以下のファイルを選択してください",
            )

        media = media_client.upload(
            token,
            file_bytes,
            upload_file.filename or "upload",
            content_type,
        )

        if media.is_video:
            if video_url is None:
                video_url = media.url
                if thumbnail_url is None:
                    thumbnail_url = media.url
        else:
            image_urls.append(media.url)
            if thumbnail_url is None:
                thumbnail_url = media.url

    if not thumbnail_url and not caption_clean:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="写真・動画を1件以上追加してください",
        )

    post = creator_post_service.create_post(
        db,
        user_id=user_id,
        caption=caption_clean or None,
        image_urls=image_urls,
        video_url=video_url,
        thumbnail_url=thumbnail_url,
        tags=tag_names,
        theme=theme_clean,
        product_id=product_id_clean,
        rating=rating_clean,
    )
    logger.info("Creator post created id=%s user_id=%s", post.id, user_id)
    return CreatorPostCreateResponse(post=post)


@router.get("/{post_id}", response_model=CreatorPostDetail)
def get_post(
    post_id: int,
    db: Session = Depends(get_db),
    viewer_user_id: int | None = Depends(get_wp_user_id_optional),
) -> CreatorPostDetail:
    if post_id < 1:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid post id")
    return creator_post_interaction_service.get_post_detail(
        db, post_id, viewer_user_id=viewer_user_id
    )


@router.post("/{post_id}/like", response_model=TogglePostLikeResponse)
def toggle_post_like(
    post_id: int,
    db: Session = Depends(get_db),
    user_id: int = Depends(get_wp_user_id_required),
) -> TogglePostLikeResponse:
    if post_id < 1:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid post id")
    return creator_post_interaction_service.toggle_like(db, post_id=post_id, user_id=user_id)


@router.get("/{post_id}/comments", response_model=CreatorPostCommentList)
def list_post_comments(
    post_id: int,
    db: Session = Depends(get_db),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
) -> CreatorPostCommentList:
    if post_id < 1:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid post id")
    items, total = creator_post_interaction_service.list_comments(
        db, post_id, skip=skip, limit=limit
    )
    return CreatorPostCommentList(items=items, total=total)


@router.post("/{post_id}/comments", response_model=CreatorPostCommentCreateResponse)
def create_post_comment(
    post_id: int,
    payload: CreatePostCommentRequest,
    db: Session = Depends(get_db),
    user_id: int = Depends(get_wp_user_id_required),
) -> CreatorPostCommentCreateResponse:
    if post_id < 1:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid post id")
    comment = creator_post_interaction_service.create_comment(
        db,
        post_id=post_id,
        user_id=user_id,
        body=payload.body,
    )
    return CreatorPostCommentCreateResponse(comment=comment)


@router.delete("/{post_id}", response_model=CreatorPostDeleteResponse)
def delete_post(
    post_id: int,
    db: Session = Depends(get_db),
    user_id: int = Depends(get_wp_user_id_required),
) -> CreatorPostDeleteResponse:
    deleted_id = creator_post_service.delete_post(db, user_id=user_id, post_id=post_id)
    return CreatorPostDeleteResponse(post_id=deleted_id)
