"""ソーシャル投稿のいいね・コメント"""

from __future__ import annotations

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.creator_post import CreatorPost
from app.models.creator_post_interaction import CreatorPostComment, CreatorPostLike
from app.models.user_profile import UserProfile
from app.schemas.creator_post import (
    CreatorPostCommentItem,
    CreatorPostDetail,
    TogglePostLikeResponse,
)
from app.services.creator_post_service import _to_item


def _require_post(db: Session, post_id: int) -> CreatorPost:
    row = (
        db.query(CreatorPost)
        .filter(CreatorPost.id == post_id, CreatorPost.is_published.is_(True))
        .first()
    )
    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="投稿が見つかりません",
        )
    return row


def _author_names(db: Session, user_ids: list[int]) -> dict[int, str | None]:
    if not user_ids:
        return {}
    rows = (
        db.query(UserProfile.user_id, UserProfile.display_name)
        .filter(UserProfile.user_id.in_(user_ids))
        .all()
    )
    return {int(uid): (name.strip() if name else None) for uid, name in rows}


def get_post_stats(
    db: Session,
    post_id: int,
    viewer_user_id: int | None = None,
) -> tuple[int, int, bool]:
    like_count = (
        db.query(func.count(CreatorPostLike.id))
        .filter(CreatorPostLike.post_id == post_id)
        .scalar()
        or 0
    )
    comment_count = (
        db.query(func.count(CreatorPostComment.id))
        .filter(CreatorPostComment.post_id == post_id)
        .scalar()
        or 0
    )
    liked_by_me = False
    if viewer_user_id:
        liked_by_me = (
            db.query(CreatorPostLike.id)
            .filter(
                CreatorPostLike.post_id == post_id,
                CreatorPostLike.user_id == viewer_user_id,
            )
            .first()
            is not None
        )
    return int(like_count), int(comment_count), liked_by_me


def get_post_detail(
    db: Session,
    post_id: int,
    viewer_user_id: int | None = None,
) -> CreatorPostDetail:
    row = _require_post(db, post_id)
    like_count, comment_count, liked_by_me = get_post_stats(
        db, post_id, viewer_user_id
    )
    base = _to_item(row)
    return CreatorPostDetail(
        **base.model_dump(),
        like_count=like_count,
        comment_count=comment_count,
        liked_by_me=liked_by_me,
    )


def toggle_like(
    db: Session,
    *,
    post_id: int,
    user_id: int,
) -> TogglePostLikeResponse:
    _require_post(db, post_id)
    existing = (
        db.query(CreatorPostLike)
        .filter(CreatorPostLike.post_id == post_id, CreatorPostLike.user_id == user_id)
        .first()
    )
    if existing:
        db.delete(existing)
        db.commit()
        liked_by_me = False
    else:
        db.add(CreatorPostLike(post_id=post_id, user_id=user_id))
        db.commit()
        liked_by_me = True

    like_count = (
        db.query(func.count(CreatorPostLike.id))
        .filter(CreatorPostLike.post_id == post_id)
        .scalar()
        or 0
    )
    return TogglePostLikeResponse(
        post_id=post_id,
        like_count=int(like_count),
        liked_by_me=liked_by_me,
    )


def list_comments(
    db: Session,
    post_id: int,
    *,
    skip: int = 0,
    limit: int = 50,
) -> tuple[list[CreatorPostCommentItem], int]:
    _require_post(db, post_id)
    query = (
        db.query(CreatorPostComment)
        .filter(CreatorPostComment.post_id == post_id)
        .order_by(CreatorPostComment.created_at.asc())
    )
    total = query.count()
    rows = query.offset(skip).limit(limit).all()
    author_map = _author_names(db, list({row.user_id for row in rows}))
    items = [
        CreatorPostCommentItem(
            id=row.id,
            post_id=row.post_id,
            user_id=row.user_id,
            author_name=author_map.get(row.user_id),
            body=row.body,
            created_at=row.created_at,
        )
        for row in rows
    ]
    return items, total


def create_comment(
    db: Session,
    *,
    post_id: int,
    user_id: int,
    body: str,
) -> CreatorPostCommentItem:
    _require_post(db, post_id)
    text = body.strip()
    if not text:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="コメントを入力してください",
        )
    row = CreatorPostComment(post_id=post_id, user_id=user_id, body=text)
    db.add(row)
    db.commit()
    db.refresh(row)
    author_map = _author_names(db, [user_id])
    return CreatorPostCommentItem(
        id=row.id,
        post_id=row.post_id,
        user_id=row.user_id,
        author_name=author_map.get(user_id),
        body=row.body,
        created_at=row.created_at,
    )
